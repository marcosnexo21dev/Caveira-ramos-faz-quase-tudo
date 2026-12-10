import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  advanceConvoyLoop,
  computeGateOpenRatio,
  type CameraPreset,
  type ConvoyLoopState,
} from '../utils/convoyLogic';

export interface EscortSceneTelemetry {
  progress: number;
  arrived: boolean;
  userOrbiting: boolean;
  loopCount: number;
}

export interface EscortSceneController {
  setCameraPreset: (preset: CameraPreset) => void;
  setPlaying: (playing: boolean) => void;
  setProgress: (progress: number) => void;
  triggerRfScan: () => void;
  resetView: () => void;
  dispose: () => void;
}

interface SecurityAgentRig {
  group: THREE.Group;
  head: THREE.Group;
  weaponPivot: THREE.Group;
  phase: number;
}

interface ArmoredVehicleRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  strobeAmber: THREE.MeshStandardMaterial;
  strobeWhite: THREE.MeshStandardMaterial;
  strobeGlowL: THREE.SpriteMaterial;
  strobeGlowR: THREE.SpriteMaterial;
  agents: SecurityAgentRig[];
}

interface FreightTruckRig {
  group: THREE.Group;
  wheels: THREE.Group[];
}

// Reusable scratch vectors (zero per-frame GC allocations)
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyScale = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererString = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererString);
  } catch {
    return true;
  }
}

/* ============================================================================
 * PROCEDURAL HIGH-FIDELITY TEXTURES (Zero external 404s)
 * ========================================================================== */

function createTwilightSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep coastal Rio twilight sky -> warm champagne-amber sunset horizon
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, '#070b14');
  skyGrad.addColorStop(0.24, '#0f1828');
  skyGrad.addColorStop(0.42, '#1f2c40');
  skyGrad.addColorStop(0.51, '#4f4649');
  skyGrad.addColorStop(0.56, '#9c6b36');
  skyGrad.addColorStop(0.60, '#d49d4c');
  skyGrad.addColorStop(0.64, '#3a3438');
  skyGrad.addColorStop(0.74, '#131720');
  skyGrad.addColorStop(1.0, '#0a0d13');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Warm sunset radial sun halo on the coastal horizon
  const sunGlow = ctx.createRadialGradient(720, 294, 8, 720, 294, 240);
  sunGlow.addColorStop(0.0, 'rgba(255, 228, 168, 0.72)');
  sunGlow.addColorStop(0.22, 'rgba(224, 155, 68, 0.42)');
  sunGlow.addColorStop(0.58, 'rgba(145, 86, 40, 0.16)');
  sunGlow.addColorStop(1.0, 'rgba(20, 28, 42, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft layered atmospheric twilight clouds lit gold underneath
  for (let i = 0; i < 26; i++) {
    const cx = (i * 117 + 40) % 1024;
    const cy = 175 + ((i * 37) % 105);
    const rx = 55 + ((i * 29) % 95);
    const ry = 8 + ((i * 13) % 16);

    const cloudGrad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
    cloudGrad.addColorStop(0, 'rgba(24, 34, 52, 0.42)');
    cloudGrad.addColorStop(0.7, 'rgba(92, 68, 56, 0.25)');
    cloudGrad.addColorStop(1, 'rgba(218, 156, 78, 0.22)');

    ctx.fillStyle = cloudGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle upper-sky stars
  ctx.fillStyle = 'rgba(235, 242, 255, 0.45)';
  for (let i = 0; i < 60; i++) {
    const sx = (i * 193 + 17) % 1024;
    const sy = 14 + ((i * 71) % 140);
    const r = i % 5 === 0 ? 1.4 : 0.8;
    ctx.fillRect(sx, sy, r, r);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function createAsphaltTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  // Rich dark basalt asphalt base
  ctx.fillStyle = '#1b1e24';
  ctx.fillRect(0, 0, size, size);

  // Subtle tire-wear track shading along lanes
  const trackPositions = [0.16, 0.34, 0.66, 0.84];
  for (const tp of trackPositions) {
    const grad = ctx.createLinearGradient(size * (tp - 0.06), 0, size * (tp + 0.06), 0);
    grad.addColorStop(0, 'rgba(12, 14, 18, 0)');
    grad.addColorStop(0.5, 'rgba(10, 12, 16, 0.38)');
    grad.addColorStop(1, 'rgba(12, 14, 18, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(size * (tp - 0.06), 0, size * 0.12, size);
  }

  // Fine basalt mineral aggregate speckles
  for (let i = 0; i < 12000; i++) {
    const x = (i * 73 + Math.floor(i / 29)) % size;
    const y = (i * 197 + Math.floor(i / 11)) % size;
    const shade = 22 + (i % 24);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tar crack seams
  ctx.strokeStyle = 'rgba(8, 10, 14, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(140, 0);
  ctx.lineTo(148, 190);
  ctx.lineTo(136, 360);
  ctx.lineTo(142, 512);
  ctx.stroke();

  // Crisp outer solid white shoulder lines
  ctx.fillStyle = '#d8d5ce';
  ctx.fillRect(24, 0, 8, size);
  ctx.fillRect(size - 32, 0, 8, size);

  // Double Brazilian highway golden-amber center divider dashes
  ctx.fillStyle = '#d4a23d';
  for (let y = 10; y < size; y += 64) {
    ctx.fillRect(size / 2 - 7, y, 5, 36);
    ctx.fillRect(size / 2 + 2, y, 5, 36);
  }

  // Crisp dashed inner lane lines
  ctx.fillStyle = 'rgba(220, 218, 212, 0.85)';
  for (let y = 18; y < size; y += 84) {
    ctx.fillRect(size * 0.25 - 2, y, 4, 34);
    ctx.fillRect(size * 0.75 - 2, y, 4, 34);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 26);
  map.anisotropy = maxAnisotropy;

  // High-frequency aggregate bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = (i * 41) % 256;
    const y = (i * 113) % 256;
    const v = 84 + (i % 86);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 2, 2);
  }
  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 36);

  // Subtle damp/polished tire-track roughness map so streetlights & headlights glint naturally
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#c8c8c8'; // ~0.78 roughness outside tracks
  rCtx.fillRect(0, 0, 256, 256);
  for (const tp of trackPositions) {
    const grad = rCtx.createLinearGradient(256 * (tp - 0.08), 0, 256 * (tp + 0.08), 0);
    grad.addColorStop(0, 'rgba(105, 105, 105, 0)');
    grad.addColorStop(0.5, 'rgba(95, 95, 95, 0.72)'); // smoother glossy tire track
    grad.addColorStop(1, 'rgba(105, 105, 105, 0)');
    rCtx.fillStyle = grad;
    rCtx.fillRect(256 * (tp - 0.08), 0, 256 * 0.16, 256);
  }
  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(1, 18);

  return { map, bump, roughness };
}

function createGrilleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090b0f';
  ctx.fillRect(0, 0, 256, 128);

  // Tactical hexagonal mesh radiator grille
  ctx.strokeStyle = '#2d3442';
  ctx.lineWidth = 3;
  const stepX = 18;
  const stepY = 16;
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 16; col++) {
      const cx = col * stepX + (row % 2 === 0 ? 0 : stepX / 2);
      const cy = row * stepY;
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const ang = (Math.PI / 3) * s;
        const px = cx + Math.cos(ang) * 7.5;
        const py = cy + Math.sin(ang) * 7.5;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Horizontal heavy steel intake slats
  ctx.fillStyle = '#1c212b';
  for (let y = 22; y < 120; y += 28) {
    ctx.fillRect(0, y, 256, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTireTreadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#707070';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#b5b5b5';
  for (let y = 0; y < 256; y += 18) {
    ctx.fillRect(14, y, 64, 10);
    ctx.fillRect(96, y + 6, 64, 10);
    ctx.fillRect(178, y, 64, 10);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTrailerTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Brushed pearl-silver metallic aluminum finish
  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, '#eef0f3');
  grad.addColorStop(0.52, '#dfe3e8');
  grad.addColorStop(1, '#c4cad3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 384);

  // Vertical corrugated aluminum panel ribs + subtle rivet dots
  for (let x = 20; x < 1024; x += 28) {
    ctx.fillStyle = 'rgba(18, 22, 30, 0.085)';
    ctx.fillRect(x, 0, 3, 384);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(x + 3, 0, 2, 384);
  }

  // Obsidian charcoal lower security band + brushed gold pinstripe
  ctx.fillStyle = '#11141a';
  ctx.fillRect(0, 236, 1024, 104);
  ctx.fillStyle = '#d4a847';
  ctx.fillRect(0, 228, 1024, 9);
  ctx.fillStyle = '#9a7020';
  ctx.fillRect(0, 338, 1024, 4);

  // Subtle geometric chevron accent at rear right
  ctx.fillStyle = 'rgba(212, 168, 71, 0.14)';
  ctx.beginPath();
  ctx.moveTo(815, 0);
  ctx.lineTo(905, 0);
  ctx.lineTo(835, 228);
  ctx.lineTo(745, 228);
  ctx.closePath();
  ctx.fill();

  // Sharp corporate typography
  ctx.fillStyle = '#0b0e14';
  ctx.font = '800 56px "Barlow Condensed", sans-serif';
  ctx.fillText('CARGA DE ALTO VALOR', 58, 122);

  ctx.fillStyle = '#474c56';
  ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ESCOLTA BLINDADA · TELEMETRIA RF ANTI-JAMMER 24H', 58, 174);

  ctx.fillStyle = '#f4f6fa';
  ctx.font = '800 40px "Barlow Condensed", sans-serif';
  ctx.fillText('CAVEIRA PRONTA RESPOSTA · PROTEÇÃO INTEGRAL', 58, 298);

  // Authentic Brazilian CONTRAN red/white retroreflective safety strip
  for (let x = 0; x < 1024; x += 48) {
    ctx.fillStyle = (x / 48) % 2 === 0 ? '#b91c1c' : '#f8fafc';
    ctx.fillRect(x, 354, 44, 15);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  // Matching corrugation bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 128;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 128);
  for (let x = 10; x < 512; x += 14) {
    bCtx.fillStyle = '#b4b4b4';
    bCtx.fillRect(x, 0, 4, 128);
    bCtx.fillStyle = '#525252';
    bCtx.fillRect(x + 4, 0, 2, 128);
  }
  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.anisotropy = maxAnisotropy;

  return { map, bump };
}

function createDoorBadgeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = '#f5b727';
  ctx.fillRect(0, 102, 512, 12);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px "Barlow Condensed", sans-serif';
  ctx.fillText('CAVEIRA', 22, 62);

  ctx.fillStyle = '#f5b727';
  ctx.font = '700 23px "JetBrains Mono", monospace';
  ctx.fillText('PRONTA RESPOSTA 24H · ESCOLTA', 22, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTerminalSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = '#f5b727';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 1008, 176);

  ctx.fillStyle = '#f5b727';
  ctx.font = '700 30px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DESTINO FINAL · TERMINAL LOGÍSTICO SEGURO', 512, 72);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px "Barlow Condensed", sans-serif';
  ctx.fillText('ENTREGA ESCOLTADA — CAVEIRA PRONTA RESPOSTA', 512, 144);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createHighwayGantrySignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b4a2b';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = '#eef2f6';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 1004, 172);

  ctx.fillStyle = '#f5b727';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BR-116 VIA DUTRA  ·  AV. BRASIL  ·  CORREDOR MONITORADO 24H', 512, 68);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 58px "Barlow Condensed", sans-serif';
  ctx.fillText('RIO DE JANEIRO   →   TERMINAL LOGÍSTICO', 512, 142);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  grad.addColorStop(0, 'rgba(3, 5, 8, 0.86)');
  grad.addColorStop(0.55, 'rgba(5, 7, 12, 0.45)');
  grad.addColorStop(1, 'rgba(5, 7, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.18, 'rgba(255, 246, 224, 0.65)');
  grad.addColorStop(0.45, 'rgba(255, 225, 165, 0.22)');
  grad.addColorStop(0.75, 'rgba(255, 200, 110, 0.05)');
  grad.addColorStop(1.0, 'rgba(255, 200, 110, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function createHeadlightPoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Twin soft headlight beam projection onto wet highway asphalt
  for (const cx of [92, 164]) {
    const grad = ctx.createRadialGradient(cx, 232, 6, cx, 120, 130);
    grad.addColorStop(0.0, 'rgba(255, 242, 205, 0.58)');
    grad.addColorStop(0.35, 'rgba(255, 224, 160, 0.25)');
    grad.addColorStop(0.72, 'rgba(245, 198, 118, 0.06)');
    grad.addColorStop(1.0, 'rgba(245, 198, 118, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx - 12, 252);
    ctx.lineTo(cx - 72, 10);
    ctx.lineTo(cx + 72, 10);
    ctx.lineTo(cx + 12, 252);
    ctx.closePath();
    ctx.fill();
  }
  return new THREE.CanvasTexture(canvas);
}

function createLicensePlateTexture(code: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#eceef2';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#0e368a';
  ctx.fillRect(0, 0, 256, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BRASIL', 128, 17);
  ctx.fillStyle = '#111318';
  ctx.font = '700 44px "JetBrains Mono", monospace';
  ctx.fillText(code, 128, 74);
  ctx.strokeStyle = '#1b1f27';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 90);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ============================================================================
 * AUTOMOTIVE-GRADE PROCEDURAL SUB-ASSEMBLIES
 * ========================================================================== */

function createRealisticWheel(
  radius: number,
  width: number,
  tireMat: THREE.Material,
  alloyMat: THREE.Material,
  brakeMat: THREE.Material,
  caliperMat: THREE.Material
): THREE.Group {
  const wheel = new THREE.Group();

  // Lathe-sculpted rounded automotive tire sidewall + tread profile
  const halfW = width * 0.5;
  const rimR = radius * 0.6;
  const tirePoints = [
    new THREE.Vector2(rimR, -halfW * 0.84),
    new THREE.Vector2(radius * 0.88, -halfW),
    new THREE.Vector2(radius, -halfW * 0.78),
    new THREE.Vector2(radius, halfW * 0.78),
    new THREE.Vector2(radius * 0.88, halfW),
    new THREE.Vector2(rimR, halfW * 0.84),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePoints, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  // Recessed outer alloy rim barrel
  const rimBarrelGeo = new THREE.CylinderGeometry(rimR * 1.02, rimR * 1.02, width * 0.74, 24);
  rimBarrelGeo.rotateZ(Math.PI / 2);
  const rimBarrel = new THREE.Mesh(rimBarrelGeo, alloyMat);
  wheel.add(rimBarrel);

  // Inner metallic brake rotor disc
  const rotorGeo = new THREE.CylinderGeometry(rimR * 0.78, rimR * 0.78, width * 0.25, 20);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, brakeMat);
  wheel.add(rotor);

  // Gold tactical brake caliper peeking behind spokes
  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.42, rimR * 0.36, rimR * 0.28),
    caliperMat
  );
  caliper.position.set(0, rimR * 0.42, rimR * 0.32);
  wheel.add(caliper);

  // 6-spoke heavy tactical alloy wheel face
  for (let s = 0; s < 6; s++) {
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.84, rimR * 1.72, radius * 0.11),
      alloyMat
    );
    spoke.rotation.x = (s * Math.PI) / 6;
    wheel.add(spoke);
  }

  // Center lug hub cap
  const hubGeo = new THREE.CylinderGeometry(rimR * 0.34, rimR * 0.38, width * 0.9, 14);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, alloyMat);
  wheel.add(hub);

  return wheel;
}

function createHeadlightPoolMesh(
  width: number,
  length: number,
  poolTex: THREE.CanvasTexture,
  opacity: number
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: poolTex,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Anatomically proportioned realistic tactical security operator
 * (Dark matte ripstop BDU, athletic braced stance, sculpted FAST helmet, ballistic vest & carbine)
 */
function createSecurityAgent(
  uniformMat: THREE.Material,
  vestMat: THREE.Material,
  helmetMat: THREE.Material,
  goggleMat: THREE.Material,
  goldPatchMat: THREE.Material,
  metalGearMat: THREE.Material,
  skinMat: THREE.Material,
  phase: number,
  facingSide: -1 | 0 | 1
): SecurityAgentRig {
  const group = new THREE.Group();

  // Athletic braced legs (slightly flexed knees, combat boots solidly planted)
  for (const side of [-1, 1]) {
    const lx = side * 0.115;
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.21, 6, 10), uniformMat);
    thigh.position.set(lx, 0.42, 0.015);
    thigh.rotation.x = -0.09;
    group.add(thigh);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.045), vestMat);
    kneePad.position.set(lx, 0.3, 0.052);
    group.add(kneePad);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.21, 6, 10), uniformMat);
    shin.position.set(lx, 0.17, 0.0);
    shin.rotation.x = 0.06;
    group.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.085, 0.21), vestMat);
    boot.position.set(lx, 0.042, 0.035);
    group.add(boot);
  }

  // Sculpted torso + tactical belt
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.08, 6, 12), uniformMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.position.set(0, 0.56, 0);
  group.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.05, 14), vestMat);
  belt.scale.set(1.12, 1, 0.78);
  belt.position.set(0, 0.6, 0);
  group.add(belt);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.142, 0.41, 14), uniformMat);
  torso.scale.set(1.12, 1, 0.72);
  torso.position.set(0, 0.77, 0);
  group.add(torso);

  // Ballistic plate carrier vest + triple front mag pouches + metallic Caveira gold shoulder/chest patch
  const vestShape = new THREE.Shape();
  vestShape.moveTo(-0.17, -0.18);
  vestShape.lineTo(0.17, -0.18);
  vestShape.lineTo(0.19, 0.12);
  vestShape.lineTo(0.12, 0.2);
  vestShape.lineTo(-0.12, 0.2);
  vestShape.lineTo(-0.19, 0.12);
  vestShape.closePath();

  const vestGeo = new THREE.ExtrudeGeometry(vestShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  vestGeo.center();
  const vest = new THREE.Mesh(vestGeo, vestMat);
  vest.position.set(0, 0.79, 0);
  group.add(vest);

  for (let p = -1; p <= 1; p++) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.05), vestMat);
    pouch.position.set(p * 0.095, 0.7, 0.14);
    group.add(pouch);
  }

  const chestPatch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.018), goldPatchMat);
  chestPatch.position.set(0, 0.87, 0.135);
  group.add(chestPatch);

  // Neck + Head + Balaclava + FAST Ballistic Helmet + Curved Visor Goggles + Comms Headset
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.1, 10), vestMat);
  neck.position.set(0, 1.0, 0);
  group.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 1.11, 0);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), vestMat);
  face.scale.set(0.92, 1.05, 0.96);
  head.add(face);

  const eyeBand = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.042, 14, 1, false, -0.9, 1.8), skinMat);
  eyeBand.position.set(0, 0.01, 0.01);
  head.add(eyeBand);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.138, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
    helmetMat
  );
  helmet.position.set(0, 0.025, -0.005);
  helmet.scale.set(0.98, 0.96, 1.08);
  head.add(helmet);

  const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, 0.035), metalGearMat);
  nvgMount.position.set(0, 0.08, 0.135);
  head.add(nvgMount);

  const goggles = new THREE.Mesh(
    new THREE.CylinderGeometry(0.122, 0.122, 0.052, 16, 1, false, -0.78, 1.56),
    goggleMat
  );
  goggles.position.set(0, 0.012, 0.012);
  head.add(goggles);

  for (const s of [-1, 1]) {
    const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 10), vestMat);
    earCup.rotation.z = Math.PI / 2;
    earCup.position.set(s * 0.125, -0.01, -0.01);
    head.add(earCup);
  }
  group.add(head);

  // Articulated shoulders & arms
  const shoulderGeo = new THREE.SphereGeometry(0.072, 10, 8);
  const shoulderL = new THREE.Mesh(shoulderGeo, uniformMat);
  shoulderL.position.set(-0.22, 0.92, 0);
  const shoulderR = new THREE.Mesh(shoulderGeo, uniformMat);
  shoulderR.position.set(0.22, 0.92, 0);
  group.add(shoulderL, shoulderR);

  const upperArmL = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.2, 6, 8), uniformMat);
  upperArmL.position.set(-0.23, 0.8, 0.06);
  upperArmL.rotation.set(-0.55, 0, 0.18);
  group.add(upperArmL);

  const foreArmL = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.19, 6, 8), uniformMat);
  foreArmL.position.set(-0.12, 0.72, 0.24);
  foreArmL.rotation.set(-1.35, 0, -0.65);
  group.add(foreArmL);

  // Right arm + multi-part tactical carbine pivot
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.18, 0.86, 0.04);

  const upperArmR = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.2, 6, 8), uniformMat);
  upperArmR.position.set(0.04, -0.1, 0.06);
  upperArmR.rotation.x = -0.65;
  weaponPivot.add(upperArmR);

  const foreArmR = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.18, 6, 8), uniformMat);
  foreArmR.position.set(0.0, -0.16, 0.2);
  foreArmR.rotation.x = -1.42;
  weaponPivot.add(foreArmR);

  // Realistic multi-part tactical carbine (receiver, handguard, barrel, stock, curved magazine, red-dot optic)
  const carbine = new THREE.Group();
  carbine.position.set(-0.04, -0.14, 0.28);
  carbine.rotation.y = facingSide * -0.12;

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.068, 0.28), metalGearMat);
  const handguard = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.24, 8), vestMat);
  handguard.rotation.x = Math.PI / 2;
  handguard.position.set(0, 0.008, 0.24);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), metalGearMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.008, 0.42);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.08, 0.18), vestMat);
  stock.position.set(0, -0.005, -0.21);

  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.055), vestMat);
  mag.position.set(0, -0.085, 0.06);
  mag.rotation.x = 0.22;

  const optic = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.075, 10), metalGearMat);
  optic.rotation.x = Math.PI / 2;
  optic.position.set(0, 0.056, 0.02);

  carbine.add(receiver, handguard, barrel, stock, mag, optic);
  weaponPivot.add(carbine);
  group.add(weaponPivot);

  if (facingSide !== 0) {
    group.rotation.y = facingSide * (Math.PI * 0.42);
  }

  return { group, head, weaponPivot, phase };
}

/**
 * Photorealistic Sculpted Armored Tactical SUV (BearCat / Gurkha / Armored Escort)
 */
function createArmoredEscortSUV(
  contactShadowTex: THREE.CanvasTexture,
  grilleTex: THREE.CanvasTexture,
  doorBadgeTex: THREE.CanvasTexture,
  treadTex: THREE.CanvasTexture,
  softGlowTex: THREE.CanvasTexture,
  headlightPoolTex: THREE.CanvasTexture,
  plateTex: THREE.CanvasTexture,
  isSoftwareGl: boolean,
  withSideTeam: boolean
): ArmoredVehicleRig {
  const group = new THREE.Group();

  // Deep Satin-Obsidian Ballistic Armor Paint (controlled clearcoat so hood stays rich dark obsidian)
  const armorPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0e14,
    metalness: 0.56,
    roughness: 0.34,
    clearcoat: 0.62,
    clearcoatRoughness: 0.2,
  });
  const matteSteelMat = new THREE.MeshStandardMaterial({
    color: 0x161b24,
    roughness: 0.58,
    metalness: 0.62,
  });
  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x05070a,
    roughness: 0.88,
    metalness: 0.18,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    map: grilleTex,
    roughness: 0.44,
    metalness: 0.72,
  });
  // Reflective tinted ballistic glass with sleek sky sheen
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x182b45,
    emissive: 0x0a1526,
    emissiveIntensity: 0.48,
    roughness: 0.06,
    metalness: 0.72,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: isSoftwareGl ? 0.9 : 0.96,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x101218,
    bumpMap: treadTex,
    bumpScale: 0.03,
    roughness: 0.9,
    metalness: 0.04,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0x768296,
    roughness: 0.2,
    metalness: 0.94,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x5c6678,
    roughness: 0.34,
    metalness: 0.86,
  });
  const brushedGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5b727,
    roughness: 0.2,
    metalness: 0.9,
    clearcoat: 0.5,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff9ea,
    emissive: 0xffe4a8,
    emissiveIntensity: 3.4,
    roughness: 0.1,
  });
  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdbeafe,
    emissiveIntensity: 2.8,
    roughness: 0.1,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff2b2b,
    emissive: 0xef4444,
    emissiveIntensity: 3.0,
    roughness: 0.18,
  });
  const strobeAmber = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 4.0,
    roughness: 0.14,
  });
  const strobeWhite = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x93c5fd,
    emissiveIntensity: 2.6,
    roughness: 0.14,
  });
  // Soft Gaussian billboard sprites for realistic automotive LED bloom (zero cartoon spheres!)
  const strobeGlowL = new THREE.SpriteMaterial({
    map: softGlowTex,
    color: 0xffb830,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const strobeGlowR = new THREE.SpriteMaterial({
    map: softGlowTex,
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // Soft Grounding Contact Shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 6.4),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  group.add(shadowPlane);

  // Sculpted Armored SUV Side Silhouette (ExtrudeGeometry with realistic beveled edges!)
  // X in shape = Z along vehicle (+Z is forward), Y in shape = Y height
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.42, 0.56);
  bodyShape.lineTo(2.42, 0.56);
  bodyShape.lineTo(2.48, 0.88);
  bodyShape.lineTo(2.38, 1.32); // Armored nose bevel
  bodyShape.lineTo(1.16, 1.44); // Muscular hood line
  bodyShape.lineTo(0.66, 2.08); // Raked ballistic windshield pillar
  bodyShape.lineTo(-1.95, 2.08); // Tactical roof
  bodyShape.lineTo(-2.36, 1.56); // Angled armored rear hatch
  bodyShape.lineTo(-2.48, 0.92);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.98,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  // Rotate so shape X -> +Z (forward), shape Y -> +Y (up), extrude depth -> centered X
  bodyGeo.translate(0, 0, -0.99);
  bodyGeo.rotateY(-Math.PI / 2);
  const mainBody = new THREE.Mesh(bodyGeo, armorPaintMat);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // Underbody skid chassis + recessed dark wheel wells
  const underChassis = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.34, 4.45), darkRecessMat);
  underChassis.position.set(0, 0.52, 0);
  group.add(underChassis);

  // Sculpted Flared Armored Wheel Arches (4 fenders)
  const archShape = new THREE.Shape();
  archShape.absarc(0, 0, 0.62, 0, Math.PI, false);
  archShape.lineTo(-0.5, 0);
  archShape.absarc(0, 0, 0.5, Math.PI, 0, true);
  archShape.closePath();
  const archGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  archGeo.translate(0, 0, -0.08);
  archGeo.rotateY(Math.PI / 2);

  const wheelCoords: Array<[number, number]> = [
    [-1.08, 1.56],
    [1.08, 1.56],
    [-1.08, -1.48],
    [1.08, -1.48],
  ];
  for (const [wx, wz] of wheelCoords) {
    const arch = new THREE.Mesh(archGeo, matteSteelMat);
    arch.position.set(wx > 0 ? 1.07 : -1.07, 0.52, wz);
    group.add(arch);

    // Dark recessed wheel well backing
    const well = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.32, 16), darkRecessMat);
    well.rotation.z = Math.PI / 2;
    well.position.set(wx * 0.85, 0.52, wz);
    group.add(well);
  }

  // Hood power-bulge louver vents
  const hoodBulge = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.07, 1.02), matteSteelMat);
  hoodBulge.position.set(0, 1.43, 1.65);
  hoodBulge.rotation.x = 0.09;
  group.add(hoodBulge);

  // Ballistic Windshield with dark metallic surround frame
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.62, 0.06), glassMat);
  windshield.position.set(0, 1.74, 0.94);
  windshield.rotation.x = -0.66;
  group.add(windshield);

  // Armored Side Windows (segmented front, mid, rear ballistic glass with steel B & C pillars)
  for (const sx of [-1.06, 1.06]) {
    const winFront = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.44, 0.78), glassMat);
    winFront.position.set(sx, 1.72, 0.24);
    const winMid = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.44, 0.72), glassMat);
    winMid.position.set(sx, 1.72, -0.62);
    const winRear = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.4, 0.54), glassMat);
    winRear.position.set(sx, 1.72, -1.42);
    group.add(winFront, winMid, winRear);

    // Side wing mirrors on twin tubular arms
    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.05), matteSteelMat);
    mirrorArm.position.set(sx * 1.12, 1.48, 0.78);
    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.14), armorPaintMat);
    mirrorCap.position.set(sx * 1.21, 1.54, 0.76);
    group.add(mirrorArm, mirrorCap);

    // Recessed tactical door handles
    for (const hz of [0.05, -0.82]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.16), matteSteelMat);
      handle.position.set(sx * 1.03, 1.32, hz);
      group.add(handle);
    }

    // Side brushed gold door livery + Caveira Escolta badge
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 0.44),
      new THREE.MeshBasicMaterial({ map: doorBadgeTex, transparent: true })
    );
    badge.position.set(sx * 1.035, 1.08, -0.35);
    badge.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(badge);
  }

  // Rear ballistic window
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.44, 0.06), glassMat);
  rearGlass.position.set(0, 1.76, -2.14);
  rearGlass.rotation.x = 0.62;
  group.add(rearGlass);

  // Heavy Front Tactical Grille + Winch Bumper + Tubular Bull Bar + Recovery Shackles
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.42, 0.08), grilleMat);
  grille.position.set(0, 1.06, 2.48);
  group.add(grille);

  const grilleBadge = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.05), brushedGoldMat);
  grilleBadge.position.set(0, 1.1, 2.53);
  group.add(grilleBadge);

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.34, 0.36), matteSteelMat);
  frontBumper.position.set(0, 0.68, 2.56);
  frontBumper.castShadow = true;
  group.add(frontBumper);

  const skidPlate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.48), alloyMat);
  skidPlate.position.set(0, 0.46, 2.46);
  skidPlate.rotation.x = -0.32;
  group.add(skidPlate);

  // Tubular steel bull-bar
  const bullCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 0.72, 2.74),
    new THREE.Vector3(-0.56, 1.24, 2.72),
    new THREE.Vector3(0.56, 1.24, 2.72),
    new THREE.Vector3(0.62, 0.72, 2.74),
  ]);
  const bullBar = new THREE.Mesh(new THREE.TubeGeometry(bullCurve, 24, 0.045, 10, false), matteSteelMat);
  group.add(bullBar);

  // Dual gold recovery tow shackles
  for (const sx of [-0.46, 0.46]) {
    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 8, 14), brushedGoldMat);
    shackle.position.set(sx, 0.64, 2.76);
    group.add(shackle);
  }

  // Mercosul License Plates (front & rear)
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.32, metalness: 0.2 });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.025), plateMat);
  frontPlate.position.set(0, 0.68, 2.755);
  group.add(frontPlate);

  // Dual Recessed Projector LED Headlights + White DRLs + Soft Lens Glow Sprites + Wet-Road Light Pool
  const hlGlowMat = new THREE.SpriteMaterial({
    map: softGlowTex,
    color: 0xffe9b8,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (const sx of [-0.82, 0.82]) {
    const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.1), darkRecessMat);
    hlHousing.position.set(sx, 1.12, 2.46);
    group.add(hlHousing);

    const hlLens = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.08, 14), headlightMat);
    hlLens.rotation.x = Math.PI / 2;
    hlLens.position.set(sx, 1.12, 2.5);
    group.add(hlLens);

    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 0.04), drlMat);
    drl.position.set(sx, 1.2, 2.51);
    group.add(drl);

    const hlFlare = new THREE.Sprite(hlGlowMat);
    hlFlare.position.set(sx, 1.12, 2.58);
    hlFlare.scale.set(0.95, 0.95, 1);
    group.add(hlFlare);
  }

  const suvLightPool = createHeadlightPoolMesh(3.9, 10.5, headlightPoolTex, 0.55);
  suvLightPool.position.set(0, 0.035, 7.8);
  group.add(suvLightPool);

  // Rear Heavy Bumper + LED Taillight Strips + Rear Mercosul Plate
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.3, 0.28), matteSteelMat);
  rearBumper.position.set(0, 0.68, -2.54);
  group.add(rearBumper);

  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.025), plateMat);
  rearPlate.position.set(0, 0.92, -2.52);
  rearPlate.rotation.y = Math.PI;
  group.add(rearPlate);

  for (const sx of [-0.84, 0.84]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), taillightMat);
    tl.position.set(sx, 1.12, -2.5);
    group.add(tl);
  }
  // Sleek full-width rear signature LED brake bar
  const rearLedBar = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.04, 0.05), taillightMat);
  rearLedBar.position.set(0, 1.24, -2.5);
  group.add(rearLedBar);

  // Tucked Reinforced Side Running Boards + Tubular Roof Grab-Rails for side security team
  for (const sx of [-1.14, 1.14]) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 2.48), matteSteelMat);
    board.position.set(sx, 0.48, -0.2);
    group.add(board);

    const grabRail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.35, 8), alloyMat);
    grabRail.rotation.x = Math.PI / 2;
    grabRail.position.set(sx * 0.88, 2.18, -0.45);
    group.add(grabRail);
  }

  // Tactical Roof Rack + Armored Turret Cupola Ring + Open Armored Hatch Lid + Low-Profile LED Lightbar
  const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.07, 2.45), matteSteelMat);
  roofRack.position.set(0, 2.16, -0.5);
  group.add(roofRack);

  const cupolaRing = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.2, 22), matteSteelMat);
  cupolaRing.position.set(0, 2.21, -0.58);
  group.add(cupolaRing);

  const hatchLid = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 18), armorPaintMat);
  hatchLid.position.set(0, 2.55, -1.04);
  hatchLid.rotation.x = Math.PI * 0.46;
  group.add(hatchLid);

  const lightbarHousing = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 0.24), matteSteelMat);
  lightbarHousing.position.set(0, 2.21, 0.52);
  group.add(lightbarHousing);

  const strobeL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.085, 0.26), strobeAmber);
  strobeL.position.set(-0.36, 2.21, 0.53);
  const strobeR = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.085, 0.26), strobeWhite);
  strobeR.position.set(0.36, 2.21, 0.53);
  group.add(strobeL, strobeR);

  // Soft Gaussian billboard LED strobe flares (zero hard-edged spheres!)
  const glowSpriteL = new THREE.Sprite(strobeGlowL);
  glowSpriteL.position.set(-0.36, 2.24, 0.55);
  glowSpriteL.scale.set(1.55, 1.05, 1);
  const glowSpriteR = new THREE.Sprite(strobeGlowR);
  glowSpriteR.position.set(0.36, 2.24, 0.55);
  glowSpriteR.scale.set(1.55, 1.05, 1);
  group.add(glowSpriteL, glowSpriteR);

  // Twin VHF + Directional RF Anti-Jammer Antennas
  const rfMast = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 1.48, 8), alloyMat);
  rfMast.position.set(0.76, 2.86, -1.68);
  const rfCoil = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 12), brushedGoldMat);
  rfCoil.position.set(0.76, 2.42, -1.68);
  const rfTip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), brushedGoldMat);
  rfTip.position.set(0.76, 3.6, -1.68);
  group.add(rfMast, rfCoil, rfTip);

  // Automotive Wheels
  const wheels: THREE.Group[] = [];
  for (const [wx, wz] of wheelCoords) {
    const wheel = createRealisticWheel(0.49, 0.35, tireMat, alloyMat, brakeMat, brushedGoldMat);
    wheel.position.set(wx, 0.49, wz);
    group.add(wheel);
    wheels.push(wheel);
  }

  // Realistic Elite Tactical Security Team Materials (matte carbon BDU & ballistic Cordura vest)
  const uniformMat = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.88, metalness: 0.04 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x151a24, roughness: 0.72, metalness: 0.12 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.42, metalness: 0.28 });
  const goggleMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5b727,
    emissive: 0xb58014,
    emissiveIntensity: 0.42,
    roughness: 0.08,
    metalness: 0.92,
    clearcoat: 1.0,
  });
  const gearMat = new THREE.MeshStandardMaterial({ color: 0x242a36, roughness: 0.36, metalness: 0.82 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xa97d5e, roughness: 0.72, metalness: 0.03 });

  const agents: SecurityAgentRig[] = [];

  // Roof Cupola Commander seated naturally waist-deep inside armored turret
  const roofCommander = createSecurityAgent(
    uniformMat, vestMat, helmetMat, goggleMat, brushedGoldMat, gearMat, skinMat, 0.3, 0
  );
  roofCommander.group.position.set(0, 1.56, -0.58);
  roofCommander.group.scale.setScalar(0.92);
  group.add(roofCommander.group);
  agents.push(roofCommander);

  if (withSideTeam) {
    // Tightly braced side escort operators leaning naturally into the armored body rails
    const placements: Array<[number, number, number, -1 | 1]> = [
      [-1.12, 0.5, 0.18, -1],
      [-1.12, 0.5, -0.82, -1],
      [1.12, 0.5, 0.18, 1],
      [1.12, 0.5, -0.82, 1],
    ];
    placements.forEach(([ax, ay, az, side], idx) => {
      const agent = createSecurityAgent(
        uniformMat, vestMat, helmetMat, goggleMat, brushedGoldMat, gearMat, skinMat, 0.9 + idx * 1.1, side
      );
      agent.group.position.set(ax, ay, az);
      agent.group.scale.setScalar(0.88);
      agent.group.rotation.z = side * 0.08;
      group.add(agent.group);
      agents.push(agent);
    });
  }

  return { group, wheels, strobeAmber, strobeWhite, strobeGlowL, strobeGlowR, agents };
}

/**
 * Photorealistic Articulated Heavy Freight Semi-Truck (Actros / Volvo FH silhouette)
 */
function createFreightTruck(
  trailerTextures: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture },
  contactShadowTex: THREE.CanvasTexture,
  grilleTex: THREE.CanvasTexture,
  treadTex: THREE.CanvasTexture,
  softGlowTex: THREE.CanvasTexture,
  headlightPoolTex: THREE.CanvasTexture,
  plateTex: THREE.CanvasTexture,
  isSoftwareGl: boolean
): FreightTruckRig {
  const group = new THREE.Group();

  const cabPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0x151a24,
    metalness: 0.52,
    roughness: 0.34,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x171b24,
    roughness: 0.58,
    metalness: 0.62,
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6ebf2,
    roughness: 0.12,
    metalness: 0.96,
    clearcoat: 0.6,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1c314c,
    emissive: 0x0b1728,
    emissiveIntensity: 0.38,
    roughness: 0.07,
    metalness: 0.62,
    clearcoat: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.88 : 0.94,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    map: grilleTex,
    roughness: 0.42,
    metalness: 0.68,
  });
  const trailerSideMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: trailerTextures.map,
    bumpMap: trailerTextures.bump,
    bumpScale: 0.02,
    roughness: 0.36,
    metalness: 0.34,
  });
  const trailerFrameMat = new THREE.MeshStandardMaterial({
    color: 0xdbe0e8,
    roughness: 0.42,
    metalness: 0.38,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15171c,
    bumpMap: treadTex,
    bumpScale: 0.028,
    roughness: 0.9,
    metalness: 0.05,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xb6c0cf,
    roughness: 0.2,
    metalness: 0.92,
  });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x626b7a, roughness: 0.38, metalness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a847, roughness: 0.26, metalness: 0.84 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff9ea,
    emissive: 0xffe4a8,
    emissiveIntensity: 3.0,
  });
  const markerAmberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.6,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2b2b,
    emissive: 0xef4444,
    emissiveIntensity: 2.6,
  });

  // Soft Grounding Contact Shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.1, 14.6),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.025, -1.2);
  group.add(shadowPlane);

  // Sculpted Beveled Tractor Cab (Actros / FH profile via ExtrudeGeometry)
  const cabShape = new THREE.Shape();
  cabShape.moveTo(2.38, 0.78);
  cabShape.lineTo(4.92, 0.78);
  cabShape.lineTo(4.98, 1.72);
  cabShape.lineTo(4.78, 2.94); // Subtle aerodynamic front rake
  cabShape.lineTo(4.42, 3.22); // Rounded roof brow
  cabShape.lineTo(2.42, 3.22);
  cabShape.closePath();

  const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
    depth: 2.38,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 3,
  });
  cabGeo.translate(0, 0, -1.19);
  cabGeo.rotateY(-Math.PI / 2);
  const cabMesh = new THREE.Mesh(cabGeo, cabPaintMat);
  cabMesh.castShadow = true;
  cabMesh.receiveShadow = true;
  group.add(cabMesh);

  // Sculpted Aerodynamic Roof Wind Fairing bridging cab to trailer top
  const fairingShape = new THREE.Shape();
  fairingShape.moveTo(2.48, 3.24);
  fairingShape.lineTo(4.15, 3.24);
  fairingShape.quadraticCurveTo(3.45, 3.86, 2.48, 4.02);
  fairingShape.closePath();
  const fairingGeo = new THREE.ExtrudeGeometry(fairingShape, {
    depth: 2.26,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  fairingGeo.translate(0, 0, -1.13);
  fairingGeo.rotateY(-Math.PI / 2);
  const fairing = new THREE.Mesh(fairingGeo, cabPaintMat);
  group.add(fairing);

  // Panoramic Cab Windshield + External Sun Visor + Side Cab Windows + Aerodynamic Mirrors
  const cabWindshield = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.94, 0.07), glassMat);
  cabWindshield.position.set(0, 2.44, 4.94);
  cabWindshield.rotation.x = -0.16;
  group.add(cabWindshield);

  const sunVisor = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.16, 0.28), darkMetalMat);
  sunVisor.position.set(0, 3.04, 4.98);
  sunVisor.rotation.x = 0.25;
  group.add(sunVisor);

  for (const sx of [-1.29, 1.29]) {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 1.24), glassMat);
    sideWin.position.set(sx, 2.44, 4.08);
    group.add(sideWin);

    // Tall European truck wing mirrors on dual arms
    const mTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.04), darkMetalMat);
    mTop.position.set(sx * 1.09, 2.78, 4.62);
    const mBot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.04), darkMetalMat);
    mBot.position.set(sx * 1.09, 2.16, 4.62);
    const mHead = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.16), darkMetalMat);
    mHead.position.set(sx * 1.18, 2.47, 4.62);
    group.add(mTop, mBot, mHead);
  }

  // Sculpted Front Radiator Grille + Chrome Louver Slats + Gold Star/Crest Emblem
  const cabGrille = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.92, 0.08), grilleMat);
  cabGrille.position.set(0, 1.38, 5.02);
  group.add(cabGrille);

  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.055, 0.09), chromeMat);
    slat.position.set(0, 1.06 + i * 0.2, 5.05);
    group.add(slat);
  }
  const cabEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 16), goldMat);
  cabEmblem.rotation.x = Math.PI / 2;
  cabEmblem.position.set(0, 1.66, 5.08);
  group.add(cabEmblem);

  // Heavy Contoured Front Bumper + Integrated LED Headlights + Soft Glow & Road Light Pool + Mercosul Plate
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.42, 0.36), darkMetalMat);
  frontBumper.position.set(0, 0.72, 5.04);
  group.add(frontBumper);

  const truckPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.16, 0.025),
    new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.32, metalness: 0.2 })
  );
  truckPlate.position.set(0, 0.72, 5.235);
  group.add(truckPlate);

  const truckHlGlowMat = new THREE.SpriteMaterial({
    map: softGlowTex,
    color: 0xffe9b8,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (const sx of [-0.96, 0.96]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.1), headlightMat);
    hl.position.set(sx, 0.76, 5.2);
    group.add(hl);

    const hlFlare = new THREE.Sprite(truckHlGlowMat);
    hlFlare.position.set(sx, 0.76, 5.3);
    hlFlare.scale.set(1.15, 0.95, 1);
    group.add(hlFlare);

    const roofMk = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.1), markerAmberMat);
    roofMk.position.set(sx * 1.02, 3.22, 4.72);
    group.add(roofMk);
  }

  const truckLightPool = createHeadlightPoolMesh(4.6, 12.5, headlightPoolTex, 0.52);
  truckLightPool.position.set(0, 0.032, 11.4);
  group.add(truckLightPool);

  // Twin Chrome Vertical Exhaust Stacks + Cylindrical Aluminum Diesel Fuel Tanks
  for (const sx of [-1.22, 1.22]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.75, 12), chromeMat);
    stack.position.set(sx * 1.08, 2.38, 2.32);
    group.add(stack);

    const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.48, 16), chromeMat);
    fuelTank.rotation.x = Math.PI / 2;
    fuelTank.position.set(sx * 0.88, 0.72, 2.84);
    group.add(fuelTank);
  }

  // Tractor Chassis Rails + Fifth Wheel Coupling
  const chassisRails = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.36, 11.4), darkMetalMat);
  chassisRails.position.set(0, 0.88, -1.0);
  group.add(chassisRails);

  const fifthWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 0.16, 18), darkMetalMat);
  fifthWheel.position.set(0, 1.12, 1.85);
  group.add(fifthWheel);

  // High-Detail Corrugated 53ft Cargo Semi-Trailer + Front Reefer/Telemetry Unit + Side Underride Guards
  const trailerGeo = new THREE.BoxGeometry(2.66, 2.98, 9.35);
  const trailerMaterials = [
    trailerSideMat,
    trailerSideMat,
    trailerFrameMat,
    darkMetalMat,
    trailerFrameMat,
    trailerFrameMat,
  ];
  const trailer = new THREE.Mesh(trailerGeo, trailerMaterials);
  trailer.position.set(0, 2.58, -2.55);
  trailer.castShadow = true;
  trailer.receiveShadow = true;
  group.add(trailer);

  // Front Bulkhead Security/Climate Telemetry Unit
  const reeferUnit = new THREE.Mesh(new THREE.BoxGeometry(1.64, 1.24, 0.54), trailerFrameMat);
  reeferUnit.position.set(0, 3.24, 2.34);
  const reeferGrille = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.62, 0.06), grilleMat);
  reeferGrille.position.set(0, 3.24, 2.62);
  group.add(reeferUnit, reeferGrille);

  // Brazilian CONTRAN Side Underride Protection Bars + Amber Side Clearance LEDs
  for (const sx of [-1.34, 1.34]) {
    for (const barY of [0.58, 0.86]) {
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 4.7), alloyMat);
      guard.position.set(sx, barY, -1.35);
      group.add(guard);
    }
    for (let mz = 1.6; mz >= -6.8; mz -= 2.1) {
      const sideLed = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.14), markerAmberMat);
      sideLed.position.set(sx, 1.12, mz);
      group.add(sideLed);
    }
  }

  // Rear Cargo Doors Vertical Locking Rods + Rear Underride Bumper + LED Taillight Clusters
  for (const rx of [-0.95, -0.35, 0.35, 0.95]) {
    const lockRod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.86, 8), chromeMat);
    lockRod.position.set(rx, 2.58, -7.25);
    group.add(lockRod);
  }
  const rearUnderride = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.22, 0.2), darkMetalMat);
  rearUnderride.position.set(0, 0.62, -7.28);
  group.add(rearUnderride);

  for (const sx of [-0.92, 0.92]) {
    const rearTail = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.09), tailMat);
    rearTail.position.set(sx, 0.96, -7.26);
    group.add(rearTail);
  }

  // Heavy Truck Wheels (Steer + Drive + Rear Tandem Trailer Axles)
  const wheelZPositions = [4.08, 1.85, -4.55, -5.85];
  const wheels: THREE.Group[] = [];
  for (const wz of wheelZPositions) {
    const leftW = createRealisticWheel(0.56, 0.42, tireMat, alloyMat, brakeMat, goldMat);
    leftW.position.set(-1.26, 0.56, wz);
    const rightW = createRealisticWheel(0.56, 0.42, tireMat, alloyMat, brakeMat, goldMat);
    rightW.position.set(1.26, 0.56, wz);
    group.add(leftW, rightW);
    wheels.push(leftW, rightW);
  }

  return { group, wheels };
}

/**
 * Architectural Destination Logistics Terminal with Steel Truss Gantry & Security Gate
 */
function createDestinationTerminal(signTex: THREE.CanvasTexture): {
  group: THREE.Group;
  gateArm: THREE.Group;
  statusLightMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x262a33, roughness: 0.84, metalness: 0.08 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.36, metalness: 0.8 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x2e3440, roughness: 0.56, metalness: 0.38 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a2a3e,
    emissive: 0x2e2618,
    emissiveIntensity: 0.35,
    roughness: 0.1,
    clearcoat: 1.0,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xd4a847,
    emissive: 0xd4a847,
    emissiveIntensity: 1.15,
  });
  const statusLightMat = new THREE.MeshStandardMaterial({
    color: 0xd4a847,
    emissive: 0xd4a847,
    emissiveIntensity: 2.6,
  });

  const apron = new THREE.Mesh(new THREE.BoxGeometry(30, 0.16, 28), concreteMat);
  apron.position.set(0, -0.06, 12);
  apron.receiveShadow = true;
  group.add(apron);

  // Twin steel H-beam gantry towers
  for (const px of [-8.8, 8.8]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 7.8, 1.6), steelMat);
    pillar.position.set(px, 3.9, 0);
    pillar.castShadow = true;
    group.add(pillar);

    const basePedestal = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.1, 2.2), concreteMat);
    basePedestal.position.set(px, 0.55, 0);
    group.add(basePedestal);
  }

  const gantry = new THREE.Mesh(new THREE.BoxGeometry(19.6, 2.3, 1.6), steelMat);
  gantry.position.set(0, 7.4, 0);
  gantry.castShadow = true;
  group.add(gantry);

  // Dual-sided illuminated terminal signboard (clean from all 360° angles)
  const frontSign = new THREE.Mesh(
    new THREE.PlaneGeometry(16.2, 1.78),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  frontSign.position.set(0, 7.4, -0.92);
  frontSign.rotation.y = Math.PI;
  group.add(frontSign);

  const backSign = new THREE.Mesh(
    new THREE.PlaneGeometry(16.2, 1.78),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  backSign.position.set(0, 7.4, 0.92);
  group.add(backSign);

  // Status Beacons
  for (const bx of [-7.6, 7.6]) {
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), statusLightMat);
    beacon.position.set(bx, 5.4, -0.92);
    group.add(beacon);
  }

  // Illuminated Glass Security Guardhouse Booth
  const booth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.0, 3.6), steelMat);
  booth.position.set(10.6, 1.5, -1.6);
  const boothGlass = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.25, 3.7), glassMat);
  boothGlass.position.set(10.6, 2.05, -1.6);
  group.add(booth, boothGlass);

  // Logistics Warehouse & Loading Bays
  const warehouse = new THREE.Mesh(new THREE.BoxGeometry(28, 9.2, 12), wallMat);
  warehouse.position.set(0, 4.6, 18.5);
  warehouse.castShadow = true;
  warehouse.receiveShadow = true;
  group.add(warehouse);

  const dockStripe = new THREE.Mesh(new THREE.BoxGeometry(28.2, 0.36, 0.22), amberMat);
  dockStripe.position.set(0, 8.1, 12.45);
  group.add(dockStripe);

  const bayMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.62, metalness: 0.42 });
  for (const bx of [-6.8, 0, 6.8]) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.6, 0.3), bayMat);
    bay.position.set(bx, 2.3, 12.4);
    group.add(bay);
  }

  // Automated Security Barrier Gate
  const gatePost = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.45, 0.58), steelMat);
  gatePost.position.set(7.6, 0.72, -1.4);
  group.add(gatePost);

  const gateArm = new THREE.Group();
  gateArm.position.set(7.6, 1.28, -1.4);
  const armBeam = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.16, 0.16), amberMat);
  armBeam.position.set(-7.4, 0, 0);
  gateArm.add(armBeam);
  group.add(gateArm);

  return { group, gateArm, statusLightMat };
}

/**
 * Sculpted Rio Coastal Mountain Ridge Silhouette (organic multi-peak BufferGeometry, zero flat cones!)
 */
function createCoastalMountainRidge(side: -1 | 1): THREE.Group {
  const ridgeGroup = new THREE.Group();
  const width = 360;
  const depth = 72;
  const segX = 56;
  const segZ = 16;
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const lowColor = new THREE.Color(0x0b1118); // Deep nocturnal Atlantic rainforest base
  const midColor = new THREE.Color(0x131b26);
  const peakColor = new THREE.Color(0x1f2836); // Cool granite peaks catching dusk sky
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const edgeFade = Math.max(0, 1 - Math.abs(z) / (depth * 0.5));
    const ridgeNoise =
      Math.sin(x * 0.028 + side * 1.4) * 13 +
      Math.cos(x * 0.068) * 6.8 +
      Math.sin(x * 0.14 + z * 0.09) * 2.8 +
      15;
    const h = Math.max(0, ridgeNoise * Math.pow(edgeFade, 1.45));
    pos.setY(i, h);

    const normH = Math.min(1, h / 28);
    if (normH < 0.5) {
      tmpColor.lerpColors(lowColor, midColor, normH * 2);
    } else {
      tmpColor.lerpColors(midColor, peakColor, (normH - 0.5) * 2);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.rotateY(Math.PI / 2);

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.02,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(side * 60, -0.5, 0);
  ridgeGroup.add(mesh);

  // Subtle coastal Rio city lights twinkling along the base of the mountain ridge
  const lightCount = 72;
  const dotGeo = new THREE.BoxGeometry(0.45, 0.35, 0.45);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });
  const cityLights = new THREE.InstancedMesh(dotGeo, dotMat, lightCount);
  const dPos = new THREE.Vector3();
  const dQuat = new THREE.Quaternion();
  const dScale = new THREE.Vector3(1, 1, 1);
  const dMat = new THREE.Matrix4();
  for (let i = 0; i < lightCount; i++) {
    const lz = -150 + (i / lightCount) * 300;
    const lx = side * (32 + ((i * 19) % 18));
    const ly = 0.6 + ((i * 13) % 5) * 0.85;
    dPos.set(lx, ly, lz);
    dMat.compose(dPos, dQuat, dScale);
    cityLights.setMatrixAt(i, dMat);
  }
  cityLights.instanceMatrix.needsUpdate = true;
  ridgeGroup.add(cityLights);

  return ridgeGroup;
}

/* ============================================================================
 * MAIN SCENE MOUNT & ANIMATION CONTROLLER
 * ========================================================================== */

export function mountEscortScene(
  container: HTMLElement,
  onTelemetry: (telemetry: EscortSceneTelemetry) => void
): EscortSceneController {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 260);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070a10);
  scene.fog = new THREE.FogExp2(0x0c111b, 0.0054);

  const camera = new THREE.PerspectiveCamera(37, width / height, 0.5, 260);
  camera.position.set(11.8, 3.85, 13.2);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.style.cursor = 'grab';
  container.appendChild(renderer.domElement);

  // Full 360° interactive OrbitControls for desktop drag & mobile single-finger swipe + pinch zoom
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableRotate = true;
  controls.enableZoom = true;
  controls.enablePan = false;
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.07;
  controls.rotateSpeed = 0.88;
  controls.zoomSpeed = 0.9;
  controls.minAzimuthAngle = -Infinity;
  controls.maxAzimuthAngle = Infinity;
  controls.minPolarAngle = 0.14;
  controls.maxPolarAngle = Math.PI * 0.475;
  controls.minDistance = 5.4;
  controls.maxDistance = 30;
  controls.touches = {
    ONE: THREE.TOUCH.ROTATE,
    TWO: THREE.TOUCH.DOLLY_ROTATE,
  };
  controls.target.set(0.3, 1.5, 0.2);
  controls.update();

  // Controlled Studio Environment Map for crisp clearcoat highlights without washing out dark armor
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.52;
  pmremGenerator.dispose();

  // Golden-Hour / Twilight Coastal Rio Sky Dome
  const skyTex = createTwilightSkyTexture();
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(195, 32, 20),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  scene.add(skyDome);

  // Cinematic Golden-Hour Sunset + Twilight Sky 3-Point Lighting Rig
  const hemiLight = new THREE.HemisphereLight(0x6d8bb8, 0x12151c, 0.82);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffcb82, 2.45);
  keyLight.position.set(24, 24, 18);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 88;
    keyLight.shadow.camera.left = -24;
    keyLight.shadow.camera.right = 24;
    keyLight.shadow.camera.top = 24;
    keyLight.shadow.camera.bottom = -24;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  // Cool twilight rim light separating dark armored silhouettes from night sky
  const rimLight = new THREE.DirectionalLight(0x88b4e8, 1.48);
  rimLight.position.set(-22, 15, -18);
  scene.add(rimLight);

  // Procedural PBR Textures
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const asphalt = createAsphaltTextures(maxAnisotropy);
  const trailerTextures = createTrailerTextures(maxAnisotropy);
  const grilleTex = createGrilleTexture(maxAnisotropy);
  const doorBadgeTex = createDoorBadgeTexture(maxAnisotropy);
  const treadTex = createTireTreadTexture(maxAnisotropy);
  const terminalSign = createTerminalSignTexture(maxAnisotropy);
  const highwaySignTex = createHighwayGantrySignTexture(maxAnisotropy);
  const contactShadowTex = createContactShadowTexture();
  const softGlowTex = createSoftGlowTexture();
  const headlightPoolTex = createHeadlightPoolTexture();
  const suvPlateTex = createLicensePlateTexture('RJX4E91');
  const truckPlateTex = createLicensePlateTexture('KPR8A24');

  // Coastal Terrain + Shimmering Guanabara Bay Water Flank
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x181e24, roughness: 0.94, metalness: 0.05 });
  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(380, 380), groundMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.1;
  terrain.receiveShadow = true;
  scene.add(terrain);

  const bayWater = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 340),
    new THREE.MeshPhysicalMaterial({
      color: 0x0e1928,
      roughness: 0.16,
      metalness: 0.65,
      clearcoat: 0.9,
    })
  );
  bayWater.rotation.x = -Math.PI / 2;
  bayWater.position.set(84, -0.06, 0);
  scene.add(bayWater);

  // High-Detail Damp-Sheen Coastal Highway Asphalt
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: asphalt.map,
    bumpMap: asphalt.bump,
    bumpScale: 0.032,
    roughnessMap: asphalt.roughness,
    roughness: 0.72,
    metalness: 0.12,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(16, 280), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0;
  road.receiveShadow = true;
  scene.add(road);

  // Authentic Sloped Concrete New Jersey Highway Barriers (ExtrudeGeometry cross-section)
  const jerseyProfile = new THREE.Shape();
  jerseyProfile.moveTo(-0.34, 0);
  jerseyProfile.lineTo(0.34, 0);
  jerseyProfile.lineTo(0.28, 0.24);
  jerseyProfile.lineTo(0.14, 0.9);
  jerseyProfile.lineTo(-0.14, 0.9);
  jerseyProfile.lineTo(-0.28, 0.24);
  jerseyProfile.closePath();

  const jerseyGeo = new THREE.ExtrudeGeometry(jerseyProfile, { depth: 280, bevelEnabled: false });
  jerseyGeo.translate(0, 0, -140);
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0x4b515c, roughness: 0.86, metalness: 0.08 });
  const leftBarrier = new THREE.Mesh(jerseyGeo, barrierMat);
  leftBarrier.position.set(-8.36, 0, 0);
  const rightBarrier = new THREE.Mesh(jerseyGeo, barrierMat);
  rightBarrier.position.set(8.36, 0, 0);
  scene.add(leftBarrier, rightBarrier);

  const scrollingWorld = new THREE.Group();
  scene.add(scrollingWorld);

  // Sculpted Organic Rio Coastal Mountain Silhouettes (replaces old pyramid cones!)
  const leftMountains = createCoastalMountainRidge(-1);
  scrollingWorld.add(leftMountains);

  // Modern Gooseneck Curved Highway LED Streetlamps + Glowing Amber Barrier Reflectors
  const lampCount = 16;
  const lampCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 7.6, 0),
    new THREE.Vector3(0.45, 8.65, 0),
    new THREE.Vector3(2.2, 8.95, 0),
  ]);
  const poleGeo = new THREE.TubeGeometry(lampCurve, 18, 0.1, 8, false);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x525a69, roughness: 0.36, metalness: 0.82 });
  const polesInstanced = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
  polesInstanced.frustumCulled = false;

  const bulbGeo = new THREE.BoxGeometry(0.92, 0.14, 0.36);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffb946,
    emissiveIntensity: 3.4,
  });
  const bulbsInstanced = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCount);
  bulbsInstanced.frustumCulled = false;

  // Soft warm amber light pools projected onto the wet highway asphalt beneath each streetlamp (zero harsh cones!)
  const lampPoolGeo = new THREE.PlaneGeometry(11.5, 11.5);
  lampPoolGeo.rotateX(-Math.PI / 2);
  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: softGlowTex,
    color: 0xffc66d,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const conesInstanced = new THREE.InstancedMesh(lampPoolGeo, lampPoolMat, lampCount);
  conesInstanced.frustumCulled = false;

  const reflectorGeo = new THREE.BoxGeometry(0.14, 0.18, 0.48);
  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.4,
  });
  const reflectorsInstanced = new THREE.InstancedMesh(reflectorGeo, reflectorMat, lampCount);
  reflectorsInstanced.frustumCulled = false;

  const LAMP_SPACING = 18;
  const lampZBase: number[] = [];
  for (let i = 0; i < lampCount; i++) {
    const z = (i - 7) * LAMP_SPACING;
    lampZBase.push(z);
    _dummyPos.set(-11.4, 0, z);
    _dummyScale.set(1, 1, 1);
    _dummyQuat.identity();
    _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
    polesInstanced.setMatrixAt(i, _dummyMatrix);

    _dummyPos.set(-9.15, 8.92, z);
    _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
    bulbsInstanced.setMatrixAt(i, _dummyMatrix);

    _dummyPos.set(-5.8, 0.025, z);
    _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
    conesInstanced.setMatrixAt(i, _dummyMatrix);

    _dummyPos.set(8.36, 0.98, z);
    _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
    reflectorsInstanced.setMatrixAt(i, _dummyMatrix);
  }
  polesInstanced.instanceMatrix.needsUpdate = true;
  bulbsInstanced.instanceMatrix.needsUpdate = true;
  conesInstanced.instanceMatrix.needsUpdate = true;
  reflectorsInstanced.instanceMatrix.needsUpdate = true;
  scrollingWorld.add(polesInstanced, bulbsInstanced, conesInstanced, reflectorsInstanced);

  // Scrolling Brazilian Overhead Expressway Sign Gantry (adds dramatic real-world scale & speed)
  const gantryGroup = new THREE.Group();
  const gantrySteelMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.42, metalness: 0.78 });
  for (const gx of [-9.4, 9.4]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), gantrySteelMat);
    leg.position.set(gx, 3.8, 0);
    gantryGroup.add(leg);
  }
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(19.4, 0.48, 0.42), gantrySteelMat);
  crossBeam.position.set(0, 7.45, 0);
  gantryGroup.add(crossBeam);

  const gantryBoardFront = new THREE.Mesh(
    new THREE.PlaneGeometry(11.2, 2.05),
    new THREE.MeshBasicMaterial({ map: highwaySignTex })
  );
  gantryBoardFront.position.set(0, 7.45, -0.24);
  gantryBoardFront.rotation.y = Math.PI;
  const gantryBoardBack = new THREE.Mesh(
    new THREE.PlaneGeometry(11.2, 2.05),
    new THREE.MeshBasicMaterial({ map: highwaySignTex })
  );
  gantryBoardBack.position.set(0, 7.45, 0.24);
  gantryGroup.add(gantryBoardFront, gantryBoardBack);
  gantryGroup.position.set(0, 0, 48);
  scrollingWorld.add(gantryGroup);

  // Build Photorealistic Convoy Actors
  const truck = createFreightTruck(
    trailerTextures,
    contactShadowTex,
    grilleTex,
    treadTex,
    softGlowTex,
    headlightPoolTex,
    truckPlateTex,
    isSoftwareGl
  );
  truck.group.position.set(-1.55, 0, -1.2);
  scene.add(truck.group);

  const leadEscort = createArmoredEscortSUV(
    contactShadowTex,
    grilleTex,
    doorBadgeTex,
    treadTex,
    softGlowTex,
    headlightPoolTex,
    suvPlateTex,
    isSoftwareGl,
    true
  );
  leadEscort.group.position.set(2.95, 0, 4.35);
  scene.add(leadEscort.group);

  const rearEscort = createArmoredEscortSUV(
    contactShadowTex,
    grilleTex,
    doorBadgeTex,
    treadTex,
    softGlowTex,
    headlightPoolTex,
    suvPlateTex,
    isSoftwareGl,
    false
  );
  rearEscort.group.position.set(2.1, 0, -9.2);
  scene.add(rearEscort.group);

  // Emblem Gold RF Anti-Jammer Radar Pulse Ring
  const rfRingGeo = new THREE.RingGeometry(2.8, 3.16, 56);
  rfRingGeo.rotateX(-Math.PI / 2);
  const rfRingMat = new THREE.MeshBasicMaterial({
    color: 0xf5b727,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const rfRing = new THREE.Mesh(rfRingGeo, rfRingMat);
  rfRing.position.set(0.4, 0.06, 0);
  scene.add(rfRing);

  const terminal = createDestinationTerminal(terminalSign);
  terminal.group.position.set(0, 0, 145);
  scene.add(terminal.group);

  // Mutable animation & control state
  let cameraPreset: CameraPreset = 'convoy';
  let playing = true;
  let userOrbiting = false;
  let loopState: ConvoyLoopState = {
    progress: 0.08,
    arrivalHoldSeconds: 0,
    loopCount: 0,
  };
  let snapCameraNextFrame = false;
  let rfPulseAge = 0.2;
  let roadScrollOffset = 0;
  let elapsed = 0;
  let lastFrameMs = performance.now();
  let lastTelemetryEmitMs = 0;
  let frameId = 0;
  let disposed = false;
  let contextLost = false;

  const onControlsStart = () => {
    userOrbiting = true;
    renderer.domElement.style.cursor = 'grabbing';
    onTelemetry({
      progress: loopState.progress,
      arrived: loopState.progress >= 0.995,
      userOrbiting: true,
      loopCount: loopState.loopCount,
    });
  };

  const onControlsEnd = () => {
    renderer.domElement.style.cursor = 'grab';
  };

  controls.addEventListener('start', onControlsStart);
  controls.addEventListener('end', onControlsEnd);

  const onContextLost = (event: Event) => {
    event.preventDefault();
    contextLost = true;
  };
  const onContextRestored = () => {
    contextLost = false;
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  const handleResize = () => {
    if (disposed) return;
    const w = Math.max(container.clientWidth, 280);
    const h = Math.max(container.clientHeight, 240);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (!contextLost) {
      renderer.render(scene, camera);
    }
  };
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 90);
    }
  }

  function updateScene(dt: number) {
    elapsed += dt;
    const prevLoopCount = loopState.loopCount;
    loopState = advanceConvoyLoop(loopState, dt, playing);
    if (loopState.loopCount > prevLoopCount) {
      rfPulseAge = 0;
    }

    const progress = loopState.progress;
    const arrived = progress >= 0.995;

    const speedFactor = !playing || arrived ? 0 : progress > 0.88 ? Math.max(0.15, (1 - progress) / 0.12) : 1;
    const worldSpeed = 24 * speedFactor;

    roadScrollOffset += worldSpeed * dt;
    asphalt.map.offset.y = -(roadScrollOffset * 0.088) % 1;
    asphalt.bump.offset.y = -(roadScrollOffset * 0.12) % 1;
    asphalt.roughness.offset.y = -(roadScrollOffset * 0.06) % 1;

    const span = lampCount * LAMP_SPACING;
    const terminalZ = terminal.group.position.z;
    for (let i = 0; i < lampCount; i++) {
      let z = lampZBase[i] - roadScrollOffset;
      z = ((((z + span * 0.5) % span) + span) % span) - span * 0.5;
      const hiddenInsideTerminal = terminal.group.visible && z > terminalZ - 6 && z < terminalZ + 32;
      const scaleY = hiddenInsideTerminal ? 0.001 : 1;

      _dummyPos.set(-11.4, 0, z);
      _dummyScale.set(1, scaleY, 1);
      _dummyQuat.identity();
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      polesInstanced.setMatrixAt(i, _dummyMatrix);

      _dummyPos.set(-9.15, 8.92 * scaleY, z);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      bulbsInstanced.setMatrixAt(i, _dummyMatrix);

      _dummyPos.set(-5.8, 0.025, z);
      _dummyScale.set(scaleY, 1, scaleY);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      conesInstanced.setMatrixAt(i, _dummyMatrix);
      _dummyScale.set(1, scaleY, 1);

      _dummyPos.set(8.36, 0.98 * scaleY, z);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      reflectorsInstanced.setMatrixAt(i, _dummyMatrix);
    }
    polesInstanced.instanceMatrix.needsUpdate = true;
    bulbsInstanced.instanceMatrix.needsUpdate = true;
    conesInstanced.instanceMatrix.needsUpdate = true;
    reflectorsInstanced.instanceMatrix.needsUpdate = true;

    // Slow parallax drift on distant mountain ridge & overhead expressway gantry loop
    leftMountains.position.z = -((roadScrollOffset * 0.14) % 90) + 45;
    const gantryCycleZ = (((48 - roadScrollOffset) + 120) % 160 + 160) % 160 - 60;
    gantryGroup.position.z = gantryCycleZ;
    gantryGroup.visible = !terminal.group.visible || Math.abs(gantryCycleZ - terminalZ) > 22;

    if (progress > 0.62) {
      const approachT = Math.min(1, (progress - 0.62) / 0.38);
      terminal.group.position.z = THREE.MathUtils.lerp(135, 11.5, approachT);
      terminal.group.visible = true;
    } else {
      terminal.group.position.z = 145;
      terminal.group.visible = false;
    }

    const gateOpen = computeGateOpenRatio(progress);
    terminal.gateArm.rotation.z = -gateOpen * (Math.PI * 0.44);
    if (gateOpen > 0.7) {
      terminal.statusLightMat.color.setHex(0x22c55e);
      terminal.statusLightMat.emissive.setHex(0x22c55e);
    } else {
      terminal.statusLightMat.color.setHex(0xd4a847);
      terminal.statusLightMat.emissive.setHex(0xd4a847);
    }

    // Wheel spin & suspension micro-vibration
    const wheelSpin = worldSpeed * dt * 1.45;
    for (const w of truck.wheels) w.rotation.x += wheelSpin;
    for (const w of leadEscort.wheels) w.rotation.x += wheelSpin * 1.15;
    for (const w of rearEscort.wheels) w.rotation.x += wheelSpin * 1.15;

    const bounceAmp = speedFactor * 0.024;
    truck.group.position.y = Math.sin(elapsed * 8.2) * bounceAmp;
    leadEscort.group.position.y = Math.sin(elapsed * 10.0 + 1.1) * bounceAmp;
    rearEscort.group.position.y = Math.sin(elapsed * 9.6 + 2.4) * bounceAmp;

    leadEscort.group.position.x = 2.9 + Math.sin(elapsed * 0.65) * 0.24 * speedFactor;
    rearEscort.group.position.x = 2.0 + Math.cos(elapsed * 0.52) * 0.22 * speedFactor;

    // Alternating tactical amber/white LED lightbars with soft Gaussian lens bloom
    const strobeBeat = Math.floor(elapsed * 7.5) % 2 === 0;
    leadEscort.strobeAmber.emissiveIntensity = strobeBeat ? 4.4 : 0.45;
    leadEscort.strobeWhite.emissiveIntensity = strobeBeat ? 0.45 : 3.4;
    leadEscort.strobeGlowL.opacity = strobeBeat ? 0.78 : 0.08;
    leadEscort.strobeGlowR.opacity = strobeBeat ? 0.08 : 0.72;

    rearEscort.strobeAmber.emissiveIntensity = strobeBeat ? 0.45 : 4.2;
    rearEscort.strobeWhite.emissiveIntensity = strobeBeat ? 3.2 : 0.45;
    rearEscort.strobeGlowL.opacity = strobeBeat ? 0.08 : 0.74;
    rearEscort.strobeGlowR.opacity = strobeBeat ? 0.68 : 0.08;

    // Subtle realistic scanning movement for security operators
    const allAgents = [...leadEscort.agents, ...rearEscort.agents];
    for (const agent of allAgents) {
      agent.head.rotation.y = Math.sin(elapsed * 1.35 + agent.phase) * 0.34;
      agent.weaponPivot.rotation.x = Math.sin(elapsed * 1.6 + agent.phase) * 0.04;
    }

    // RF radar pulse expansion
    if (rfPulseAge >= 0 && rfPulseAge < 1.8) {
      rfPulseAge += dt;
      const t = rfPulseAge / 1.8;
      const s = 1 + t * 4.4;
      rfRing.scale.set(s, s, 1);
      rfRingMat.opacity = (1 - t) * 0.72;
    } else {
      rfRingMat.opacity = 0;
    }

    // Guided camera presets ONLY move when user is NOT manually orbiting in 360°
    if (!userOrbiting) {
      const isNarrow = camera.aspect < 1.05;
      if (cameraPreset === 'convoy') {
        const approachBlend = THREE.MathUtils.smoothstep(progress, 0.64, 0.84);
        const cruiseX = isNarrow ? 11.2 : 11.8;
        const cruiseY = isNarrow ? 4.45 : 3.85;
        const cruiseZ = isNarrow ? 13.8 : 13.2;

        const arriveX = isNarrow ? 10.6 : 11.2;
        const arriveY = isNarrow ? 5.1 : 4.45;
        const arriveZ = isNarrow ? -14.5 : -13.0;

        _targetCamPos.set(
          THREE.MathUtils.lerp(cruiseX, arriveX, approachBlend),
          THREE.MathUtils.lerp(cruiseY, arriveY, approachBlend),
          THREE.MathUtils.lerp(cruiseZ, arriveZ, approachBlend)
        );
        _targetLookAt.set(
          THREE.MathUtils.lerp(0.35, 0.1, approachBlend),
          THREE.MathUtils.lerp(1.55, 2.75, approachBlend),
          THREE.MathUtils.lerp(0.4, 8.8, approachBlend)
        );
      } else if (cameraPreset === 'armored') {
        _targetCamPos.set(
          leadEscort.group.position.x + (isNarrow ? 5.8 : 6.1),
          2.35,
          leadEscort.group.position.z + (isNarrow ? 6.4 : 5.8)
        );
        _targetLookAt.set(leadEscort.group.position.x - 0.25, 1.32, leadEscort.group.position.z - 0.05);
      } else {
        _targetCamPos.set(isNarrow ? 13.4 : 15.2, isNarrow ? 16.4 : 14.2, isNarrow ? -14.2 : -13.0);
        _targetLookAt.set(0.2, 1.8, progress > 0.72 ? 5.2 : 1.4);
      }

      _targetCamPos.y += Math.sin(elapsed * 0.9) * 0.04;

      if (snapCameraNextFrame) {
        camera.position.copy(_targetCamPos);
        controls.target.copy(_targetLookAt);
        snapCameraNextFrame = false;
      } else {
        const dampFactor = 1 - Math.exp(-4.5 * dt);
        camera.position.lerp(_targetCamPos, dampFactor);
        controls.target.lerp(_targetLookAt, dampFactor);
      }
    }

    controls.update();

    const now = performance.now();
    if (now - lastTelemetryEmitMs > 140 || arrived) {
      lastTelemetryEmitMs = now;
      onTelemetry({
        progress,
        arrived,
        userOrbiting,
        loopCount: loopState.loopCount,
      });
    }
  }

  function tick() {
    if (disposed) return;
    const now = performance.now();
    const dt = Math.min(0.08, Math.max(0.001, (now - lastFrameMs) / 1000));
    lastFrameMs = now;

    if (!contextLost) {
      updateScene(dt);
      renderer.render(scene, camera);
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  onTelemetry({ progress: loopState.progress, arrived: false, userOrbiting: false, loopCount: 0 });
  tick();

  return {
    setCameraPreset(preset: CameraPreset) {
      cameraPreset = preset;
      userOrbiting = false;
      onTelemetry({
        progress: loopState.progress,
        arrived: loopState.progress >= 0.995,
        userOrbiting: false,
        loopCount: loopState.loopCount,
      });
    },
    setPlaying(nextPlaying: boolean) {
      playing = nextPlaying;
    },
    setProgress(nextProgress: number) {
      const clamped = Math.max(0, Math.min(1, nextProgress));
      if (!userOrbiting && Math.abs(clamped - loopState.progress) > 0.15) {
        snapCameraNextFrame = true;
      }
      loopState = {
        progress: clamped,
        arrivalHoldSeconds: 0,
        loopCount: loopState.loopCount,
      };
      onTelemetry({
        progress: clamped,
        arrived: clamped >= 0.995,
        userOrbiting,
        loopCount: loopState.loopCount,
      });
    },
    triggerRfScan() {
      rfPulseAge = 0;
    },
    resetView() {
      userOrbiting = false;
      cameraPreset = 'convoy';
      snapCameraNextFrame = true;
      onTelemetry({
        progress: loopState.progress,
        arrived: loopState.progress >= 0.995,
        userOrbiting: false,
        loopCount: loopState.loopCount,
      });
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('end', onControlsEnd);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });

      envTex.dispose();
      skyTex.dispose();
      asphalt.map.dispose();
      asphalt.bump.dispose();
      asphalt.roughness.dispose();
      trailerTextures.map.dispose();
      trailerTextures.bump.dispose();
      grilleTex.dispose();
      doorBadgeTex.dispose();
      treadTex.dispose();
      terminalSign.dispose();
      highwaySignTex.dispose();
      contactShadowTex.dispose();
      softGlowTex.dispose();
      headlightPoolTex.dispose();
      suvPlateTex.dispose();
      truckPlateTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
