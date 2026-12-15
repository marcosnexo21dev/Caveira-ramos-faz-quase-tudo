import { useEffect, useRef, useState } from 'react';
import { Camera, Move3d, Pause, Play, Radar, RotateCcw, ShieldCheck } from 'lucide-react';
import { MEDIA_ASSETS } from '../data/siteData';
import {
  computeRemainingKm,
  getRouteStage,
  type CameraPreset,
} from '../utils/convoyLogic';
import type { EscortSceneController, EscortSceneTelemetry } from '../three/escortScene';
import { SafeImage } from './SafeImage';

const escortSceneModulePromise = import('../three/escortScene');

const CAMERA_OPTIONS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'convoy', label: 'Comboio' },
  { id: 'corolla', label: 'Corolla Preto' },
  { id: 'azera', label: 'Azera Preto' },
  { id: 'aerial', label: 'Aérea' },
];

const gallery = [
  {
    label: 'Escolta Velada',
    src: MEDIA_ASSETS.cargoEscort,
    alt: 'Escolta descaracterizada com Corolla e Azera pretos sem adesivos ou giroscópios em rodovia',
  },
  {
    label: 'Litoral RJ',
    src: MEDIA_ASSETS.heroEscortHighway,
    alt: 'Caminhão escoltado por sedãs Azera e Corolla pretos descaracterizados no litoral do Rio de Janeiro',
  },
  {
    label: 'Drones',
    src: MEDIA_ASSETS.droneSweep,
    alt: 'Busca e varredura aérea com drone ao lado de Corolla preto descaracterizado',
  },
];

export function Escort3DViewport() {
  const [photoIndex, setPhotoIndex] = useState(0);
  const photo = gallery[photoIndex];
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<EscortSceneController | null>(null);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('convoy');
  const [playing, setPlaying] = useState<boolean>(true);
  const [progress, setProgress] = useState<number>(0.08);
  const [arrived, setArrived] = useState<boolean>(false);
  const [userOrbiting, setUserOrbiting] = useState<boolean>(false);
  const [view, setView] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    let cancelled = false;
    let isNearViewport = true;

    async function start(target: HTMLDivElement) {
      const report = (state: EscortSceneTelemetry) => {
        if (cancelled) return;
        setProgress(state.progress);
        setArrived(state.arrived);
        setUserOrbiting(state.userOrbiting);
      };
      try {
        const renderer = await escortSceneModulePromise;
        if (cancelled) return;
        const ctrl = renderer.mountEscortScene(target, report);
        ctrl.setViewportVisible(isNearViewport);
        controllerRef.current = ctrl;
      } catch {
        if (cancelled) return;
        target.replaceChildren();
        setView('unavailable');
        return;
      }
      setView('ready');
    }

    void start(mount);

    const observer = new IntersectionObserver(
      ([entry]) => {
        isNearViewport = entry.isIntersecting;
        controllerRef.current?.setViewportVisible(isNearViewport);
      },
      { rootMargin: '450px' }
    );
    observer.observe(mount);

    return () => {
      cancelled = true;
      observer.disconnect();
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
  }, []);

  const handleCameraChange = (preset: CameraPreset) => {
    setCameraPreset(preset);
    setUserOrbiting(false);
    controllerRef.current?.setCameraPreset(preset);
  };

  const handleTogglePlay = () => {
    const next = !playing;
    setPlaying(next);
    controllerRef.current?.setPlaying(next);
  };

  const handleScrub = (nextProgress: number) => {
    setProgress(nextProgress);
    setArrived(nextProgress >= 0.995);
    controllerRef.current?.setProgress(nextProgress);
  };

  const handleRfScan = () => {
    controllerRef.current?.triggerRfScan();
  };

  const handleResetView = () => {
    setCameraPreset('convoy');
    setUserOrbiting(false);
    controllerRef.current?.resetView();
  };

  const stage = getRouteStage(progress);
  const remainingKm = computeRemainingKm(progress);
  const percent = Math.round(progress * 100);

  return (
    <div
      data-testid="escort-3d-viewport"
      data-state={view}
      data-camera={userOrbiting ? 'free-360' : cameraPreset}
      data-arrived={arrived ? 'true' : 'false'}
      data-orbit={userOrbiting ? 'true' : 'false'}
      className="flex w-full flex-col overflow-hidden rounded-sm border border-white/[0.12] bg-[#201e1a] shadow-2xl lg:h-full"
    >
      <div className="relative h-[285px] w-full overflow-hidden bg-[#131210] sm:h-[440px] lg:min-h-[500px] lg:flex-1">
        <div
          ref={canvasMountRef}
          role="img"
          className="absolute inset-0"
          aria-label="Simulação 3D de escolta descaracterizada com sedãs Toyota Corolla preto e Hyundai Azera preto sem adesivos ou giroscópios na rodovia"
        />
        {view === 'unavailable' && (
          <div className="absolute inset-0 grid place-items-center">
            <SafeImage
              src={photo.src}
              alt={photo.alt}
              fallbackTitle="Escolta descaracterizada Corolla e Azera preto"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
        )}
        {view !== 'unavailable' && <>
        <div className="pointer-events-none relative z-10 flex items-start justify-between gap-2 p-2.5 sm:p-4">
          <div className="rounded-sm border border-white/14 bg-[#171613]/88 px-3 py-1.5 sm:px-3.5 sm:py-2">
            <p className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#edbd69] uppercase sm:text-[11px]">
              {stage.label} · Escolta Velada
            </p>
            <p className="mt-0.5 text-xs font-bold text-white sm:text-sm">{stage.location}</p>
          </div>

          <div className="rounded-sm border border-white/14 bg-[#171613]/88 px-3 py-1.5 text-right sm:px-3.5 sm:py-2">
            <p className="font-mono text-xs font-bold tabular-nums text-white">
              {arrived ? 'ENTREGUE' : `${remainingKm} KM`}
            </p>
            <p className="font-mono text-[10px] tabular-nums text-[#b5ac9e] sm:text-[11px]">
              {arrived ? 'Reiniciando ciclo' : `${stage.speedKmh} km/h`}
            </p>
          </div>
        </div>

        {arrived ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-center gap-2 border-t border-amber-500/35 bg-[#171613]/94 px-3.5 py-2 text-white sm:px-4 sm:py-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <p className="text-xs font-semibold sm:text-sm">
              Operação concluída no destino final · Novo trajeto iniciando automaticamente
            </p>
          </div>
        ) : (
          <div className="pointer-events-none absolute right-2.5 bottom-2.5 z-10 flex items-center gap-1.5 rounded-sm border border-white/14 bg-[#171613]/88 px-2.5 py-1 text-[11px] font-semibold text-[#eae3d8] sm:right-3 sm:bottom-3 sm:px-3 sm:py-1.5 sm:text-xs">
            <Move3d className="h-3.5 w-3.5 text-[#edbd69]" aria-hidden="true" />
            <span>{userOrbiting ? 'Visão 360° livre ativa' : 'Arraste para girar 360°'}</span>
          </div>
        )}
        </>}
      </div>

      {view === 'unavailable' && (
        <div className="escort-gallery">
          <p role="status">A simulação 3D está indisponível. Você pode explorar as fotos da escolta descaracterizada e drones.</p>
          <div role="group" aria-label="Fotos da operação">
            {gallery.map((item, index) => (
              <button type="button" key={item.src} aria-pressed={index === photoIndex}
                onClick={() => setPhotoIndex(index)}>{item.label}</button>
            ))}
          </div>
        </div>
      )}
      {view !== 'unavailable' && (
      <div className="border-t border-white/[0.1] bg-[#201e1a] px-3.5 py-3.5 sm:px-4 sm:py-4">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <span className="font-mono text-[10px] font-semibold tracking-[0.06em] text-[#b5ac9e] uppercase whitespace-nowrap sm:text-[11px]">
            Origem
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={percent}
            aria-label="Progresso da escolta até o destino final"
            onChange={(e) => handleScrub(Number(e.target.value) / 100)}
            className="h-1.5 flex-1 cursor-pointer accent-[#edbd69]"
          />
          <span className="font-mono text-[10px] font-bold tabular-nums text-[#edbd69] whitespace-nowrap sm:text-[11px]">
            Destino ({percent}%)
          </span>
        </div>

        <div className="mt-3 flex flex-col gap-2 sm:mt-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label="Ângulos de câmera 3D"
            className={`grid gap-1 rounded-sm border border-white/[0.1] bg-[#2b2822] p-1 sm:flex sm:flex-wrap sm:items-center ${
              userOrbiting ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            <Camera
              className="mr-0.5 ml-1.5 hidden h-3.5 w-3.5 text-[#b5ac9e] sm:block"
              aria-hidden="true"
            />
            {CAMERA_OPTIONS.map((cam) => {
              const active = !userOrbiting && cameraPreset === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleCameraChange(cam.id)}
                  className={`min-h-[36px] rounded-sm px-2.5 py-1 text-xs font-bold whitespace-nowrap transition-colors sm:min-h-[34px] sm:px-3 ${
                    active
                      ? 'bg-[#edbd69] text-[#171613]'
                      : 'text-[#cdc4b7] hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {cam.label}
                </button>
              );
            })}
            {userOrbiting && (
              <button
                type="button"
                onClick={handleResetView}
                aria-label="Voltar ao enquadramento automático"
                className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-sm bg-[#edbd69]/15 px-2 py-1 text-[11px] font-bold text-[#edbd69] whitespace-nowrap hover:bg-[#edbd69]/25 sm:min-h-[34px] sm:px-2.5 sm:text-xs"
              >
                <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">Recentrar</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <button
              type="button"
              onClick={handleRfScan}
              aria-label="Ativar varredura por radiofrequência no comboio"
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-sm border border-[#edbd69]/50 bg-[#edbd69]/12 px-3.5 py-1 text-xs font-bold text-[#edbd69] whitespace-nowrap transition-colors hover:bg-[#edbd69]/22 sm:min-h-[36px]"
            >
              <Radar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Varredura RF</span>
            </button>

            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={playing ? 'Pausar escolta 3D' : 'Retomar escolta 3D'}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-sm border border-white/14 bg-[#2b2822] px-3.5 py-1 text-xs font-bold text-white whitespace-nowrap transition-colors hover:border-white/30 sm:min-h-[36px]"
            >
              {playing ? (
                <>
                  <Pause className="h-3.5 w-3.5 text-[#edbd69]" aria-hidden="true" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 text-[#edbd69]" aria-hidden="true" />
                  <span>Retomar</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>)}
    </div>
  );
}
