export type AnomalyCategory = 'pose' | 'ticket';
export type AnomalyDifficulty = 'easy' | 'hard';

export type AnomalyId =
  | 'spin_head'
  | 'stare_back'
  | 'headless'
  | 'floating'
  | 'long_neck'
  | 'track_player'
  | 'lean_aisle'
  | 'twitch'
  | 'arms_up'
  | 'tomorrow_date'
  | 'wrong_route'
  | 'seat_over_16'
  | 'ghost_destination'
  | 'off_route_stop'
  | 'mirror_text';

export interface AnomalyDef {
  id: AnomalyId;
  name: string;
  category: AnomalyCategory;
  difficulty: AnomalyDifficulty;
}

export const ANOMALIES: readonly AnomalyDef[] = [
  // Pose - Easy (5)
  { id: 'spin_head', name: 'หัวหมุนรอบตัวช้า ๆ', category: 'pose', difficulty: 'easy' },
  { id: 'stare_back', name: 'หันหน้ากลับมาจ้องด้านหลัง', category: 'pose', difficulty: 'easy' },
  { id: 'headless', name: 'ไม่มีหัว', category: 'pose', difficulty: 'easy' },
  { id: 'floating', name: 'ลอยเหนือเบาะ', category: 'pose', difficulty: 'easy' },
  { id: 'long_neck', name: 'คอยืดยาวผิดปกติ', category: 'pose', difficulty: 'easy' },
  // Pose - Hard (4)
  { id: 'track_player', name: 'หัวตามมองผู้เล่นทุกที่', category: 'pose', difficulty: 'hard' },
  { id: 'lean_aisle', name: 'โน้มตัวเข้าหาทางเดิน', category: 'pose', difficulty: 'hard' },
  { id: 'twitch', name: 'กระตุกผิดจังหวะ', category: 'pose', difficulty: 'hard' },
  { id: 'arms_up', name: 'ชูแขนค้างไว้', category: 'pose', difficulty: 'hard' },
  // Ticket - Easy (5)
  { id: 'tomorrow_date', name: 'ตั๋วลงวันพรุ่งนี้', category: 'ticket', difficulty: 'easy' },
  { id: 'wrong_route', name: 'ตั๋วคนละสายกับรถ', category: 'ticket', difficulty: 'easy' },
  { id: 'seat_over_16', name: 'เลขที่นั่งบนตั๋วเกิน 16', category: 'ticket', difficulty: 'easy' },
  { id: 'ghost_destination', name: 'ปลายทางที่ไม่มีในแผนที่', category: 'ticket', difficulty: 'easy' },
  { id: 'off_route_stop', name: 'ปลายทางไม่อยู่ในป้ายที่สายนี้ผ่าน', category: 'ticket', difficulty: 'easy' },
  // Ticket - Hard (1)
  { id: 'mirror_text', name: 'ตัวหนังสือบนตั๋วกลับด้าน', category: 'ticket', difficulty: 'hard' },
] as const;

export const BUS_DATE = '12 ธ.ค.';
export const TOMORROW_DATE = '13 ธ.ค.';
export const MAX_STAGES = 6;
export const MAX_CARS = MAX_STAGES;
export const MAX_SEATS = 16;
export const TIME_LIMIT_SECONDS = 180;

export const ROUTES = ['84', '134', '511', '29', '145', '73'] as const;
export const VALID_DESTINATIONS = [
  'อนุสาวรีย์ฯ',
  'หมอชิต 2',
  'หัวลำโพง',
  'บางแค',
  'สำโรง',
  'รังสิต',
] as const;
export const GHOST_DESTINATIONS = [
  'สุสานวัดดอน',
  'โค้งร้อยศพ',
  'อู่ร้าง กม.9',
  'ป้ายไร้ชื่อ',
] as const;

export function getPassengerCountForCar(carNumber: number): number {
  return Math.min(12, 6 + carNumber);
}

export function getTimeLimitForCar(_carNumber: number): number {
  return TIME_LIMIT_SECONDS;
}

export function formatTimeMMSS(totalSeconds: number): string {
  const secs = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function getEligibleAnomalies(carNumber: number): AnomalyDef[] {
  if (carNumber <= 2) {
    return ANOMALIES.filter((a) => a.difficulty === 'easy');
  }
  return [...ANOMALIES];
}

export interface TicketData {
  route: string;
  date: string;
  seat: number;
  destination: string;
  fare: number;
  mirrored: boolean;
}

export function generateTicketForPassenger(
  busRoute: string,
  actualSeat: number,
  anomalyId: AnomalyId | null,
  rng: () => number = Math.random,
  validDestinations: readonly string[] = VALID_DESTINATIONS,
  allRouteCodes: readonly string[] = ROUTES,
  offRoutePool: readonly string[] = []
): TicketData {
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
  const fares = [15, 20, 25];

  let route = busRoute;
  let date = BUS_DATE;
  let seat = actualSeat;
  const safeValidDests = validDestinations.length > 0 ? validDestinations : VALID_DESTINATIONS;
  let destination: string = pick(safeValidDests);
  let mirrored = false;

  if (anomalyId === 'tomorrow_date') {
    date = TOMORROW_DATE;
  } else if (anomalyId === 'wrong_route') {
    const others = allRouteCodes.filter((r) => r !== busRoute);
    const pool = others.length > 0 ? others : ROUTES.filter((r) => r !== busRoute);
    route = pick(pool);
  } else if (anomalyId === 'seat_over_16') {
    seat = 17 + Math.floor(rng() * 12);
  } else if (anomalyId === 'ghost_destination') {
    const ghostPool = GHOST_DESTINATIONS.filter((g) => !safeValidDests.includes(g));
    destination = pick(ghostPool.length > 0 ? ghostPool : GHOST_DESTINATIONS);
  } else if (anomalyId === 'off_route_stop') {
    const fallbackOffRoute = ['ตลาดมีนบุรี', 'เซ็นทรัลพระราม 2', 'ไอคอนสยาม', 'แฟชั่นไอส์แลนด์'];
    const source = offRoutePool.length > 0 ? offRoutePool : fallbackOffRoute;
    const validSet = new Set(safeValidDests);
    let candidate = '';
    for (let tries = 0; tries < 25; tries++) {
      const picked = pick(source);
      if (!validSet.has(picked)) {
        candidate = picked;
        break;
      }
    }
    destination = candidate || fallbackOffRoute.find((s) => !validSet.has(s)) || GHOST_DESTINATIONS[0];
  } else if (anomalyId === 'mirror_text') {
    mirrored = true;
  }

  return {
    route,
    date,
    seat,
    destination,
    fare: pick(fares),
    mirrored,
  };
}

export function clampPlayerPosition(x: number, z: number): { x: number; z: number } {
  return {
    x: Math.max(-0.55, Math.min(0.55, x)),
    z: Math.max(-7.3, Math.min(7.3, z)),
  };
}

export function evaluatePunch(
  targetPassengerIdx: number | null,
  anomalyIndices: number | readonly number[],
  clearedIndices: boolean | readonly number[]
): 'correct' | 'wrong' | 'miss' | 'blocked' {
  const anomSet =
    typeof anomalyIndices === 'number'
      ? anomalyIndices >= 0
        ? new Set([anomalyIndices])
        : new Set<number>()
      : new Set(anomalyIndices);

  if (typeof clearedIndices === 'boolean') {
    if (clearedIndices) return 'blocked';
  } else if (targetPassengerIdx !== null && clearedIndices.includes(targetPassengerIdx)) {
    return 'blocked';
  }

  if (targetPassengerIdx === null || targetPassengerIdx < 0) return 'miss';
  return anomSet.has(targetPassengerIdx) ? 'correct' : 'wrong';
}

export function evaluateNextStop(remainingAnomalies: boolean | number): 'advance' | 'scare' {
  if (typeof remainingAnomalies === 'boolean') {
    return remainingAnomalies ? 'scare' : 'advance';
  }
  return remainingAnomalies > 0 ? 'scare' : 'advance';
}

export function pickAnomalyCountForStage(
  passengerCount: number,
  rng: () => number = Math.random
): number {
  const r = rng();
  const maxAllowed = Math.max(1, Math.min(3, Math.floor(passengerCount / 3)));
  if (r < 0.25) return 0;
  if (r < 0.6) return 1;
  if (r < 0.85) return Math.min(2, maxAllowed);
  return maxAllowed;
}
