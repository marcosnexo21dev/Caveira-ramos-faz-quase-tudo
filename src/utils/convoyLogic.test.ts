import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARRIVAL_HOLD_DURATION_S,
  advanceConvoyLoop,
  advanceConvoyProgress,
  computeGateOpenRatio,
  computeRemainingKm,
  getRouteStage,
  isConvoyArrived,
} from './convoyLogic.ts';

test('getRouteStage maps normalized route progress to Brazilian highway escort milestones', () => {
  assert.equal(getRouteStage(0.05).id, 'saida');
  assert.equal(getRouteStage(0.45).id, 'dutra');
  assert.equal(getRouteStage(0.8).id, 'aproximacao');
  assert.equal(getRouteStage(1).id, 'destino');
});

test('computeGateOpenRatio keeps gate closed until approach and opens smoothly near destination', () => {
  assert.equal(computeGateOpenRatio(0.5), 0);
  const midOpen = computeGateOpenRatio(0.89);
  assert.ok(midOpen > 0.4 && midOpen < 0.6);
  assert.equal(computeGateOpenRatio(0.96), 1);
});

test('advanceConvoyProgress stops when paused and clamps cleanly at 1.0 destination', () => {
  assert.equal(advanceConvoyProgress(0.4, 2, false), 0.4);
  const next = advanceConvoyProgress(0.4, 1, true);
  assert.ok(next > 0.4 && next < 0.5);
  assert.equal(advanceConvoyProgress(0.99, 5, true), 1);
  assert.equal(isConvoyArrived(1), true);
  assert.equal(computeRemainingKm(1), 0);
});

test('advanceConvoyLoop holds briefly at destination then loops automatically back to origin', () => {
  const holding = advanceConvoyLoop(
    { progress: 1, arrivalHoldSeconds: 0.5, loopCount: 0 },
    1.0,
    true
  );
  assert.equal(holding.progress, 1);
  assert.equal(holding.loopCount, 0);
  assert.ok(holding.arrivalHoldSeconds >= 1.5);

  const looped = advanceConvoyLoop(holding, ARRIVAL_HOLD_DURATION_S, true);
  assert.equal(looped.progress, 0);
  assert.equal(looped.arrivalHoldSeconds, 0);
  assert.equal(looped.loopCount, 1);
});
