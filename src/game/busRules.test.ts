import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANOMALIES,
  BUS_DATE,
  GHOST_DESTINATIONS,
  MAX_SEATS,
  TIME_LIMIT_SECONDS,
  TOMORROW_DATE,
  VALID_DESTINATIONS,
  clampPlayerPosition,
  evaluateNextStop,
  evaluatePunch,
  formatTimeMMSS,
  generateTicketForPassenger,
  getEligibleAnomalies,
  getPassengerCountForCar,
  getTimeLimitForCar,
  pickAnomalyCountForStage,
} from './busRules.ts';
import { REAL_BUS_ROUTES, STOP_POOL } from './realBusRoutes.ts';

test('anomaly catalog has exactly 15 distinct anomalies (9 pose, 6 ticket)', () => {
  assert.equal(ANOMALIES.length, 15);
  const ids = new Set(ANOMALIES.map((a) => a.id));
  assert.equal(ids.size, 15);
  assert.equal(ANOMALIES.filter((a) => a.category === 'pose').length, 9);
  assert.equal(ANOMALIES.filter((a) => a.category === 'ticket').length, 6);
});

test('cars 1-2 only pick easy anomalies; cars 3-6 unlock all 15', () => {
  const c1 = getEligibleAnomalies(1);
  const c2 = getEligibleAnomalies(2);
  const c3 = getEligibleAnomalies(3);
  const c6 = getEligibleAnomalies(6);

  assert.ok(c1.length > 0 && c1.every((a) => a.difficulty === 'easy'));
  assert.ok(c2.every((a) => a.difficulty === 'easy'));
  assert.equal(c1.length, 10);
  assert.equal(c3.length, 15);
  assert.equal(c6.length, 15);
});

test('passenger count scales 6 + carNumber capped at 12', () => {
  assert.equal(getPassengerCountForCar(1), 7);
  assert.equal(getPassengerCountForCar(2), 8);
  assert.equal(getPassengerCountForCar(5), 11);
  assert.equal(getPassengerCountForCar(6), 12);
  assert.equal(getPassengerCountForCar(8), 12);
});

test('time limit is 3 minutes (180s) per stage and formats as MM:SS', () => {
  assert.equal(TIME_LIMIT_SECONDS, 180);
  assert.equal(getTimeLimitForCar(1), 180);
  assert.equal(getTimeLimitForCar(6), 180);
  assert.equal(formatTimeMMSS(180), '3:00');
  assert.equal(formatTimeMMSS(65), '1:05');
  assert.equal(formatTimeMMSS(9.2), '0:10');
  assert.equal(formatTimeMMSS(0), '0:00');
});

test('real bus routes catalog has 500+ routes each with 6+ sequential stops', () => {
  assert.ok(REAL_BUS_ROUTES.length >= 500);
  assert.ok(STOP_POOL.length >= 5000);
  for (const r of REAL_BUS_ROUTES) {
    assert.ok(r.code.length > 0);
    assert.ok(r.headsign.length > 0);
    assert.ok(r.stops.length >= 6);
  }
});

test('normal and pose-anomaly tickets match bus route, date, seat, and valid destination', () => {
  const tNormal = generateTicketForPassenger('84', 7, null, () => 0.1);
  assert.equal(tNormal.route, '84');
  assert.equal(tNormal.date, BUS_DATE);
  assert.equal(tNormal.seat, 7);
  assert.equal(tNormal.mirrored, false);
  assert.ok((VALID_DESTINATIONS as readonly string[]).includes(tNormal.destination));

  const tPose = generateTicketForPassenger('134', 12, 'spin_head', () => 0.5);
  assert.equal(tPose.route, '134');
  assert.equal(tPose.date, BUS_DATE);
  assert.equal(tPose.seat, 12);
  assert.equal(tPose.mirrored, false);

  const customStops = ['ท่ารถสนามหลวง', 'อนุสาวรีย์ชัยสมรภูมิ', 'อู่รังสิต'];
  const tReal = generateTicketForPassenger('1-7E', 5, null, () => 0.4, customStops, ['1-7E', '1-8 (59)']);
  assert.equal(tReal.route, '1-7E');
  assert.ok(customStops.includes(tReal.destination));
});

test('ticket anomalies mutate exactly the expected field', () => {
  const tDate = generateTicketForPassenger('84', 3, 'tomorrow_date', () => 0.2);
  assert.equal(tDate.date, TOMORROW_DATE);

  const tRoute = generateTicketForPassenger('84', 3, 'wrong_route', () => 0.2);
  assert.notEqual(tRoute.route, '84');

  const tSeat = generateTicketForPassenger('84', 3, 'seat_over_16', () => 0.2);
  assert.ok(tSeat.seat > MAX_SEATS);

  const tDest = generateTicketForPassenger('84', 3, 'ghost_destination', () => 0.2);
  assert.ok((GHOST_DESTINATIONS as readonly string[]).includes(tDest.destination));

  const validStops = ['ท่ารถสนามหลวง', 'อนุสาวรีย์ชัยสมรภูมิ', 'อู่รังสิต'];
  const tOff = generateTicketForPassenger('1-7E', 3, 'off_route_stop', () => 0.2, validStops, ['1-7E'], STOP_POOL);
  assert.ok(!validStops.includes(tOff.destination));

  const tMirror = generateTicketForPassenger('84', 3, 'mirror_text', () => 0.2);
  assert.equal(tMirror.mirrored, true);
});

test('aisle clamping keeps player inside x ±0.55 and z ±7.3', () => {
  assert.deepEqual(clampPlayerPosition(2.0, 9.0), { x: 0.55, z: 7.3 });
  assert.deepEqual(clampPlayerPosition(-1.5, -10.0), { x: -0.55, z: -7.3 });
  assert.deepEqual(clampPlayerPosition(0.1, -2.5), { x: 0.1, z: -2.5 });
});

test('punch evaluation handles multi-anomaly, wrong, miss, normal-only stage, and cleared lock', () => {
  assert.equal(evaluatePunch(4, [2, 4], []), 'correct');
  assert.equal(evaluatePunch(2, [2, 4], []), 'correct');
  assert.equal(evaluatePunch(1, [2, 4], []), 'wrong');
  assert.equal(evaluatePunch(2, [], []), 'wrong');
  assert.equal(evaluatePunch(null, [2, 4], []), 'miss');
  assert.equal(evaluatePunch(4, [2, 4], [4]), 'blocked');
});

test('next stop evaluation advances only when 0 anomalies remain', () => {
  assert.equal(evaluateNextStop(0), 'advance');
  assert.equal(evaluateNextStop(1), 'scare');
  assert.equal(evaluateNextStop(3), 'scare');
  assert.equal(pickAnomalyCountForStage(9, () => 0.1), 0);
  assert.equal(pickAnomalyCountForStage(9, () => 0.4), 1);
  assert.equal(pickAnomalyCountForStage(9, () => 0.7), 2);
  assert.equal(pickAnomalyCountForStage(9, () => 0.95), 3);
});
