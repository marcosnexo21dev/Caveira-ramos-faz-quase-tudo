export type CameraPreset = 'convoy' | 'corolla' | 'azera' | 'armored' | 'aerial';

export interface RouteStage {
  id: string;
  label: string;
  location: string;
  minProgress: number;
  maxProgress: number;
  speedKmh: number;
}

export interface ConvoyLoopState {
  progress: number;
  arrivalHoldSeconds: number;
  loopCount: number;
}

export const ARRIVAL_HOLD_DURATION_S = 3.2;

export const ROUTE_STAGES: RouteStage[] = [
  {
    id: 'saida',
    label: 'Saída Escoltada',
    location: 'Aterro do Flamengo · Centro — RJ',
    minProgress: 0,
    maxProgress: 0.32,
    speedKmh: 68,
  },
  {
    id: 'dutra',
    label: 'Orla Monitorada',
    location: 'Av. Atlântica · Zona Sul — Rio de Janeiro',
    minProgress: 0.32,
    maxProgress: 0.68,
    speedKmh: 72,
  },
  {
    id: 'aproximacao',
    label: 'Aproximação Segura',
    location: 'Botafogo · Corcovado — Rio de Janeiro',
    minProgress: 0.68,
    maxProgress: 0.96,
    speedKmh: 58,
  },
  {
    id: 'destino',
    label: 'Destino Final Concluído',
    location: 'Base Segura · Rio de Janeiro — Carga Entregue',
    minProgress: 0.96,
    maxProgress: 1.01,
    speedKmh: 0,
  },
];

export const ROUTE_TOTAL_KM = 48;

export function clampProgress(progress: number): number {
  if (!Number.isFinite(progress)) return 0;
  return Math.max(0, Math.min(1, progress));
}

export function getRouteStage(progress: number): RouteStage {
  const p = clampProgress(progress);
  for (const stage of ROUTE_STAGES) {
    if (p >= stage.minProgress && p < stage.maxProgress) {
      return stage;
    }
  }
  return ROUTE_STAGES[ROUTE_STAGES.length - 1];
}

export function isConvoyArrived(progress: number): boolean {
  return clampProgress(progress) >= 0.995;
}

export function computeRemainingKm(progress: number): number {
  const p = clampProgress(progress);
  return Math.max(0, Math.round(ROUTE_TOTAL_KM * (1 - p)));
}

/**
 * Smoothly opens the destination security gate arm (0 = closed, 1 = open)
 * as the convoy approaches the final 16% of the corridor.
 */
export function computeGateOpenRatio(progress: number): number {
  const p = clampProgress(progress);
  if (p <= 0.84) return 0;
  if (p >= 0.94) return 1;
  const t = (p - 0.84) / 0.1;
  return t * t * (3 - 2 * t);
}

/**
 * Advances normalized convoy mission progress over delta seconds.
 * Full escorted route completes in ~26 seconds and smoothly decelerates
 * as the armored convoy enters the destination terminal bay.
 */
export function advanceConvoyProgress(
  currentProgress: number,
  deltaSeconds: number,
  playing: boolean
): number {
  const p = clampProgress(currentProgress);
  if (!playing || deltaSeconds <= 0 || p >= 1) return p;

  const baseRate = 1 / 26;
  const slowDownFactor = p > 0.88 ? Math.max(0.28, 1 - (p - 0.88) / 0.14) : 1;
  return clampProgress(p + deltaSeconds * baseRate * slowDownFactor);
}

/**
 * Advances the continuous automatic escort loop:
 * drives from 0 -> 1, pauses briefly at the illuminated Final Destination terminal
 * so the user sees the completed delivery, then automatically starts the next escorted run.
 */
export function advanceConvoyLoop(
  state: ConvoyLoopState,
  deltaSeconds: number,
  playing: boolean
): ConvoyLoopState {
  if (!playing || deltaSeconds <= 0) {
    return {
      progress: clampProgress(state.progress),
      arrivalHoldSeconds: Math.max(0, state.arrivalHoldSeconds),
      loopCount: state.loopCount,
    };
  }

  const currentProgress = clampProgress(state.progress);
  if (currentProgress < 0.995) {
    const nextProgress = advanceConvoyProgress(currentProgress, deltaSeconds, true);
    return {
      progress: nextProgress,
      arrivalHoldSeconds: 0,
      loopCount: state.loopCount,
    };
  }

  const nextHold = Math.max(0, state.arrivalHoldSeconds) + deltaSeconds;
  if (nextHold >= ARRIVAL_HOLD_DURATION_S) {
    return {
      progress: 0,
      arrivalHoldSeconds: 0,
      loopCount: state.loopCount + 1,
    };
  }

  return {
    progress: 1,
    arrivalHoldSeconds: nextHold,
    loopCount: state.loopCount,
  };
}
