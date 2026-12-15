import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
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
  setViewportVisible: (visible: boolean) => void;
  setProgress: (progress: number) => void;
  triggerRfScan: () => void;
  resetView: () => void;
  dispose: () => void;
}

interface EscortSedanRig {
  group: THREE.Group;
  wheels: THREE.Group[];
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

  // Fine basalt mineral aggregate speckles (direct ImageData write avoids 12,000 fillRect calls)
  const asphaltImg = ctx.getImageData(0, 0, size, size);
  const asphaltData = asphaltImg.data;
  for (let i = 0; i < 12000; i++) {
    const x = (i * 73 + ((i / 29) | 0)) % (size - 1);
    const y = (i * 197 + ((i / 11) | 0)) % (size - 1);
    const r = 22 + (i % 24);
    const g = r + 2;
    const b = r + 5;
    for (let dy = 0; dy < 2; dy++) {
      const rowOffset = ((y + dy) * size + x) * 4;
      asphaltData[rowOffset] = r;
      asphaltData[rowOffset + 1] = g;
      asphaltData[rowOffset + 2] = b;
      asphaltData[rowOffset + 4] = r;
      asphaltData[rowOffset + 5] = g;
      asphaltData[rowOffset + 6] = b;
    }
  }
  ctx.putImageData(asphaltImg, 0, 0);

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

  // High-frequency aggregate bump map (direct ImageData buffer write)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bumpImg = bCtx.createImageData(256, 256);
  const bumpData = bumpImg.data;
  for (let p = 0; p < bumpData.length; p += 4) {
    bumpData[p] = 128;
    bumpData[p + 1] = 128;
    bumpData[p + 2] = 128;
    bumpData[p + 3] = 255;
  }
  for (let i = 0; i < 6500; i++) {
    const x = (i * 41) % 255;
    const y = (i * 113) % 255;
    const v = 84 + (i % 86);
    for (let dy = 0; dy < 2; dy++) {
      const rowOffset = ((y + dy) * 256 + x) * 4;
      bumpData[rowOffset] = v;
      bumpData[rowOffset + 1] = v;
      bumpData[rowOffset + 2] = v;
      bumpData[rowOffset + 4] = v;
      bumpData[rowOffset + 5] = v;
      bumpData[rowOffset + 6] = v;
    }
  }
  bCtx.putImageData(bumpImg, 0, 0);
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

function createAutomotiveEnvTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Rich automotive studio + coastal twilight horizon reflection map for deep black clearcoat
  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0.0, '#18263d');
  sky.addColorStop(0.22, '#284066');
  sky.addColorStop(0.42, '#4d678f');
  sky.addColorStop(0.485, '#e8b365');
  sky.addColorStop(0.515, '#c47e35');
  sky.addColorStop(0.545, '#2b2528');
  sky.addColorStop(0.66, '#0d1017');
  sky.addColorStop(1.0, '#05070b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 512);

  // Silky overhead automotive softbox ribbons so curved black hoods, roofs & fenders gleam cleanly
  for (const [y, h, alpha] of [
    [92, 26, 0.72],
    [148, 16, 0.48],
  ] as const) {
    const strip = ctx.createLinearGradient(0, y - h, 0, y + h);
    strip.addColorStop(0, 'rgba(235, 244, 255, 0)');
    strip.addColorStop(0.5, `rgba(244, 248, 255, ${alpha})`);
    strip.addColorStop(1, 'rgba(235, 244, 255, 0)');
    ctx.fillStyle = strip;
    ctx.fillRect(40, y - h, 944, h * 2);
  }

  // Warm sunset horizon glow accent
  const sun = ctx.createRadialGradient(740, 252, 8, 740, 252, 240);
  sun.addColorStop(0, 'rgba(255, 232, 178, 0.92)');
  sun.addColorStop(0.35, 'rgba(236, 164, 76, 0.44)');
  sun.addColorStop(1, 'rgba(30, 40, 60, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 1024, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createParametricJewelGrilleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#05070b';
  ctx.fillRect(0, 0, 512, 192);

  // Hyundai Azera Parametric Jewel cascading dark-chrome diamond facets
  const cols = 18;
  const rows = 7;
  const dx = 512 / cols;
  const dy = 192 / rows;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const cx = c * dx + (r % 2 === 0 ? 0 : dx * 0.5);
      const cy = r * dy;
      const w = dx * 0.42;
      const h = dy * 0.38;

      const grad = ctx.createLinearGradient(cx - w, cy - h, cx + w, cy + h);
      grad.addColorStop(0, '#7c879b');
      grad.addColorStop(0.45, '#2b3342');
      grad.addColorStop(1, '#0d1017');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy - h);
      ctx.lineTo(cx + w, cy);
      ctx.lineTo(cx, cy + h);
      ctx.lineTo(cx - w, cy);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(195, 208, 228, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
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
  rearMap: THREE.CanvasTexture;
  sunVisorMap: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  // Brushed metallic platinum-silver upper & lower structural panels
  const grad = ctx.createLinearGradient(0, 0, 0, 768);
  grad.addColorStop(0, '#eef1f5');
  grad.addColorStop(0.2, '#dde2ea');
  grad.addColorStop(0.85, '#c6cdd8');
  grad.addColorStop(1, '#aeb7c4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 768);

  // Subtle vertical corrugated aluminum panel ribs
  for (let x = 32; x < 2048; x += 48) {
    ctx.fillStyle = 'rgba(15, 20, 28, 0.08)';
    ctx.fillRect(x, 0, 5, 768);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.fillRect(x + 5, 0, 3, 768);
  }

  // Wide executive Obsidian-Black & Metallic-Gold Caveira Pronta Resposta livery signboard
  const bandGrad = ctx.createLinearGradient(0, 126, 0, 636);
  bandGrad.addColorStop(0, '#0c0f15');
  bandGrad.addColorStop(0.5, '#151923');
  bandGrad.addColorStop(1, '#090c11');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, 126, 2048, 510);

  // Gleaming double metallic-gold horizontal rules framing the brand name
  const goldGrad = ctx.createLinearGradient(0, 0, 2048, 0);
  goldGrad.addColorStop(0, '#c88d2a');
  goldGrad.addColorStop(0.25, '#ffd97d');
  goldGrad.addColorStop(0.5, '#f0b43e');
  goldGrad.addColorStop(0.75, '#ffe08d');
  goldGrad.addColorStop(1, '#c88d2a');
  ctx.fillStyle = goldGrad;
  ctx.fillRect(0, 126, 2048, 13);
  ctx.fillRect(0, 147, 2048, 4);
  ctx.fillRect(0, 611, 2048, 4);
  ctx.fillRect(0, 623, 2048, 13);

  // Tactical gold angular wing chevrons flanking left & right ends of trailer
  for (const side of [1, -1]) {
    ctx.save();
    ctx.translate(side === 1 ? 118 : 1930, 382);
    ctx.scale(side, 1);
    ctx.fillStyle = '#f5b942';
    for (let w = 0; w < 3; w++) {
      const yOff = -78 + w * 56;
      const len = 76 - w * 14;
      ctx.beginPath();
      ctx.moveTo(-40, yOff);
      ctx.lineTo(-40 + len, yOff);
      ctx.lineTo(-24 + len, yOff + 28);
      ctx.lineTo(-40, yOff + 28);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Top operational eyebrow
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5c156';
  ctx.font = '700 32px "JetBrains Mono", Consolas, monospace';
  ctx.fillText(
    'SEGURANÇA PESSOAL E EMPRESARIAL  ·  ESCOLTA VELADA  ·  RIO DE JANEIRO',
    1024,
    228
  );

  // Primary Brand Headline: CAVEIRA PRONTA RESPOSTA
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.font = '900 132px "Bahnschrift", "Arial Narrow", "Segoe UI", sans-serif';
  const word1 = 'CAVEIRA ';
  const word2 = 'PRONTA RESPOSTA';
  const w1 = ctx.measureText(word1).width;
  const w2 = ctx.measureText(word2).width;
  const startX = 1024 - (w1 + w2) * 0.5;

  ctx.textAlign = 'left';
  const silverTextGrad = ctx.createLinearGradient(0, 270, 0, 415);
  silverTextGrad.addColorStop(0, '#ffffff');
  silverTextGrad.addColorStop(0.55, '#e7ecf4');
  silverTextGrad.addColorStop(1, '#aeb8c9');
  ctx.fillStyle = silverTextGrad;
  ctx.fillText(word1, startX, 392);

  const goldTextGrad = ctx.createLinearGradient(0, 270, 0, 415);
  goldTextGrad.addColorStop(0, '#fff0b8');
  goldTextGrad.addColorStop(0.45, '#f6be4f');
  goldTextGrad.addColorStop(1, '#c98821');
  ctx.fillStyle = goldTextGrad;
  ctx.fillText(word2, startX + w1, 392);
  ctx.restore();

  // Subtitle strip
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e5e9f0';
  ctx.font = '700 36px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(
    'BLINDADOS EXECUTIVOS  ·  CONSULTORIA  ·  AUDITORIA  ·  CENTRAL 24H (21) 99610-1925',
    1024,
    494
  );

  ctx.fillStyle = '#f5b942';
  ctx.fillRect(490, 534, 1068, 3);
  ctx.font = '700 26px "JetBrains Mono", Consolas, monospace';
  ctx.fillStyle = '#c8d0de';
  ctx.fillText('CAVEIRA.PRONTARESPOSTA.COM', 1024, 578);

  // Authentic Brazilian CONTRAN red/white retroreflective safety strip
  for (let x = 0; x < 2048; x += 96) {
    ctx.fillStyle = (x / 96) % 2 === 0 ? '#c81e1e' : '#f8fafc';
    ctx.fillRect(x, 706, 88, 30);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  // Rear Cargo Doors Branded Texture ("CAVEIRA PRONTA RESPOSTA")
  const rearCanvas = document.createElement('canvas');
  rearCanvas.width = 512;
  rearCanvas.height = 512;
  const rCtx = rearCanvas.getContext('2d')!;
  rCtx.scale(0.5, 0.5);
  rCtx.fillStyle = '#d5dbe4';
  rCtx.fillRect(0, 0, 1024, 1024);

  // Center double-door seam
  rCtx.fillStyle = '#687282';
  rCtx.fillRect(509, 0, 6, 1024);

  // Upper obsidian rear brand plaque
  rCtx.fillStyle = '#0d1017';
  rCtx.fillRect(56, 140, 912, 460);
  rCtx.strokeStyle = '#f5b942';
  rCtx.lineWidth = 10;
  rCtx.strokeRect(64, 148, 896, 444);

  rCtx.textAlign = 'center';
  rCtx.fillStyle = '#ffffff';
  rCtx.font = '900 112px "Bahnschrift", "Arial Narrow", sans-serif';
  rCtx.fillText('CAVEIRA', 512, 315);
  rCtx.fillStyle = '#f6be4f';
  rCtx.font = '900 84px "Bahnschrift", "Arial Narrow", sans-serif';
  rCtx.fillText('PRONTA RESPOSTA', 512, 422);
  rCtx.fillStyle = '#d8e0ec';
  rCtx.font = '700 34px "JetBrains Mono", Consolas, monospace';
  rCtx.fillText('RIO DE JANEIRO · 24H', 512, 524);

  for (let x = 32; x < 992; x += 96) {
    rCtx.fillStyle = Math.floor(x / 96) % 2 === 0 ? '#c81e1e' : '#f8fafc';
    rCtx.fillRect(x, 936, 86, 34);
  }
  const rearMap = new THREE.CanvasTexture(rearCanvas);
  rearMap.colorSpace = THREE.SRGBColorSpace;
  rearMap.anisotropy = maxAnisotropy;

  // Front Cab Sun-Visor Header Plaque ("CAVEIRA PRONTA RESPOSTA")
  const visorCanvas = document.createElement('canvas');
  visorCanvas.width = 1024;
  visorCanvas.height = 128;
  const vCtx = visorCanvas.getContext('2d')!;
  vCtx.fillStyle = '#0b0e14';
  vCtx.fillRect(0, 0, 1024, 128);
  vCtx.strokeStyle = '#f5b942';
  vCtx.lineWidth = 6;
  vCtx.strokeRect(6, 6, 1012, 116);
  vCtx.textAlign = 'center';
  vCtx.fillStyle = '#f6be4f';
  vCtx.font = '900 60px "Bahnschrift", "Arial Narrow", sans-serif';
  vCtx.fillText('CAVEIRA PRONTA RESPOSTA', 512, 84);
  const sunVisorMap = new THREE.CanvasTexture(visorCanvas);
  sunVisorMap.colorSpace = THREE.SRGBColorSpace;
  sunVisorMap.anisotropy = maxAnisotropy;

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

  return { map, rearMap, sunVisorMap, bump };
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

  // Authentic Rio de Janeiro Municipal Deep-Blue Urban Avenue Sign (CET-Rio / Orla)
  ctx.fillStyle = '#0c3b75';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = '#f4f7fb';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 1004, 172);

  ctx.fillStyle = '#ffd166';
  ctx.font = '700 27px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('RIO DE JANEIRO  ·  ZONA SUL  ·  ATERRO DO FLAMENGO / BOTAFOGO', 512, 68);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px "Bahnschrift", "Barlow Condensed", sans-serif';
  ctx.fillText('AV. ATLÂNTICA   ·   CORCOVADO / CRISTO REDENTOR', 512, 142);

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

/**
 * Authentic High-DPI Brazilian "Nova Placa Mercosul" (Padrão CONTRAN / Mercosul LLLNLNN)
 * Royal blue top header (#003399), Mercosul Southern Cross emblem (left), BRASIL (center),
 * Brazilian National Flag (right), QR code + BR watermark (bottom-left), bold FE-Schrift characters.
 */
function createLicensePlateTexture(code: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 176;
  const ctx = canvas.getContext('2d')!;

  // White retroreflective aluminum plate base
  ctx.fillStyle = '#f6f8fc';
  ctx.fillRect(0, 0, 512, 176);

  // Subtle retroreflective silver micro-sheen gradient
  const sheen = ctx.createLinearGradient(0, 44, 512, 176);
  sheen.addColorStop(0, '#ffffff');
  sheen.addColorStop(0.5, '#eef2f8');
  sheen.addColorStop(1, '#fafcff');
  ctx.fillStyle = sheen;
  ctx.fillRect(6, 46, 500, 124);

  // Official Mercosul Royal Blue Header Band (#003399)
  ctx.fillStyle = '#003399';
  ctx.fillRect(6, 6, 500, 42);

  // Left: Mercosul Southern Cross (Cruzeiro do Sul) 4 stars + curved horizon arc
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(38, 42, 22, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  for (const [sx, sy, sr] of [
    [38, 15, 2.8],
    [30, 22, 2.4],
    [46, 21, 2.4],
    [38, 28, 2.5],
  ] as const) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = '700 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MERCOSUL', 38, 43);

  // Center: BRASIL
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BRASIL', 256, 36);

  // Right: Official Brazilian Flag (Bandeira do Brasil)
  const fx = 446;
  const fy = 12;
  const fw = 46;
  const fh = 30;
  ctx.fillStyle = '#009c3b';
  ctx.fillRect(fx, fy, fw, fh);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(fx, fy, fw, fh);

  ctx.fillStyle = '#ffdf00';
  ctx.beginPath();
  ctx.moveTo(fx + fw * 0.5, fy + 4);
  ctx.lineTo(fx + fw - 5, fy + fh * 0.5);
  ctx.lineTo(fx + fw * 0.5, fy + fh - 4);
  ctx.lineTo(fx + 5, fy + fh * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#002776';
  ctx.beginPath();
  ctx.arc(fx + fw * 0.5, fy + fh * 0.5, 7.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(fx + fw * 0.5 - 1, fy + fh * 0.5 + 5, 8.5, Math.PI * 1.22, Math.PI * 1.82);
  ctx.stroke();

  // Bottom-Left: Mercosul QR Code + Blue "BR" Security Mark
  const qx = 18;
  const qy = 58;
  ctx.fillStyle = '#141821';
  ctx.fillRect(qx, qy, 8, 8);
  ctx.fillRect(qx + 16, qy, 8, 8);
  ctx.fillRect(qx, qy + 16, 8, 8);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      if ((r * 7 + c * 11 + code.charCodeAt(c % code.length)) % 3 === 0) {
        ctx.fillRect(qx + c * 4, qy + r * 4, 3, 3);
      }
    }
  }
  ctx.fillStyle = '#003399';
  ctx.font = '900 22px "Bahnschrift", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BR', 17, 156);

  // Main 7-Character Mercosul Alphanumeric Code (LLLNLNN)
  ctx.fillStyle = '#0a0c10';
  ctx.font = '900 96px "Bahnschrift", "Cascadia Mono", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(code, 272, 144);

  // Outer raised black/charcoal stamped plate border
  ctx.strokeStyle = '#12151c';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 166);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createMercosulPlateAssembly(
  plateMat: THREE.Material,
  bracketMat: THREE.Material,
  width = 0.43,
  height = 0.142
): THREE.Group {
  const holder = new THREE.Group();

  // Molded 3D black automotive license-plate frame/bracket keeping plate cleanly proud of bumper curves
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.036, height + 0.032, 0.026),
    bracketMat
  );
  holder.add(frame);

  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), plateMat);
  face.position.z = 0.0145;
  holder.add(face);

  return holder;
}

function createPortugueseMosaicTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm cream-white Portuguese limestone base ("pedra portuguesa branca")
  ctx.fillStyle = '#dcd7cc';
  ctx.fillRect(0, 0, 512, 512);

  // Iconic Copacabana / Rio de Janeiro sinusoidal black basalt wave bands
  ctx.fillStyle = '#1d1f24';
  const wavePeriod = 128;
  const bandThickness = 36;
  for (let baseX = -64; baseX < 576; baseX += 112) {
    ctx.beginPath();
    for (let y = 0; y <= 512; y += 4) {
      const waveX = baseX + Math.sin((y / wavePeriod) * Math.PI * 2) * 30;
      if (y === 0) ctx.moveTo(waveX, y);
      else ctx.lineTo(waveX, y);
    }
    for (let y = 512; y >= 0; y -= 4) {
      const waveX = baseX + bandThickness + Math.sin((y / wavePeriod) * Math.PI * 2) * 30;
      ctx.lineTo(waveX, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Fine hand-laid mosaic stone cobble grain (direct ImageData write)
  const mosaicImg = ctx.getImageData(0, 0, 512, 512);
  const mosaicData = mosaicImg.data;
  for (let i = 0; i < 6000; i++) {
    const sx = (i * 67) % 510;
    const sy = (i * 149) % 510;
    const delta = i % 2 === 0 ? 18 : -18;
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        const idx = ((sy + dy) * 512 + (sx + dx)) * 4;
        mosaicData[idx] = Math.max(0, Math.min(255, mosaicData[idx] + delta));
        mosaicData[idx + 1] = Math.max(0, Math.min(255, mosaicData[idx + 1] + delta));
        mosaicData[idx + 2] = Math.max(0, Math.min(255, mosaicData[idx + 2] + delta));
      }
    }
  }
  ctx.putImageData(mosaicImg, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.3, 42);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRioBuildingFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Classic Zona Sul / Botafogo / Flamengo twilight apartment & corporate concrete facade
  ctx.fillStyle = '#252a34';
  ctx.fillRect(0, 0, 256, 512);

  // Horizontal balcony slabs
  for (let y = 24; y < 480; y += 52) {
    ctx.fillStyle = '#333946';
    ctx.fillRect(8, y - 6, 240, 6);

    for (let c = 0; c < 4; c++) {
      const wx = 18 + c * 58;
      const lit = (y * 3 + c * 7) % 5 !== 0;
      if (lit) {
        const wGrad = ctx.createLinearGradient(wx, y, wx, y + 32);
        wGrad.addColorStop(0, '#ffe3a3');
        wGrad.addColorStop(1, '#d6953e');
        ctx.fillStyle = wGrad;
      } else {
        ctx.fillStyle = '#141923';
      }
      ctx.fillRect(wx, y + 2, 42, 30);

      // Balcony glass railing
      ctx.fillStyle = 'rgba(165, 195, 230, 0.25)';
      ctx.fillRect(wx - 2, y + 22, 46, 11);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Iconic Rio de Janeiro Landmark: Steep Granite Morro do Corcovado topped by the
 * Art Déco Pedestal and Floodlit 3D Cristo Redentor with Outstretched Arms overlooking the avenue.
 */
function createCorcovadoAndCristo(softGlowTex: THREE.CanvasTexture): THREE.Group {
  const landmark = new THREE.Group();

  // 1. Steep Asymmetric Granite Corcovado Peak + Dark Tijuca Atlantic Forest Base
  const segR = 40;
  const segH = 24;
  const peakHeight = 10.4;
  const baseRadius = 19.5;
  const corcovadoGeo = new THREE.CylinderGeometry(1.55, baseRadius, peakHeight, segR, segH, false);
  corcovadoGeo.translate(0, peakHeight * 0.5, 0);

  const pos = corcovadoGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const forestCol = new THREE.Color(0x0c1618);
  const graniteDarkCol = new THREE.Color(0x232a35);
  const graniteLitCol = new THREE.Color(0x4b4744);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const t = Math.max(0, Math.min(1, vy / peakHeight));
    const ang = Math.atan2(vz, vx);

    // Steep hunched Corcovado granite cliff silhouette ("hunchback" rock face facing the bay)
    if (t < 0.97) {
      const cliffProfile = Math.pow(1 - t, 0.72);
      const radiusTarget = 1.75 + (baseRadius - 1.75) * cliffProfile;
      const curR = Math.hypot(vx, vz);
      if (curR > 0.01) {
        const crag =
          1 +
          0.14 * Math.sin(ang * 3 + t * 5) +
          0.08 * Math.cos(ang * 5 - t * 7) +
          (Math.cos(ang - 0.7) > 0 ? 0.06 * (1 - t) : -0.08 * Math.sin(t * Math.PI));
        const scale = (radiusTarget * crag) / curR;
        pos.setX(i, vx * scale);
        pos.setZ(i, vz * scale);
      }
    }

    if (t < 0.52) {
      tmpCol.lerpColors(forestCol, graniteDarkCol, t / 0.52);
    } else {
      tmpCol.lerpColors(graniteDarkCol, graniteLitCol, (t - 0.52) / 0.48);
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  corcovadoGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  corcovadoGeo.computeVertexNormals();

  const corcovadoMesh = new THREE.Mesh(
    corcovadoGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04,
    })
  );
  landmark.add(corcovadoMesh);

  // Twinkling Santa Teresa / Cosme Velho hillside lights along the lower slopes of Corcovado
  const slopeLightsCount = 54;
  const slopeDotGeo = new THREE.BoxGeometry(0.32, 0.24, 0.32);
  const slopeDotMat = new THREE.MeshBasicMaterial({ color: 0xffcf78 });
  const slopeLights = new THREE.InstancedMesh(slopeDotGeo, slopeDotMat, slopeLightsCount);
  const sMat = new THREE.Matrix4();
  const sPos = new THREE.Vector3();
  const sQuat = new THREE.Quaternion();
  const sScale = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < slopeLightsCount; i++) {
    const a = -0.55 + ((i * 29) % 100) * 0.022;
    const h = 1.1 + ((i * 17) % 10) * 0.58;
    const r = (1 - h / peakHeight) * baseRadius * 0.96;
    sPos.set(Math.cos(a) * r, h, Math.sin(a) * r);
    sMat.compose(sPos, sQuat, sScale);
    slopeLights.setMatrixAt(i, sMat);
  }
  slopeLights.instanceMatrix.needsUpdate = true;
  landmark.add(slopeLights);

  // 2. Stepped Octagonal Art Déco Soapstone Pedestal + Warm Architectural Up-Lights
  const pedestalGroup = new THREE.Group();
  pedestalGroup.position.y = peakHeight - 0.1;

  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0xd8d2c5,
    emissive: 0x8a6d3b,
    emissiveIntensity: 0.55,
    roughness: 0.65,
    metalness: 0.08,
  });
  const terrace = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.1, 0.45, 8), pedestalMat);
  terrace.position.y = 0.2;
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.15, 1.1, 8), pedestalMat);
  plinth.position.y = 0.95;
  pedestalGroup.add(terrace, plinth);

  // 3. Sculpted 3D Cristo Redentor Monument (Soapstone / Pedra-Sabão Art Déco Silhouette)
  const cristoGroup = new THREE.Group();
  cristoGroup.position.y = 1.5;
  cristoGroup.scale.setScalar(0.88);

  const soapstoneMat = new THREE.MeshStandardMaterial({
    color: 0xf7f3ea,
    emissive: 0xffe4b2,
    emissiveIntensity: 1.28,
    roughness: 0.48,
    metalness: 0.05,
  });

  // Flowing Art Déco draped tunic widening smoothly from base hem to chest/shoulders
  const robePoints = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.72, 0.0),
    new THREE.Vector2(0.62, 0.9),
    new THREE.Vector2(0.56, 2.2),
    new THREE.Vector2(0.64, 3.35),
    new THREE.Vector2(0.76, 4.05),
    new THREE.Vector2(0.42, 4.35),
    new THREE.Vector2(0.01, 4.38),
  ];
  const robeGeo = new THREE.LatheGeometry(robePoints, 20);
  robeGeo.scale(1.0, 1.0, 0.64);
  const robeMesh = new THREE.Mesh(robeGeo, soapstoneMat);
  cristoGroup.add(robeMesh);

  // Sculpted Art Déco diagonal mantle drape across the chest
  const mantle = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.55, 0.72), soapstoneMat);
  mantle.position.set(0, 2.85, 0.05);
  mantle.rotation.z = 0.14;
  cristoGroup.add(mantle);

  // Wide Outstretched Horizontal Arms + Draped Flowing Sleeves + Open Hands (Iconic Cross Silhouette)
  const armSpan = 5.15;
  const armsBar = new THREE.Mesh(new THREE.BoxGeometry(armSpan, 0.42, 0.44), soapstoneMat);
  armsBar.position.set(0, 3.96, 0.02);
  cristoGroup.add(armsBar);

  // Flowing Art Déco tapered under-sleeves beneath outstretched arms
  for (const side of [-1, 1]) {
    const sleeveShape = new THREE.Shape();
    sleeveShape.moveTo(0, 3.25);
    sleeveShape.lineTo(side * 0.65, 3.25);
    sleeveShape.lineTo(side * (armSpan * 0.46), 3.82);
    sleeveShape.lineTo(side * (armSpan * 0.5), 3.96);
    sleeveShape.lineTo(0, 4.12);
    sleeveShape.closePath();

    const sleeveGeo = new THREE.ExtrudeGeometry(sleeveShape, { depth: 0.34, bevelEnabled: false });
    sleeveGeo.translate(0, 0, -0.17);
    cristoGroup.add(new THREE.Mesh(sleeveGeo, soapstoneMat));

    // Open outstretched hands
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.14), soapstoneMat);
    hand.position.set(side * (armSpan * 0.5 + 0.18), 3.96, 0.04);
    cristoGroup.add(hand);
  }

  // Slightly bowed serene Art Déco head + hair/neck looking protectively down over Rio de Janeiro
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.36, 12), soapstoneMat);
  neck.position.set(0, 4.46, 0.04);
  cristoGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 14), soapstoneMat);
  head.scale.set(0.84, 1.18, 0.92);
  head.position.set(0, 4.92, 0.11);
  head.rotation.x = 0.2;
  cristoGroup.add(head);

  // Soft golden-white floodlight glow halo illuminating Cristo Redentor against the Rio night sky
  const floodGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softGlowTex,
      color: 0xffe6b3,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  floodGlow.position.set(0, 3.4, -0.4);
  floodGlow.scale.set(9.5, 9.5, 1);
  cristoGroup.add(floodGlow);

  pedestalGroup.add(cristoGroup);
  landmark.add(pedestalGroup);

  return landmark;
}

function createPalmCanopyGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  const layers: Array<{ count: number; len: number; rise: number; droop: number; offsetAng: number }> = [
    { count: 8, len: 2.35, rise: 0.55, droop: 0.75, offsetAng: 0 },
    { count: 5, len: 1.75, rise: 0.85, droop: 0.35, offsetAng: 0.38 },
  ];

  for (const layer of layers) {
    for (let f = 0; f < layer.count; f++) {
      const az = (f / layer.count) * Math.PI * 2 + layer.offsetAng;
      const cosA = Math.cos(az);
      const sinA = Math.sin(az);
      const segs = 6;

      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const r = t * layer.len;
        const y = Math.sin(t * Math.PI * 0.72) * layer.rise - t * t * layer.droop;
        const halfW = Math.sin(Math.pow(t, 0.65) * Math.PI) * 0.28 + 0.02 * (1 - t);

        // Left & right leaflet edges + raised central spine rib for 3D volume
        const lx = cosA * r - sinA * halfW;
        const lz = sinA * r + cosA * halfW;
        const rx = cosA * r + sinA * halfW;
        const rz = sinA * r - cosA * halfW;

        positions.push(lx, y - 0.05 * t, lz);
        positions.push(cosA * r, y + 0.04, sinA * r);
        positions.push(rx, y - 0.05 * t, rz);
      }

      for (let s = 0; s < segs; s++) {
        const row0 = vertOffset + s * 3;
        const row1 = vertOffset + (s + 1) * 3;
        indices.push(row0, row1, row0 + 1, row0 + 1, row1, row1 + 1);
        indices.push(row0 + 1, row1 + 1, row0 + 2, row0 + 2, row1 + 1, row1 + 2);
      }
      vertOffset += (segs + 1) * 3;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
/**
 * Iconic Pão de Açúcar & Morro da Urca Twin Granite Monoliths rising across Guanabara Bay (+X seafront).
 */
function createSugarloafSilhouette(): THREE.Group {
  const group = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x18212e,
    roughness: 0.92,
    metalness: 0.05,
  });

  // Tall domed Pão de Açúcar monolith
  const pao = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 18), rockMat);
  pao.scale.set(0.85, 1.38, 1.15);
  pao.position.set(0, 3.5, 0);
  group.add(pao);

  // Lower adjacent Morro da Urca dome
  const urca = new THREE.Mesh(new THREE.SphereGeometry(12, 20, 14), rockMat);
  urca.scale.set(0.9, 0.82, 1.35);
  urca.position.set(-4, 0.5, 22);
  group.add(urca);

  return group;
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

function createShowroomSedanWheel(
  model: 'corolla' | 'azera',
  outwardSide: -1 | 1,
  radius: number,
  width: number,
  tireMat: THREE.Material,
  machinedAlloyMat: THREE.Material,
  darkPocketMat: THREE.Material,
  brakeMat: THREE.Material,
  caliperMat: THREE.Material
): THREE.Group {
  const wheel = new THREE.Group();
  const isAzera = model === 'azera';

  // Sculpted low-profile radial tire with realistic rounded Michelin-style tread shoulder
  const halfW = width * 0.5;
  const rimR = radius * (isAzera ? 0.67 : 0.64);
  const tirePoints = [
    new THREE.Vector2(rimR * 0.96, -halfW * 0.86),
    new THREE.Vector2(rimR * 1.03, -halfW * 0.96),
    new THREE.Vector2(radius * 0.84, -halfW),
    new THREE.Vector2(radius * 0.965, -halfW * 0.9),
    new THREE.Vector2(radius, -halfW * 0.72),
    new THREE.Vector2(radius, halfW * 0.72),
    new THREE.Vector2(radius * 0.965, halfW * 0.9),
    new THREE.Vector2(radius * 0.84, halfW),
    new THREE.Vector2(rimR * 1.03, halfW * 0.96),
    new THREE.Vector2(rimR * 0.96, halfW * 0.86),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePoints, 36);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  // Gloss dark-gunmetal inner wheel barrel + deep inner backplate
  const barrelGeo = new THREE.CylinderGeometry(rimR * 0.97, rimR * 0.97, width * 0.82, 32, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  wheel.add(new THREE.Mesh(barrelGeo, darkPocketMat));

  const backDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.95, rimR * 0.95, 0.02, 24),
    darkPocketMat
  );
  backDisc.rotation.z = Math.PI / 2;
  backDisc.position.x = -outwardSide * (halfW * 0.18);
  wheel.add(backDisc);

  const side = outwardSide;
  const lipRing = new THREE.Mesh(
    new THREE.TorusGeometry(rimR * 0.985, radius * 0.024, 12, 36),
    machinedAlloyMat
  );
  lipRing.rotation.y = Math.PI / 2;
  lipRing.position.x = side * (halfW * 0.82);
  wheel.add(lipRing);

  // Ventilated metallic brake rotor disc + multi-piston caliper behind outer spokes
  const rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.78, rimR * 0.78, 0.026, 28),
    brakeMat
  );
  rotor.rotation.z = Math.PI / 2;
  rotor.position.x = side * (halfW * 0.34);
  wheel.add(rotor);

  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(0.058, rimR * 0.42, rimR * 0.26),
    caliperMat
  );
  caliper.position.set(side * (halfW * 0.43), rimR * 0.38, -rimR * 0.36);
  caliper.rotation.x = 0.55;
  wheel.add(caliper);

  // Concave diamond-cut multi-spoke alloy face sloping inward toward center hub
  if (isAzera) {
    // Azera 19" Executive 15-spoke directional turbine diamond-cut wheel
    const spokeCount = 15;
    for (let s = 0; s < spokeCount; s++) {
      const angle = (s / spokeCount) * Math.PI * 2;
      const spokeGroup = new THREE.Group();
      spokeGroup.rotation.x = angle;

      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, rimR * 0.77, radius * 0.042),
        machinedAlloyMat
      );
      blade.position.set(side * (halfW * 0.73), rimR * 0.57, radius * 0.035);
      blade.rotation.z = side * -0.12;
      blade.rotation.x = 0.14;
      spokeGroup.add(blade);
      wheel.add(spokeGroup);
    }
  } else {
    // Corolla Altis 18" Bi-Tone 5x Twin-V (10-spoke) machined alloy wheel
    const pairs = 5;
    for (let p = 0; p < pairs; p++) {
      const baseAngle = (p / pairs) * Math.PI * 2;
      for (const vSign of [-1, 1]) {
        const spokeGroup = new THREE.Group();
        spokeGroup.rotation.x = baseAngle + vSign * 0.19;

        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(0.03, rimR * 0.77, radius * 0.048),
          machinedAlloyMat
        );
        spoke.position.set(side * (halfW * 0.73), rimR * 0.57, vSign * radius * 0.045);
        spoke.rotation.z = side * -0.11;
        spoke.rotation.x = -vSign * 0.18;
        spokeGroup.add(spoke);
        wheel.add(spokeGroup);
      }
    }
  }

  // Recessed center hub bowl + chrome emblem ring + 5 lug bolts
  const hubCap = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.22, rimR * 0.25, 0.04, 20),
    darkPocketMat
  );
  hubCap.rotation.z = Math.PI / 2;
  hubCap.position.x = side * (halfW * 0.66);
  wheel.add(hubCap);

  const hubRing = new THREE.Mesh(
    new THREE.TorusGeometry(rimR * 0.13, 0.008, 8, 20),
    machinedAlloyMat
  );
  hubRing.rotation.y = Math.PI / 2;
  hubRing.position.x = side * (halfW * 0.685);
  wheel.add(hubRing);

  for (let l = 0; l < 5; l++) {
    const la = (l / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.025, 8),
      machinedAlloyMat
    );
    lug.rotation.z = Math.PI / 2;
    lug.position.set(
      side * (halfW * 0.68),
      Math.cos(la) * rimR * 0.18,
      Math.sin(la) * rimR * 0.18
    );
    wheel.add(lug);
  }

  return wheel;
}

interface SedanDimensions {
  isAzera: boolean;
  halfLen: number;
  halfWidth: number;
  cabinHalfWidth: number;
  wheelRadius: number;
  frontAxleZ: number;
  rearAxleZ: number;
  trackHalfX: number;
  cowlZ: number;
  roofFrontZ: number;
  roofRearZ: number;
  deckFrontZ: number;
  roofHeight: number;
}

function smoothStep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function evalPiecewiseSmooth(z: number, knots: Array<[number, number]>): number {
  if (z <= knots[0][0]) return knots[0][1];
  for (let i = 0; i < knots.length - 1; i++) {
    const [z0, v0] = knots[i];
    const [z1, v1] = knots[i + 1];
    if (z <= z1) {
      const t = smoothStep(z0, z1, z);
      return v0 + (v1 - v0) * t;
    }
  }
  return knots[knots.length - 1][1];
}

function evaluateSedanSection(z: number, d: SedanDimensions) {
  const s = z / d.halfLen; // -1 (rear) .. +1 (front)

  // Authentic automotive superellipse plan-view curvature: full fender width up to wrap-around lamps, smooth nose/tail arc
  const noseTaper =
    s > 0.84 ? 1 - 0.24 * Math.pow((s - 0.84) / 0.16, 1.85) : 1;
  const tailTaper =
    s < -0.85 ? 1 - 0.2 * Math.pow((-0.85 - s) / 0.15, 1.85) : 1;
  const waistTuck = -0.015 * Math.exp(-Math.pow((z - 0.05) / 0.95, 2));
  const frontFlare = 0.042 * Math.exp(-Math.pow((z - d.frontAxleZ) / 0.48, 2));
  const rearFlare = (d.isAzera ? 0.05 : 0.044) * Math.exp(-Math.pow((z - d.rearAxleZ) / 0.52, 2));

  const halfW = d.halfWidth * noseTaper * tailTaper + waistTuck + frontFlare + rearFlare;

  // Real 3D circular wheel-arch cutout along lower sill
  const archR = d.wheelRadius + 0.05;
  let ySill = 0.215;
  if (s > 0.86) ySill += 0.04 * Math.pow((s - 0.86) / 0.14, 1.6);
  if (s < -0.84) ySill += 0.055 * Math.pow((-0.84 - s) / 0.16, 1.6);

  let archLipFlare = 0;
  for (const axleZ of [d.frontAxleZ, d.rearAxleZ]) {
    const dz = z - axleZ;
    if (Math.abs(dz) < archR) {
      const archY = d.wheelRadius + 0.008 + Math.sqrt(Math.max(0, archR * archR - dz * dz));
      if (archY > ySill) {
        ySill = archY;
        archLipFlare = 0.022 * (1 - Math.pow(dz / archR, 2));
      }
    }
  }

  // Smooth wedge shoulder beltline (tornado crease) meeting vertical front & rear fascias cleanly
  const yBelt = evalPiecewiseSmooth(z, [
    [-d.halfLen, d.isAzera ? 0.93 : 0.92],
    [-d.halfLen + 0.14, d.isAzera ? 1.05 : 1.03],
    [d.deckFrontZ, d.isAzera ? 1.03 : 1.01],
    [0.0, d.isAzera ? 0.97 : 0.95],
    [d.cowlZ, d.isAzera ? 0.93 : 0.91],
    [d.halfLen - 0.42, d.isAzera ? 0.8 : 0.77],
    [d.halfLen - 0.06, d.isAzera ? 0.71 : 0.68],
    [d.halfLen, d.isAzera ? 0.68 : 0.65],
  ]);

  // Centerline silhouette (vertical shark-nose fascia -> hood -> raked windshield -> fastback roof -> trunk ducktail)
  const yCenter = evalPiecewiseSmooth(z, [
    [-d.halfLen, d.isAzera ? 0.95 : 0.94],
    [-d.halfLen + 0.08, d.isAzera ? 1.075 : 1.06], // Integrated trunk ducktail lip
    [d.deckFrontZ, d.isAzera ? 1.05 : 1.03],
    [d.roofRearZ, d.roofHeight - 0.015],
    [(d.roofFrontZ + d.roofRearZ) * 0.5, d.roofHeight + 0.018],
    [d.roofFrontZ, d.roofHeight - 0.01],
    [d.cowlZ, d.isAzera ? 0.945 : 0.925],
    [d.halfLen - 0.48, d.isAzera ? 0.825 : 0.795],
    [d.halfLen - 0.06, d.isAzera ? 0.72 : 0.69],
    [d.halfLen, d.isAzera ? 0.69 : 0.66],
  ]);

  // Cabin greenhouse blend (0 on wide planted hood/trunk shoulders, 1 along tapered cabin roof)
  const cabinUp = smoothStep(d.cowlZ + 0.05, d.roofFrontZ - 0.05, z);
  const cabinDown = 1 - smoothStep(d.roofRearZ + 0.05, d.deckFrontZ - 0.06, z);
  const cabinFactor = Math.max(0, Math.min(1, cabinUp * cabinDown));

  const topHalfW = THREE.MathUtils.lerp(halfW * 0.9, d.cabinHalfWidth, cabinFactor);

  return { halfW, archLipFlare, ySill, yBelt, yCenter, topHalfW, cabinFactor };
}

/**
 * Evaluates a single 3D point on the closed transverse cross-section ring at longitudinal coordinate z.
 * u runs 0 -> 1 around the perimeter:
 *   0.00 = bottom-center underbody
 *   0.08..0.28 = right sill -> sculpted door flank -> shoulder tornado line -> upper roof rail
 *   0.50 = top-center (hood / windshield / roof / trunk)
 *   0.72..0.92 = left upper roof rail -> shoulder line -> door flank -> left sill
 *   1.00 = bottom-center underbody
 */
function evalSedanRingPoint(u: number, z: number, d: SedanDimensions, out: THREE.Vector3): THREE.Vector3 {
  // Plan-view elliptical nose/tail bumper curvature so front & rear wrap organically
  let zCurved = z;
  const s = z / d.halfLen;
  const sec = evaluateSedanSection(z, d);

  const isRight = u <= 0.5;
  const side = isRight ? 1 : -1;
  // local parameter p: 0 = bottom-center, 1 = top-center
  const p = isRight ? u * 2 : (1 - u) * 2;

  let xAbs = 0;
  let y = 0.22;

  const yUnder = 0.205;
  const wSill = sec.halfW * 0.93 + sec.archLipFlare;
  const wMax = sec.halfW + sec.archLipFlare * 0.65;
  const yMidFlank = sec.ySill + (sec.yBelt - sec.ySill) * 0.54;
  const yShoulder = sec.yBelt;
  const yRoofEdge = THREE.MathUtils.lerp(
    sec.yBelt + (sec.yCenter - sec.yBelt) * 0.72,
    sec.yCenter - 0.036,
    sec.cabinFactor
  );

  if (p < 0.14) {
    // Underbody pan -> lower rocker sill corner
    const t = p / 0.14;
    xAbs = wSill * Math.sin(t * Math.PI * 0.5);
    y = THREE.MathUtils.lerp(yUnder, sec.ySill, t * t);
  } else if (p < 0.34) {
    // Rocker sill -> lower door subtle sculptural undercut -> mid-door swell
    const t = (p - 0.14) / 0.2;
    const undercut = -0.016 * Math.sin(t * Math.PI) * (1 - sec.archLipFlare * 25);
    xAbs = THREE.MathUtils.lerp(wSill, wMax, smoothStep(0, 1, t)) + undercut;
    y = THREE.MathUtils.lerp(sec.ySill, yMidFlank, t);
  } else if (p < 0.54) {
    // Mid-door swell -> crisp stamped shoulder beltline (tornado line)
    const t = (p - 0.34) / 0.2;
    xAbs = THREE.MathUtils.lerp(wMax, sec.halfW * 0.965, t * t);
    y = THREE.MathUtils.lerp(yMidFlank, yShoulder, t);
  } else if (p < 0.8) {
    // Shoulder beltline -> inward tumblehome greenhouse / hood bevel
    const t = (p - 0.54) / 0.26;
    const ease = smoothStep(0, 1, t);
    xAbs = THREE.MathUtils.lerp(sec.halfW * 0.965, sec.topHalfW, ease);
    y = THREE.MathUtils.lerp(yShoulder, yRoofEdge, t);
  } else {
    // Roof rail / hood outer crease -> crowned centerline
    const t = (p - 0.8) / 0.2;
    xAbs = sec.topHalfW * Math.cos(t * Math.PI * 0.5);
    const crown = Math.sin((1 - (1 - t) * (1 - t)) * Math.PI * 0.5);
    // Subtle hood power-bulge channels when forward of windshield cowl
    const hoodPowerCrease =
      z > d.cowlZ + 0.08 && z < d.halfLen - 0.16
        ? 0.014 * Math.sin(t * Math.PI * 2) * smoothStep(d.halfLen - 0.15, d.cowlZ + 0.3, z)
        : 0;
    y = THREE.MathUtils.lerp(yRoofEdge, sec.yCenter, crown) + hoodPowerCrease;
  }

  // Organic wrap-around bumper arc in plan view at extreme nose & tail
  const latRatio = sec.halfW > 0.01 ? Math.min(1, xAbs / (sec.halfW + 0.05)) : 0;
  if (s > 0.78) {
    const frontFactor = smoothStep(0.78, 1.0, s);
    zCurved -= latRatio * latRatio * (d.isAzera ? 0.21 : 0.19) * frontFactor;
  } else if (s < -0.8) {
    const rearFactor = smoothStep(-0.8, -1.0, s);
    zCurved += latRatio * latRatio * (d.isAzera ? 0.17 : 0.15) * rearFactor;
  }

  return out.set(side * xAbs, y, zCurved);
}

function buildSculptedSedanBodyGeometry(d: SedanDimensions): THREE.BufferGeometry {
  const nz = 72;
  const nr = 44; // welded closed ring (0 .. nr-1)

  const ringVertCount = (nz + 1) * nr;
  const rearCapIdx = ringVertCount;
  const frontCapIdx = ringVertCount + 1;
  const totalVerts = ringVertCount + 2;

  const positions = new Float32Array(totalVerts * 3);
  const tmp = new THREE.Vector3();

  for (let i = 0; i <= nz; i++) {
    // Cosine-clustered spacing near front & rear bumpers and wheel arches for extra-smooth curvature
    const lin = i / nz;
    const shaped = 0.5 - 0.5 * Math.cos(lin * Math.PI);
    const blend = THREE.MathUtils.lerp(lin, shaped, 0.38);
    const z = -d.halfLen + blend * (d.halfLen * 2);

    for (let j = 0; j < nr; j++) {
      const u = j / nr;
      evalSedanRingPoint(u, z, d, tmp);
      const idx = (i * nr + j) * 3;
      positions[idx] = tmp.x;
      positions[idx + 1] = tmp.y;
      positions[idx + 2] = tmp.z;
    }
  }

  // Rear & front nose center cap vertices
  const rearSec = evaluateSedanSection(-d.halfLen, d);
  positions[rearCapIdx * 3] = 0;
  positions[rearCapIdx * 3 + 1] = (rearSec.ySill + rearSec.yCenter) * 0.5;
  positions[rearCapIdx * 3 + 2] = -d.halfLen - 0.015;

  const frontSec = evaluateSedanSection(d.halfLen, d);
  positions[frontCapIdx * 3] = 0;
  positions[frontCapIdx * 3 + 1] = (frontSec.ySill + frontSec.yCenter) * 0.5;
  positions[frontCapIdx * 3 + 2] = d.halfLen + 0.015;

  const indices: number[] = [];
  for (let i = 0; i < nz; i++) {
    for (let j = 0; j < nr; j++) {
      const jNext = (j + 1) % nr;
      const a = i * nr + j;
      const b = i * nr + jNext;
      const c = (i + 1) * nr + jNext;
      const e = (i + 1) * nr + j;
      indices.push(a, b, e, b, c, e);
    }
  }

  // Smooth end caps at rear bumper (i = 0) and front bumper (i = nz)
  for (let j = 0; j < nr; j++) {
    const jNext = (j + 1) % nr;
    indices.push(rearCapIdx, jNext, j);
    const base = nz * nr;
    indices.push(frontCapIdx, base + j, base + jNext);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a flush curved 3D glass panel (front windshield or rear backlight) matching the exact lofted body curvature.
 */
function buildCurvedGlassPatch(
  d: SedanDimensions,
  zStart: number,
  zEnd: number,
  widthRatioStart: number,
  widthRatioEnd: number,
  normalOffset: number
): THREE.BufferGeometry {
  const segZ = 14;
  const segX = 18;
  const positions = new Float32Array((segZ + 1) * (segX + 1) * 3);
  const tmp = new THREE.Vector3();

  for (let iz = 0; iz <= segZ; iz++) {
    const tz = iz / segZ;
    const z = THREE.MathUtils.lerp(zStart, zEnd, tz);
    const wRatio = THREE.MathUtils.lerp(widthRatioStart, widthRatioEnd, tz);

    for (let ix = 0; ix <= segX; ix++) {
      const tx = (ix / segX) * 2 - 1; // -1 (left) .. +1 (right)
      // Map tx across the crowned top roof/windshield zone (p in 0.80 .. 1.00)
      const p = 1 - Math.abs(tx) * 0.195 * wRatio;
      const u = tx >= 0 ? p * 0.5 : 1 - p * 0.5;
      evalSedanRingPoint(u, z, d, tmp);
      tmp.y += normalOffset;
      tmp.z += zStart < zEnd ? normalOffset * 0.6 : -normalOffset * 0.6;

      const idx = (iz * (segX + 1) + ix) * 3;
      positions[idx] = tmp.x;
      positions[idx + 1] = tmp.y;
      positions[idx + 2] = tmp.z;
    }
  }

  const indices: number[] = [];
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * (segX + 1) + ix;
      const b = a + 1;
      const c = (iz + 1) * (segX + 1) + ix + 1;
      const e = (iz + 1) * (segX + 1) + ix;
      if (zStart < zEnd) {
        indices.push(a, e, b, b, e, c);
      } else {
        indices.push(a, b, e, b, c, e);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a flush curved 3D side window (DLO) panel following the exact tumblehome curve of the doors.
 */
function buildCurvedSideWindowPatch(
  d: SedanDimensions,
  side: -1 | 1,
  outset: number
): {
  glassGeo: THREE.BufferGeometry;
  lowerBeltPoints: THREE.Vector3[];
  upperArchPoints: THREE.Vector3[];
} {
  const zFront = d.cowlZ - 0.14;
  const zRear = d.deckFrontZ + (d.isAzera ? 0.14 : 0.22);
  const segZ = 22;
  const segV = 8;
  const positions = new Float32Array((segZ + 1) * (segV + 1) * 3);
  const lowerBeltPoints: THREE.Vector3[] = [];
  const upperArchPoints: THREE.Vector3[] = [];
  const tmp = new THREE.Vector3();

  for (let iz = 0; iz <= segZ; iz++) {
    const s = iz / segZ; // 0 = front A-pillar corner, 1 = rear C-pillar opera corner
    const z = THREE.MathUtils.lerp(zFront, zRear, s);

    // Taper window height cleanly into pointed front mirror corner & upswept rear C-pillar quarter glass
    const frontPinch = smoothStep(0.0, 0.26, s);
    const rearPinch = 1 - smoothStep(d.isAzera ? 0.72 : 0.76, 1.0, s);
    const rearUpsweep = s > 0.72 ? Math.pow((s - 0.72) / 0.28, 1.5) * (d.isAzera ? 0.08 : 0.11) : 0;

    const pLow = Math.min(0.74, 0.565 + rearUpsweep);
    const span = Math.max(0.025, 0.215 * frontPinch * rearPinch);
    const pHigh = Math.min(0.79, pLow + span);

    for (let iv = 0; iv <= segV; iv++) {
      const tv = iv / segV;
      const p = THREE.MathUtils.lerp(pLow, pHigh, tv);
      const u = side > 0 ? p * 0.5 : 1 - p * 0.5;
      evalSedanRingPoint(u, z, d, tmp);
      tmp.x += side * outset;

      if (iv === 0) lowerBeltPoints.push(tmp.clone());
      if (iv === segV) upperArchPoints.push(tmp.clone());

      const idx = (iz * (segV + 1) + iv) * 3;
      positions[idx] = tmp.x;
      positions[idx + 1] = tmp.y;
      positions[idx + 2] = tmp.z;
    }
  }

  const indices: number[] = [];
  for (let iz = 0; iz < segZ; iz++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iz * (segV + 1) + iv;
      const b = a + 1;
      const c = (iz + 1) * (segV + 1) + iv + 1;
      const e = (iz + 1) * (segV + 1) + iv;
      if (side > 0) {
        indices.push(a, e, b, b, e, c);
      } else {
        indices.push(a, b, e, b, c, e);
      }
    }
  }

  const glassGeo = new THREE.BufferGeometry();
  glassGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  glassGeo.setIndex(indices);
  glassGeo.computeVertexNormals();

  return { glassGeo, lowerBeltPoints, upperArchPoints };
}

/**
 * Showroom-Grade Unmarked Black Executive Escort Sedan (Toyota Corolla Altis Preto / Hyundai Azera Executive Preto)
 * Sculpted 3D compound-curved bodywork, arched fender flares, 18"/19" diamond-cut multi-spoke wheels,
 * 3D projector Bi-LED optics, and 100% civilian unmarked appearance (ZERO stickers, ZERO roof lightbars/giroscópios).
 */
function createUnmarkedExecutiveSedan(
  model: 'corolla' | 'azera',
  contactShadowTex: THREE.CanvasTexture,
  grilleTex: THREE.CanvasTexture,
  azeraGrilleTex: THREE.CanvasTexture,
  treadTex: THREE.CanvasTexture,
  softGlowTex: THREE.CanvasTexture,
  headlightPoolTex: THREE.CanvasTexture,
  plateTex: THREE.CanvasTexture,
  isSoftwareGl: boolean
): EscortSedanRig {
  const group = new THREE.Group();
  const isAzera = model === 'azera';

  const dims: SedanDimensions = {
    isAzera,
    halfLen: isAzera ? 2.49 : 2.33,
    halfWidth: isAzera ? 0.945 : 0.895,
    cabinHalfWidth: isAzera ? 0.74 : 0.705,
    wheelRadius: isAzera ? 0.355 : 0.34,
    frontAxleZ: isAzera ? 1.48 : 1.37,
    rearAxleZ: isAzera ? -1.43 : -1.33,
    trackHalfX: isAzera ? 0.84 : 0.8,
    cowlZ: isAzera ? 0.88 : 0.8,
    roofFrontZ: isAzera ? 0.2 : 0.16,
    roofRearZ: isAzera ? -0.94 : -0.82,
    deckFrontZ: isAzera ? -1.86 : -1.68,
    roofHeight: isAzera ? 1.455 : 1.435,
  };

  // Deep Obsidian-Black Metallic Clearcoat tuned for silky curved horizon highlights
  const blackBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x080b11,
    metalness: 0.72,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.045,
    reflectivity: 1.0,
    envMapIntensity: 1.75,
  });
  const pianoBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x04060a,
    metalness: 0.4,
    roughness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.5,
  });
  const satinTrimMat = new THREE.MeshStandardMaterial({
    color: 0x131720,
    roughness: 0.46,
    metalness: 0.55,
  });
  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x040508,
    roughness: 0.9,
    metalness: 0.12,
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: isAzera ? 0xcad4e4 : 0xdbe3f0,
    roughness: 0.12,
    metalness: 0.96,
    clearcoat: 0.85,
    envMapIntensity: 1.8,
  });
  const darkChromeMat = new THREE.MeshPhysicalMaterial({
    color: isAzera ? 0x7e8a9e : 0x939fb2,
    roughness: 0.18,
    metalness: 0.94,
    clearcoat: 0.7,
    envMapIntensity: 1.6,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    map: isAzera ? azeraGrilleTex : grilleTex,
    color: isAzera ? 0xc6d0e0 : 0x6b7485,
    roughness: 0.28,
    metalness: 0.86,
  });
  // Flush ballistic G5 dark-sapphire privacy tinted glass ("insulfilm" executivo blindado)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x070d16,
    emissive: 0x050b14,
    emissiveIntensity: 0.22,
    roughness: 0.03,
    metalness: 0.32,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    envMapIntensity: 1.95,
    transparent: true,
    opacity: isSoftwareGl ? 0.94 : 0.97,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    bumpMap: treadTex,
    bumpScale: 0.022,
    roughness: 0.82,
    metalness: 0.06,
  });
  const machinedAlloyMat = new THREE.MeshPhysicalMaterial({
    color: isAzera ? 0xd0d8e6 : 0xc6cfde,
    roughness: 0.15,
    metalness: 0.95,
    clearcoat: 0.8,
    envMapIntensity: 1.6,
  });
  const darkPocketMat = new THREE.MeshStandardMaterial({
    color: 0x161a22,
    roughness: 0.34,
    metalness: 0.82,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x7a8496,
    roughness: 0.28,
    metalness: 0.9,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0x2c3340,
    roughness: 0.34,
    metalness: 0.8,
  });
  const projectorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff0cc,
    emissiveIntensity: 3.6,
    roughness: 0.05,
  });
  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe6f0ff,
    emissiveIntensity: 3.4,
    roughness: 0.06,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xc80412,
    emissive: 0xd60618,
    emissiveIntensity: 2.35,
    roughness: 0.1,
  });
  const tailInnerMat = new THREE.MeshStandardMaterial({
    color: 0x3b0408,
    emissive: 0x6e0610,
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });

  // Grounding contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(isAzera ? 2.9 : 2.75, isAzera ? 5.95 : 5.6),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.024;
  group.add(shadowPlane);

  // 1. Sculpted 3D Compound-Curved Sedan Body Shell
  const bodyGeo = buildSculptedSedanBodyGeometry(dims);
  const bodyMesh = new THREE.Mesh(bodyGeo, blackBodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Inner dark wheelhouse liners nestled behind the arched fender openings
  const wheelCoords: Array<[number, number]> = [
    [-dims.trackHalfX, dims.frontAxleZ],
    [dims.trackHalfX, dims.frontAxleZ],
    [-dims.trackHalfX, dims.rearAxleZ],
    [dims.trackHalfX, dims.rearAxleZ],
  ];
  for (const [wx, wz] of wheelCoords) {
    const liner = new THREE.Mesh(
      new THREE.CylinderGeometry(dims.wheelRadius + 0.042, dims.wheelRadius + 0.042, 0.34, 24),
      darkRecessMat
    );
    liner.rotation.z = Math.PI / 2;
    liner.position.set(wx * 0.86, dims.wheelRadius + 0.008, wz);
    group.add(liner);
  }

  // 2. Flush Curved 3D Ballistic Front Windshield + Dual Wipers + Curved Rear Backlight
  const windshieldGeo = buildCurvedGlassPatch(
    dims,
    dims.roofFrontZ + 0.04,
    dims.cowlZ - 0.02,
    0.88,
    0.9,
    0.009
  );
  const windshieldMesh = new THREE.Mesh(windshieldGeo, glassMat);
  group.add(windshieldMesh);

  // Sleek aero windshield wipers tucked at the cowl
  for (const wxOff of [-0.26, 0.16]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.014, 0.02), satinTrimMat);
    wiper.position.set(wxOff, dims.isAzera ? 0.96 : 0.94, dims.cowlZ - 0.03);
    wiper.rotation.y = -0.14;
    group.add(wiper);
  }

  const rearGlassGeo = buildCurvedGlassPatch(
    dims,
    dims.roofRearZ - 0.04,
    dims.deckFrontZ + 0.06,
    0.86,
    0.84,
    0.009
  );
  const rearGlassMesh = new THREE.Mesh(rearGlassGeo, glassMat);
  group.add(rearGlassMesh);

  // 3. Flush Curved Side Windows (DLO), Curved Chrome Trim, Piano-Black B-Pillars, Sculpted Mirrors & Handles
  for (const side of [-1, 1] as const) {
    const { glassGeo, lowerBeltPoints, upperArchPoints } = buildCurvedSideWindowPatch(
      dims,
      side,
      0.007
    );
    group.add(new THREE.Mesh(glassGeo, glassMat));

    // Continuous 3D curved chrome lower window beltline molding
    const beltCurve = new THREE.CatmullRomCurve3(lowerBeltPoints);
    const beltTrim = new THREE.Mesh(
      new THREE.TubeGeometry(beltCurve, 24, 0.009, 6, false),
      chromeMat
    );
    group.add(beltTrim);

    // Azera full executive chrome upper window arch vs Corolla sleek piano-black/dark-chrome arch
    const archCurve = new THREE.CatmullRomCurve3(upperArchPoints);
    const archTrim = new THREE.Mesh(
      new THREE.TubeGeometry(archCurve, 24, 0.0075, 6, false),
      isAzera ? chromeMat : darkChromeMat
    );
    group.add(archTrim);

    // Flush piano-black B-pillar + rear quarter-window divider following tumblehome angle
    const bPillarSample = new THREE.Vector3();
    evalSedanRingPoint(side > 0 ? 0.34 : 0.66, -0.18, dims, bPillarSample);
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.38, 0.11), pianoBlackMat);
    bPillar.position.set(bPillarSample.x + side * 0.006, bPillarSample.y + 0.03, -0.18);
    bPillar.rotation.z = side * 0.42;
    group.add(bPillar);

    const cDivZ = isAzera ? -1.16 : -1.04;
    evalSedanRingPoint(side > 0 ? 0.34 : 0.66, cDivZ, dims, bPillarSample);
    const quarterDivider = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.29, 0.05), pianoBlackMat);
    quarterDivider.position.set(bPillarSample.x + side * 0.006, bPillarSample.y + 0.02, cDivZ);
    quarterDivider.rotation.z = side * 0.42;
    quarterDivider.rotation.x = 0.25;
    group.add(quarterDivider);

    // Sculpted lower rocker aero skirt trim between front and rear wheel arches
    const skirtLen = dims.frontAxleZ - dims.rearAxleZ - dims.wheelRadius * 2.25;
    const rockerSkirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.048, skirtLen),
      satinTrimMat
    );
    rockerSkirt.position.set(
      side * (dims.halfWidth * 0.94),
      0.245,
      (dims.frontAxleZ + dims.rearAxleZ) * 0.5
    );
    group.add(rockerSkirt);

    // Sculpted Door-Mounted Aerodynamic Wing Mirrors (pedestal + curved teardrop shell + mirror face)
    const mirrorZ = dims.cowlZ - 0.18;
    const mirrorAnchor = new THREE.Vector3();
    evalSedanRingPoint(side > 0 ? 0.275 : 0.725, mirrorZ, dims, mirrorAnchor);

    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(mirrorAnchor.x, mirrorAnchor.y + 0.03, mirrorZ);

    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.032, 0.055), pianoBlackMat);
    stem.position.set(side * 0.035, -0.015, 0.01);
    stem.rotation.z = side * 0.22;
    mirrorGroup.add(stem);

    const capGeo = new THREE.SphereGeometry(0.088, 18, 14);
    capGeo.scale(1.05, 0.68, 1.25);
    const cap = new THREE.Mesh(capGeo, blackBodyMat);
    cap.position.set(side * 0.105, 0.02, -0.01);
    cap.rotation.y = side * -0.18;
    mirrorGroup.add(cap);

    const mirrorGlass = new THREE.Mesh(new THREE.CircleGeometry(0.058, 16), chromeMat);
    mirrorGlass.scale.set(1.2, 0.78, 1);
    mirrorGlass.rotation.y = Math.PI + side * -0.14;
    mirrorGlass.position.set(side * 0.108, 0.02, -0.118);
    mirrorGroup.add(mirrorGlass);

    group.add(mirrorGroup);

    // Ergonomic sculpted body-color pull door handles with recessed dark cup (zero stickers/badges!)
    for (const hz of [0.16, -0.72]) {
      const hPos = new THREE.Vector3();
      evalSedanRingPoint(side > 0 ? 0.245 : 0.755, hz, dims, hPos);

      const cup = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.042, 0.14), darkRecessMat);
      cup.position.set(hPos.x + side * 0.002, hPos.y, hz);
      group.add(cup);

      const barGeo = new THREE.CapsuleGeometry(0.015, 0.14, 6, 10);
      barGeo.rotateX(Math.PI / 2);
      const handleBar = new THREE.Mesh(barGeo, blackBodyMat);
      handleBar.scale.set(0.72, 0.85, 1);
      handleBar.position.set(hPos.x + side * 0.016, hPos.y, hz);
      group.add(handleBar);

      if (isAzera) {
        const chromeAccent = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.01, 0.14), chromeMat);
        chromeAccent.position.set(hPos.x + side * 0.027, hPos.y, hz);
        group.add(chromeAccent);
      }
    }
  }

  // Sleek sculpted airfoil OEM shark-fin roof antenna (100% civilian factory look — zero lightbars!)
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.quadraticCurveTo(0.08, 0.085, 0.15, 0.092);
  finShape.lineTo(0.18, 0);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  finGeo.translate(-0.09, 0, -0.014);
  finGeo.rotateY(Math.PI / 2);
  const sharkFin = new THREE.Mesh(finGeo, blackBodyMat);
  sharkFin.position.set(0, dims.roofHeight - 0.008, dims.roofRearZ + 0.12);
  group.add(sharkFin);

  // 4. Curved 3D Front Fascia, Parametric / Honeycomb Grille & Multi-Projector Bi-LED Headlights
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    emissive: 0xffffff,
    emissiveMap: plateTex,
    emissiveIntensity: 0.22,
    roughness: 0.26,
    metalness: 0.12,
  });
  const noseZ = dims.halfLen;

  if (isAzera) {
    // Hyundai Azera: Curved cascading Parametric Jewel grille + chrome surround + 3D oval-H emblem + jewel DRL chevrons
    const grilleCurvePts = [
      new THREE.Vector3(-0.62, 0.53, noseZ - 0.065),
      new THREE.Vector3(-0.32, 0.53, noseZ - 0.012),
      new THREE.Vector3(0, 0.53, noseZ + 0.008),
      new THREE.Vector3(0.32, 0.53, noseZ - 0.012),
      new THREE.Vector3(0.62, 0.53, noseZ - 0.065),
    ];
    const grilleBacking = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.65, 0.29, 28, 1, true, -0.37, 0.74),
      grilleMat
    );
    grilleBacking.position.set(0, 0.525, noseZ - 1.735);
    group.add(grilleBacking);

    const upperChromeCurve = new THREE.CatmullRomCurve3(
      grilleCurvePts.map((p) => new THREE.Vector3(p.x, 0.675, p.z + 0.005))
    );
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(upperChromeCurve, 20, 0.013, 8, false), darkChromeMat)
    );

    const lowerSplitterCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.82, 0.265, noseZ - 0.13),
      new THREE.Vector3(-0.42, 0.255, noseZ - 0.02),
      new THREE.Vector3(0, 0.255, noseZ + 0.012),
      new THREE.Vector3(0.42, 0.255, noseZ - 0.02),
      new THREE.Vector3(0.82, 0.265, noseZ - 0.13),
    ]);
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(lowerSplitterCurve, 24, 0.018, 8, false), darkChromeMat)
    );

    // 3D Chrome Oval Emblem
    const emblemRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 8, 22), chromeMat);
    emblemRing.scale.set(1.48, 0.82, 1);
    emblemRing.position.set(0, 0.605, noseZ + 0.02);
    const emblemH = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.022, 0.012), chromeMat);
    emblemH.position.set(0, 0.605, noseZ + 0.02);
    group.add(emblemRing, emblemH);

    // Azera integrated Parametric Jewel hidden-until-lit LED DRL chevrons flanking upper grille
    for (const side of [-1, 1]) {
      for (let dIdx = 0; dIdx < 3; dIdx++) {
        const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.023, 0), drlMat);
        jewel.scale.set(1.35, 0.72, 0.55);
        jewel.position.set(
          side * (0.48 + dIdx * 0.062),
          0.61 - dIdx * 0.022,
          noseZ - 0.032 - dIdx * 0.018
        );
        group.add(jewel);
      }
    }
  } else {
    // Toyota Corolla Altis: Wide curved lower trapezoidal honeycomb intake + C-blade outer bezels + slim upper chrome wing
    const lowerIntake = new THREE.Mesh(
      new THREE.CylinderGeometry(1.72, 1.82, 0.25, 28, 1, true, -0.38, 0.76),
      grilleMat
    );
    lowerIntake.position.set(0, 0.41, noseZ - 1.755);
    group.add(lowerIntake);

    // Upper Keen-Look chrome wing curving from central Toyota emblem into headlamps
    const wingCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.56, 0.665, noseZ - 0.055),
      new THREE.Vector3(-0.22, 0.648, noseZ - 0.004),
      new THREE.Vector3(0, 0.642, noseZ + 0.014),
      new THREE.Vector3(0.22, 0.648, noseZ - 0.004),
      new THREE.Vector3(0.56, 0.665, noseZ - 0.055),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(wingCurve, 22, 0.014, 8, false), chromeMat));

    // Sculpted C-shaped outer bumper aero bezels flush inside front bumper corners
    for (const side of [-1, 1]) {
      const cBezelCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.58, 0.53, noseZ - 0.078),
        new THREE.Vector3(side * 0.68, 0.47, noseZ - 0.125),
        new THREE.Vector3(side * 0.69, 0.34, noseZ - 0.13),
        new THREE.Vector3(side * 0.59, 0.28, noseZ - 0.085),
      ]);
      group.add(
        new THREE.Mesh(new THREE.TubeGeometry(cBezelCurve, 14, 0.012, 6, false), darkChromeMat)
      );
    }

    // 3D Chrome Toyota Triple-Ellipse Emblem
    const emblemOuter = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 22), chromeMat);
    emblemOuter.scale.set(1.42, 0.92, 1);
    emblemOuter.position.set(0, 0.648, noseZ + 0.024);
    const emblemInner = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 6, 16), chromeMat);
    emblemInner.scale.set(0.75, 1.25, 1);
    emblemInner.position.set(0, 0.648, noseZ + 0.026);
    group.add(emblemOuter, emblemInner);
  }

  const frontPlate = createMercosulPlateAssembly(plateMat, pianoBlackMat, 0.43, 0.142);
  frontPlate.position.set(0, 0.385, noseZ + 0.044);
  group.add(frontPlate);

  // Wrap-Around Multi-Projector Bi-LED Headlights + Curved LED DRL Light-Tubes
  const hlGlowMat = new THREE.SpriteMaterial({
    map: softGlowTex,
    color: 0xffeed0,
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  for (const side of [-1, 1]) {
    const baseX = side * (isAzera ? 0.56 : 0.53);
    const baseZ = noseZ - (isAzera ? 0.092 : 0.082);

    // Smoked wrap-around inner projector bezel sweeping backward along the fender contour
    const housingGeo = new THREE.CapsuleGeometry(0.044, 0.22, 8, 14);
    housingGeo.rotateZ(Math.PI / 2);
    const housing = new THREE.Mesh(housingGeo, pianoBlackMat);
    housing.scale.set(1, 0.82, 0.78);
    housing.position.set(baseX, 0.648, baseZ - 0.012);
    housing.rotation.y = side * 0.4;
    housing.rotation.z = side * 0.05;
    group.add(housing);

    // Twin optical Bi-LED projector lenses + chrome shroud rings
    for (const pIdx of [0, 1]) {
      const px = baseX + side * (pIdx === 0 ? -0.052 : 0.052);
      const pz = baseZ + (pIdx === 0 ? 0.016 : -0.028);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.027, 14, 12), projectorMat);
      lens.scale.set(1.08, 0.78, 0.6);
      lens.position.set(px, 0.648 + pIdx * 0.006, pz + 0.01);
      lens.rotation.y = side * 0.4;
      group.add(lens);

      const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.004, 6, 16), chromeMat);
      shroud.scale.set(1.08, 0.78, 1);
      shroud.position.set(px, 0.648 + pIdx * 0.006, pz + 0.015);
      shroud.rotation.y = side * 0.4;
      group.add(shroud);
    }

    // Signature curved 3D LED DRL blade hugging the fender & hood line cleanly
    const drlCurve = isAzera
      ? new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.43, 0.676, noseZ - 0.028),
          new THREE.Vector3(side * 0.56, 0.686, noseZ - 0.078),
          new THREE.Vector3(side * 0.67, 0.702, noseZ - 0.148),
        ])
      : new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.41, 0.656, noseZ - 0.024),
          new THREE.Vector3(side * 0.55, 0.634, noseZ - 0.072),
          new THREE.Vector3(side * 0.66, 0.684, noseZ - 0.142),
        ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(drlCurve, 16, 0.0085, 6, false), drlMat));

    const hlFlare = new THREE.Sprite(hlGlowMat);
    hlFlare.position.set(baseX, 0.648, baseZ + 0.075);
    hlFlare.scale.set(0.68, 0.58, 1);
    group.add(hlFlare);
  }

  const sedanLightPool = createHeadlightPoolMesh(3.5, 9.8, headlightPoolTex, 0.52);
  sedanLightPool.position.set(0, 0.032, noseZ + 4.9);
  group.add(sedanLightPool);

  // 5. Curved 3D Rear Fascia, Horizon / L-Blade LED Taillights, Satin Diffuser & Chrome Exhausts
  const tailZ = -dims.halfLen;

  // Curved satin rear lower diffuser + vertical aero fins
  const diffuserCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-dims.halfWidth * 0.82, 0.31, tailZ + 0.12),
    new THREE.Vector3(-dims.halfWidth * 0.42, 0.3, tailZ + 0.015),
    new THREE.Vector3(0, 0.3, tailZ - 0.005),
    new THREE.Vector3(dims.halfWidth * 0.42, 0.3, tailZ + 0.015),
    new THREE.Vector3(dims.halfWidth * 0.82, 0.31, tailZ + 0.12),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(diffuserCurve, 22, 0.048, 8, false), satinTrimMat));

  for (const fx of [-0.26, 0, 0.26]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.085, 0.07), satinTrimMat);
    fin.position.set(fx, 0.285, tailZ + 0.005);
    group.add(fin);
  }

  // Rear Nova Placa Mercosul mounted in 3D bracket + subtle LED plate illumination
  const rearPlate = createMercosulPlateAssembly(plateMat, pianoBlackMat, 0.43, 0.142);
  rearPlate.position.set(0, 0.72, tailZ - 0.03);
  rearPlate.rotation.y = Math.PI;
  group.add(rearPlate);

  if (isAzera) {
    // Signature Hyundai Azera continuous curved 3D full-width glowing LED horizon taillight bar
    const horizonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-dims.halfWidth * 0.79, 0.92, tailZ + 0.175),
      new THREE.Vector3(-dims.halfWidth * 0.5, 0.912, tailZ + 0.032),
      new THREE.Vector3(0, 0.918, tailZ - 0.008),
      new THREE.Vector3(dims.halfWidth * 0.5, 0.912, tailZ + 0.032),
      new THREE.Vector3(dims.halfWidth * 0.79, 0.92, tailZ + 0.175),
    ]);
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(horizonCurve, 30, 0.022, 10, false), tailInnerMat)
    );
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(horizonCurve, 30, 0.014, 10, false), taillightMat)
    );

    // Outer 3D jewel taillight wings + twin beveled chrome oval exhaust tips
    for (const side of [-1, 1]) {
      const wingCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.48, 0.892, tailZ + 0.022),
        new THREE.Vector3(side * 0.66, 0.898, tailZ + 0.088),
        new THREE.Vector3(side * 0.78, 0.928, tailZ + 0.195),
      ]);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(wingCurve, 12, 0.024, 8, false), taillightMat));

      const exhaustOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.052, 0.11, 18, 1, true),
        chromeMat
      );
      exhaustOuter.rotation.x = Math.PI / 2;
      exhaustOuter.scale.set(1.55, 0.76, 1);
      exhaustOuter.position.set(side * 0.58, 0.295, tailZ + 0.045);

      const exhaustInner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.1, 16),
        darkRecessMat
      );
      exhaustInner.rotation.x = Math.PI / 2;
      exhaustInner.scale.set(1.5, 0.72, 1);
      exhaustInner.position.set(side * 0.58, 0.295, tailZ + 0.052);
      group.add(exhaustOuter, exhaustInner);
    }

    const rearEmblem = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0065, 8, 20), chromeMat);
    rearEmblem.scale.set(1.45, 0.82, 1);
    rearEmblem.position.set(0, 0.985, tailZ - 0.006);
    group.add(rearEmblem);
  } else {
    // Signature Toyota Corolla wrap-around 3D L-blade LED taillights + curved chrome trunk garnish bar
    const garnishCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.58, 0.905, tailZ + 0.062),
      new THREE.Vector3(-0.3, 0.9, tailZ + 0.01),
      new THREE.Vector3(0, 0.9, tailZ - 0.008),
      new THREE.Vector3(0.3, 0.9, tailZ + 0.01),
      new THREE.Vector3(0.58, 0.905, tailZ + 0.062),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(garnishCurve, 22, 0.01, 8, false), chromeMat));

    for (const side of [-1, 1]) {
      const lBladeUpper = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.34, 0.896, tailZ + 0.012),
        new THREE.Vector3(side * 0.56, 0.902, tailZ + 0.064),
        new THREE.Vector3(side * 0.73, 0.924, tailZ + 0.18),
      ]);
      const lBladeLower = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.42, 0.862, tailZ + 0.022),
        new THREE.Vector3(side * 0.59, 0.87, tailZ + 0.075),
        new THREE.Vector3(side * 0.73, 0.91, tailZ + 0.18),
      ]);
      group.add(
        new THREE.Mesh(new THREE.TubeGeometry(lBladeUpper, 14, 0.022, 8, false), tailInnerMat)
      );
      group.add(
        new THREE.Mesh(new THREE.TubeGeometry(lBladeUpper, 14, 0.014, 8, false), taillightMat)
      );
      group.add(
        new THREE.Mesh(new THREE.TubeGeometry(lBladeLower, 14, 0.012, 8, false), taillightMat)
      );

      // Lower bumper slim red reflex strips
      const reflex = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.018, 0.015), taillightMat);
      reflex.position.set(side * 0.58, 0.345, tailZ + 0.068);
      reflex.rotation.y = side * 0.22;
      group.add(reflex);
    }

    const rearEmblem = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.0065, 8, 20), chromeMat);
    rearEmblem.scale.set(1.4, 0.9, 1);
    rearEmblem.position.set(0, 0.968, tailZ - 0.006);
    group.add(rearEmblem);
  }

  // 6. 18" / 19" Diamond-Cut Multi-Spoke Alloy Wheels & Sculpted Radial Tires
  const wheels: THREE.Group[] = [];
  for (const [wx, wz] of wheelCoords) {
    const wheel = createShowroomSedanWheel(
      model,
      wx > 0 ? 1 : -1,
      dims.wheelRadius,
      isAzera ? 0.245 : 0.235,
      tireMat,
      machinedAlloyMat,
      darkPocketMat,
      brakeMat,
      caliperMat
    );
    wheel.position.set(wx, dims.wheelRadius, wz);
    group.add(wheel);
    wheels.push(wheel);
  }

  return { group, wheels };
}

/**
 * Photorealistic Articulated Heavy Freight Semi-Truck (Actros / Volvo FH silhouette)
 */
function createFreightTruck(
  trailerTextures: {
    map: THREE.CanvasTexture;
    rearMap: THREE.CanvasTexture;
    sunVisorMap: THREE.CanvasTexture;
    bump: THREE.CanvasTexture;
  },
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
    color: 0x364050,
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.55,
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
    bumpScale: 0.016,
    roughness: 0.32,
    metalness: 0.3,
  });
  const trailerRearMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: trailerTextures.rearMap,
    roughness: 0.34,
    metalness: 0.28,
  });
  const sunVisorBrandMat = new THREE.MeshStandardMaterial({
    map: trailerTextures.sunVisorMap,
    emissive: 0xffffff,
    emissiveMap: trailerTextures.sunVisorMap,
    emissiveIntensity: 0.25,
    roughness: 0.3,
    metalness: 0.4,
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
    depth: 2.26,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.14,
    bevelSegments: 6,
  });
  cabGeo.translate(0, 0, -1.13);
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

  const sunVisor = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.22, 0.28), darkMetalMat);
  sunVisor.position.set(0, 3.05, 4.98);
  sunVisor.rotation.x = 0.14;
  group.add(sunVisor);

  const visorSign = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 0.2), sunVisorBrandMat);
  visorSign.position.set(0, 3.05, 5.13);
  visorSign.rotation.x = 0.14;
  group.add(visorSign);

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

  const truckPlateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    emissive: 0xffffff,
    emissiveMap: plateTex,
    emissiveIntensity: 0.22,
    roughness: 0.28,
    metalness: 0.15,
  });
  const truckFrontPlate = createMercosulPlateAssembly(truckPlateMat, darkMetalMat, 0.48, 0.16);
  truckFrontPlate.position.set(0, 0.72, 5.245);
  group.add(truckFrontPlate);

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
    trailerRearMat,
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

  const truckRearPlate = createMercosulPlateAssembly(truckPlateMat, darkMetalMat, 0.48, 0.16);
  truckRearPlate.position.set(0, 0.62, -7.4);
  truckRearPlate.rotation.y = Math.PI;
  group.add(truckRearPlate);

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
  scene.fog = new THREE.FogExp2(0x0c111b, 0.004);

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
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFShadowMap;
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
  controls.minDistance = 3.8;
  controls.maxDistance = 30;
  controls.touches = {
    ONE: THREE.TOUCH.ROTATE,
    TWO: THREE.TOUCH.DOLLY_ROTATE,
  };
  controls.target.set(0.3, 1.5, 0.2);
  controls.update();

  // Custom Automotive Twilight-Horizon & Softbox Studio Reflection Map for liquid-glass black clearcoat
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const autoEnvSource = createAutomotiveEnvTexture();
  const envTex = pmremGenerator.fromEquirectangular(autoEnvSource).texture;
  autoEnvSource.dispose();
  scene.environment = envTex;
  scene.environmentIntensity = 1.12;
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
    keyLight.shadow.radius = 2.4;
  }
  scene.add(keyLight);

  // Cool twilight rim light separating dark armored silhouettes from night sky
  const rimLight = new THREE.DirectionalLight(0x9ac4f8, 1.85);
  rimLight.position.set(-22, 15, -18);
  scene.add(rimLight);

  // Soft low-angle asphalt reflection fill so sculpted lower door creases & alloy wheels gleam
  const fillLight = new THREE.DirectionalLight(0xffdfa8, 0.85);
  fillLight.position.set(16, 4.5, -12);
  scene.add(fillLight);

  // Procedural PBR Textures
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const asphalt = createAsphaltTextures(maxAnisotropy);
  const trailerTextures = createTrailerTextures(maxAnisotropy);
  const grilleTex = createGrilleTexture(maxAnisotropy);
  const azeraGrilleTex = createParametricJewelGrilleTexture(maxAnisotropy);
  const treadTex = createTireTreadTexture(maxAnisotropy);
  const terminalSign = createTerminalSignTexture(maxAnisotropy);
  const highwaySignTex = createHighwayGantrySignTexture(maxAnisotropy);
  const contactShadowTex = createContactShadowTexture();
  const softGlowTex = createSoftGlowTexture();
  const headlightPoolTex = createHeadlightPoolTexture();
  const corollaPlateTex = createLicensePlateTexture('CVR4A21', maxAnisotropy);
  const azeraPlateTex = createLicensePlateTexture('RJC9E18', maxAnisotropy);
  const truckPlateTex = createLicensePlateTexture('KPR8B25', maxAnisotropy);
  const mosaicSidewalkTex = createPortugueseMosaicTexture(maxAnisotropy);
  const rioFacadeTex = createRioBuildingFacadeTexture(maxAnisotropy);

  // Coastal Terrain + Shimmering Rio Beachfront Guanabara Bay / Atlantic Water Right Alongside the Calçadão
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.94, metalness: 0.05 });
  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(380, 380), groundMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.14;
  terrain.receiveShadow = true;
  scene.add(terrain);

  const bayWater = new THREE.Mesh(
    new THREE.PlaneGeometry(170, 340),
    new THREE.MeshPhysicalMaterial({
      color: 0x0d1b2e,
      roughness: 0.14,
      metalness: 0.68,
      clearcoat: 0.95,
      envMapIntensity: 1.4,
    })
  );
  bayWater.rotation.x = -Math.PI / 2;
  bayWater.position.set(98, -0.05, 0);
  scene.add(bayWater);

  // Iconic Rio Landmarks Fixed in the Horizon Skyline: Morro do Corcovado + Floodlit 3D Cristo Redentor & Pão de Açúcar
  const corcovadoCristo = createCorcovadoAndCristo(softGlowTex);
  corcovadoCristo.position.set(-30, -0.1, -74);
  corcovadoCristo.lookAt(4, 12, 6);
  corcovadoCristo.rotation.x = 0;
  corcovadoCristo.rotation.z = 0;
  scene.add(corcovadoCristo);

  const sugarloaf = createSugarloafSilhouette();
  sugarloaf.position.set(66, -0.2, -88);
  scene.add(sugarloaf);

  // High-Detail Rio Urban Coastal Avenue Asphalt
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

  // Iconic Rio de Janeiro "Calçadão de Pedras Portuguesas" Wave Mosaic Sidewalks + Granite Curbs + Beachfront Sea-Wall
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xc8c3b8, roughness: 0.78, metalness: 0.06 });
  const leftCurb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 280), curbMat);
  leftCurb.position.set(-8.16, 0.09, 0);
  const rightCurb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 280), curbMat);
  rightCurb.position.set(8.16, 0.09, 0);
  scene.add(leftCurb, rightCurb);

  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: mosaicSidewalkTex,
    roughness: 0.76,
    metalness: 0.05,
  });
  const beachCalcadão = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.16, 280), sidewalkMat);
  beachCalcadão.position.set(10.7, 0.08, 0);
  beachCalcadão.receiveShadow = true;
  const cityCalcadão = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 280), sidewalkMat);
  cityCalcadão.position.set(-10.5, 0.08, 0);
  cityCalcadão.receiveShadow = true;
  scene.add(beachCalcadão, cityCalcadão);

  const seaWallMat = new THREE.MeshStandardMaterial({ color: 0x8e8a82, roughness: 0.82, metalness: 0.08 });
  const seaWall = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.62, 280), seaWallMat);
  seaWall.position.set(13.15, 0.31, 0);
  scene.add(seaWall);

  const scrollingWorld = new THREE.Group();
  scene.add(scrollingWorld);

  // Sculpted Organic Rio Tijuca / Zona Sul Mountain Range Backdrop
  const leftMountains = createCoastalMountainRidge(-1);
  scrollingWorld.add(leftMountains);

  // Rio de Janeiro Imperial Palm Trees (Palmeiras Imperiais) + Illuminated Orla Buildings along the Avenue
  const palmCount = 16;
  const palmTrunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.12, 2.4, 0),
    new THREE.Vector3(0.22, 4.9, 0),
    new THREE.Vector3(0.18, 6.8, 0),
  ]);
  const palmTrunkGeo = new THREE.TubeGeometry(palmTrunkCurve, 12, 0.16, 7, false);
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c5346, roughness: 0.88, metalness: 0.04 });
  const beachPalmsTrunks = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmCount);
  const cityPalmsTrunks = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmCount);
  beachPalmsTrunks.frustumCulled = false;
  cityPalmsTrunks.frustumCulled = false;

  // Tropical arched multi-frond Rio Imperial Palm canopy crown
  const frondCrownGeo = createPalmCanopyGeometry();
  const frondCrownMat = new THREE.MeshStandardMaterial({
    color: 0x244d30,
    roughness: 0.74,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const beachPalmsCrowns = new THREE.InstancedMesh(frondCrownGeo, frondCrownMat, palmCount);
  const cityPalmsCrowns = new THREE.InstancedMesh(frondCrownGeo, frondCrownMat, palmCount);
  beachPalmsCrowns.frustumCulled = false;
  cityPalmsCrowns.frustumCulled = false;

  // Illuminated Rio Zona Sul / Botafogo Orla Apartment & Commercial Buildings (low/mid-rise so Cristo Redentor towers clear above!)
  const bldgCount = 12;
  const bldgGeo = new THREE.BoxGeometry(5.2, 7.8, 9.4);
  const bldgRoofMat = new THREE.MeshStandardMaterial({ color: 0x191d26, roughness: 0.85 });
  const bldgFacadeMat = new THREE.MeshStandardMaterial({
    map: rioFacadeTex,
    emissive: 0xffcf7c,
    emissiveMap: rioFacadeTex,
    emissiveIntensity: 0.48,
    roughness: 0.62,
  });
  const bldgMaterials = [
    bldgFacadeMat,
    bldgFacadeMat,
    bldgRoofMat,
    bldgRoofMat,
    bldgFacadeMat,
    bldgFacadeMat,
  ];
  const rioBuildings = new THREE.InstancedMesh(bldgGeo, bldgMaterials, bldgCount);
  rioBuildings.frustumCulled = false;
  scrollingWorld.add(
    beachPalmsTrunks,
    cityPalmsTrunks,
    beachPalmsCrowns,
    cityPalmsCrowns,
    rioBuildings
  );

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

  // Lead Unmarked Black Toyota Corolla Sedan (zero stickers, zero roof lightbar)
  const leadEscort = createUnmarkedExecutiveSedan(
    'corolla',
    contactShadowTex,
    grilleTex,
    azeraGrilleTex,
    treadTex,
    softGlowTex,
    headlightPoolTex,
    corollaPlateTex,
    isSoftwareGl
  );
  leadEscort.group.position.set(2.85, 0, 4.35);
  scene.add(leadEscort.group);

  // Rear Unmarked Black Hyundai Azera Sedan (zero stickers, zero roof lightbar)
  const rearEscort = createUnmarkedExecutiveSedan(
    'azera',
    contactShadowTex,
    grilleTex,
    azeraGrilleTex,
    treadTex,
    softGlowTex,
    headlightPoolTex,
    azeraPlateTex,
    isSoftwareGl
  );
  rearEscort.group.position.set(2.05, 0, -9.15);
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
  let snapCameraNextFrame = true;
  let viewportVisible = true;
  let loopRunning = false;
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
    mosaicSidewalkTex.offset.y = -(roadScrollOffset * 0.15) % 1;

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

      _dummyPos.set(13.15, 0.66 * scaleY, z);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      reflectorsInstanced.setMatrixAt(i, _dummyMatrix);

      // Scrolling Rio Imperial Palm Trees along beachfront & city calçadão
      const palmZ = ((((z + 9 + span * 0.5) % span) + span) % span) - span * 0.5;
      const palmHidden = terminal.group.visible && palmZ > terminalZ - 8 && palmZ < terminalZ + 34;
      const pScale = palmHidden ? 0.001 : 1;
      _dummyScale.set(pScale, pScale, pScale);

      _dummyPos.set(11.6, 0.14, palmZ);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      beachPalmsTrunks.setMatrixAt(i, _dummyMatrix);

      _dummyPos.set(11.78, 6.85 * pScale, palmZ);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      beachPalmsCrowns.setMatrixAt(i, _dummyMatrix);

      _dummyPos.set(-11.8, 0.14, palmZ);
      _dummyQuat.setFromAxisAngle(_upAxis, Math.PI);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      cityPalmsTrunks.setMatrixAt(i, _dummyMatrix);

      _dummyPos.set(-11.98, 6.85 * pScale, palmZ);
      _dummyQuat.identity();
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      cityPalmsCrowns.setMatrixAt(i, _dummyMatrix);
    }
    polesInstanced.instanceMatrix.needsUpdate = true;
    bulbsInstanced.instanceMatrix.needsUpdate = true;
    conesInstanced.instanceMatrix.needsUpdate = true;
    reflectorsInstanced.instanceMatrix.needsUpdate = true;
    beachPalmsTrunks.instanceMatrix.needsUpdate = true;
    beachPalmsCrowns.instanceMatrix.needsUpdate = true;
    cityPalmsTrunks.instanceMatrix.needsUpdate = true;
    cityPalmsCrowns.instanceMatrix.needsUpdate = true;

    // Scrolling Rio Orla Apartment & Commercial Buildings along city boulevard (-X)
    const bldgSpacing = 22;
    const bldgSpan = bldgCount * bldgSpacing;
    for (let b = 0; b < bldgCount; b++) {
      let bz = (b - 5) * bldgSpacing - roadScrollOffset;
      bz = ((((bz + bldgSpan * 0.5) % bldgSpan) + bldgSpan) % bldgSpan) - bldgSpan * 0.5;
      const bHidden = terminal.group.visible && bz > terminalZ - 12 && bz < terminalZ + 36;
      const hVar = bHidden ? 0.001 : 0.78 + (b % 3) * 0.14;
      _dummyPos.set(-17.8 - (b % 2) * 1.4, 3.9 * hVar, bz);
      _dummyScale.set(1, hVar, 1);
      _dummyQuat.identity();
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      rioBuildings.setMatrixAt(b, _dummyMatrix);
    }
    rioBuildings.instanceMatrix.needsUpdate = true;

    // Subtle realistic distant parallax on Corcovado + Cristo Redentor & mountain ridge
    corcovadoCristo.position.z = -72 - ((roadScrollOffset * 0.025) % 10);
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

    // Wheel spin & smooth sedan suspension micro-damping
    const wheelSpin = worldSpeed * dt * 1.65;
    for (const w of truck.wheels) w.rotation.x += wheelSpin * 0.88;
    for (const w of leadEscort.wheels) w.rotation.x += wheelSpin * 1.32;
    for (const w of rearEscort.wheels) w.rotation.x += wheelSpin * 1.26;

    const bounceAmp = speedFactor * 0.014;
    truck.group.position.y = Math.sin(elapsed * 8.2) * (speedFactor * 0.022);
    leadEscort.group.position.y = Math.sin(elapsed * 9.5 + 1.1) * bounceAmp;
    rearEscort.group.position.y = Math.sin(elapsed * 9.1 + 2.4) * bounceAmp;

    leadEscort.group.position.x = 2.85 + Math.sin(elapsed * 0.65) * 0.2 * speedFactor;
    rearEscort.group.position.x = 2.05 + Math.cos(elapsed * 0.52) * 0.18 * speedFactor;

    // RF anti-jammer radar sweep pulse expansion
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
        const cruiseX = isNarrow ? 10.2 : 10.6;
        const cruiseY = isNarrow ? 3.55 : 2.98;
        const cruiseZ = isNarrow ? 12.6 : 11.9;

        const arriveX = isNarrow ? 10.4 : 10.8;
        const arriveY = isNarrow ? 4.85 : 4.25;
        const arriveZ = isNarrow ? -14.2 : -12.6;

        _targetCamPos.set(
          THREE.MathUtils.lerp(cruiseX, arriveX, approachBlend),
          THREE.MathUtils.lerp(cruiseY, arriveY, approachBlend),
          THREE.MathUtils.lerp(cruiseZ, arriveZ, approachBlend)
        );
        _targetLookAt.set(
          THREE.MathUtils.lerp(0.45, 0.2, approachBlend),
          THREE.MathUtils.lerp(1.75, 2.55, approachBlend),
          THREE.MathUtils.lerp(0.45, 8.6, approachBlend)
        );
      } else if (cameraPreset === 'corolla' || cameraPreset === 'armored') {
        _targetCamPos.set(
          leadEscort.group.position.x + (isNarrow ? 4.75 : 4.45),
          1.5,
          leadEscort.group.position.z + (isNarrow ? 5.05 : 4.65)
        );
        _targetLookAt.set(
          leadEscort.group.position.x - 0.05,
          0.78,
          leadEscort.group.position.z + 0.12
        );
      } else if (cameraPreset === 'azera') {
        _targetCamPos.set(
          rearEscort.group.position.x + (isNarrow ? 4.75 : 4.45),
          1.52,
          rearEscort.group.position.z - (isNarrow ? 5.05 : 4.65)
        );
        _targetLookAt.set(
          rearEscort.group.position.x - 0.05,
          0.82,
          rearEscort.group.position.z + 0.05
        );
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

  function scheduleNextFrame() {
    if (disposed || !viewportVisible || document.hidden) {
      loopRunning = false;
      return;
    }
    loopRunning = true;
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  function tick() {
    if (disposed || !viewportVisible || document.hidden) {
      loopRunning = false;
      return;
    }
    const now = performance.now();
    const dt = Math.min(0.08, Math.max(0.001, (now - lastFrameMs) / 1000));
    lastFrameMs = now;

    if (!contextLost) {
      updateScene(dt);
      renderer.render(scene, camera);
    }

    scheduleNextFrame();
  }

  function syncLoopState() {
    const shouldRun = !disposed && viewportVisible && !document.hidden;
    if (shouldRun && !loopRunning) {
      lastFrameMs = performance.now();
      scheduleNextFrame();
    } else if (!shouldRun && loopRunning) {
      loopRunning = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    }
  }

  const onVisibilityChange = () => {
    syncLoopState();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  onTelemetry({ progress: loopState.progress, arrived: false, userOrbiting: false, loopCount: 0 });

  // Draw Frame 1 immediately on mount so the 3D scene is visible with zero delay
  if (!contextLost) {
    updateScene(0.016);
    renderer.render(scene, camera);
  }
  lastFrameMs = performance.now();
  scheduleNextFrame();

  return {
    setCameraPreset(preset: CameraPreset) {
      cameraPreset = preset;
      userOrbiting = false;
      snapCameraNextFrame = true;
      if (!contextLost && !loopRunning) {
        updateScene(0.001);
        renderer.render(scene, camera);
      }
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
    setViewportVisible(visible: boolean) {
      viewportVisible = visible;
      syncLoopState();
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
      loopRunning = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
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
      trailerTextures.rearMap.dispose();
      trailerTextures.sunVisorMap.dispose();
      trailerTextures.bump.dispose();
      mosaicSidewalkTex.dispose();
      rioFacadeTex.dispose();
      grilleTex.dispose();
      azeraGrilleTex.dispose();
      treadTex.dispose();
      terminalSign.dispose();
      highwaySignTex.dispose();
      contactShadowTex.dispose();
      softGlowTex.dispose();
      headlightPoolTex.dispose();
      corollaPlateTex.dispose();
      azeraPlateTex.dispose();
      truckPlateTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
