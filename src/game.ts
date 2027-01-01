export type Point = readonly [number, number];
export type Defender = keyof typeof plants;
export type SpiritKind = keyof typeof spirits;
export const duration = 60;
const ticksPerSecond = 60;
const tickTolerance = 1e-7;
const sunflowerInterval = 4 * ticksPerSecond;
export const flower: Point = [599, 437];

export const plants = {
  sun: { name: 'Sunflower', cost: 35, range: 0, color: '#f4c469', detail: 'Gathers 16 sunlight every 4 seconds.' },
  rose: { name: 'Ember Rose', cost: 55, range: 157, color: '#f29285', detail: 'Sends a warm spark to the spirit furthest along.' },
  lavender: { name: 'Lavender', cost: 40, range: 133, color: '#c4b8ee', detail: 'Slows spirits in range. Pair it with warmth.' },
  orchid: { name: 'Moon Orchid', cost: 85, range: 145, color: '#b7eee0', detail: 'Warms every spirit in range with each pulse.' },
} as const;

export const spirits = {
  flake: { speed: 169, chill: 16, health: 21, size: 7, color: '#e5f7ff' },
  wisp: { speed: 125, chill: 23, health: 37, size: 10, color: '#aee8fc' },
  crystal: { speed: 95, chill: 30, health: 79, size: 12, color: '#c9caff' },
  guardian: { speed: 162, chill: 42, health: 207, size: 16, color: '#a5eff2' },
} as const;

export const plots: Point[] = [
  [916, 476], [844, 546], [687, 563], [491, 552], [386, 475],
  [421, 405], [505, 395], [682, 385], [770, 429], [676, 474],
];

const bends: Point[] = [
  [1015, 479], [949, 535], [854, 580], [722, 603], [568, 601],
  [413, 568], [305, 516], [267, 469], [295, 418], [394, 361],
  [517, 345], [648, 349], [763, 367], [837, 411], [811, 474],
  [742, 504], [652, 519], [553, 505], [509, 466], [538, 430], flower,
];

export const path: { point: Point; distance: number }[] = [{ point: bends[0]!, distance: 0 }];
for (let i = 0; i < bends.length - 1; i++) {
  const a = bends[Math.max(i - 1, 0)]!;
  const b = bends[i]!;
  const c = bends[i + 1]!;
  const d = bends[Math.min(i + 2, bends.length - 1)]!;
  for (let j = 1; j <= 10; j++) {
    const t = j / 10;
    const point = [0, 1].map((k) => 0.5 * (2 * b[k]! + (c[k]! - a[k]!) * t +
      (2 * a[k]! - 5 * b[k]! + 4 * c[k]! - d[k]!) * t * t +
      (-a[k]! + 3 * b[k]! - 3 * c[k]! + d[k]!) * t * t * t)) as unknown as Point;
    const previous = path[path.length - 1]!;
    path.push({ point, distance: previous.distance + distance(point, previous.point) });
  }
}
const pathLength = path[path.length - 1]!.distance;
export const waveNames = ['First Flurries', 'Frost on the Glass', 'The Longest Minute', 'The Midnight Watch'];
const schedule: { time: number; kind: SpiritKind }[] = [];
const waves: SpiritKind[][] = [
  ['flake', 'wisp', 'flake', 'wisp', 'flake', 'wisp', 'flake'],
  ['wisp', 'flake', 'crystal', 'flake', 'wisp', 'crystal', 'flake', 'wisp'],
  ['crystal', 'flake', 'wisp', 'crystal', 'flake', 'wisp', 'crystal', 'wisp', 'flake'],
  ['guardian', 'guardian', 'guardian', 'crystal', 'wisp', 'guardian', 'crystal', 'flake', 'guardian', 'flake'],
];
waves.forEach((wave, index) => wave.forEach((kind, i) => schedule.push({ time: index * 15 + 0.55 + i * (1.72 - index * 0.22), kind })));

export function distance(a: Point, b: Point) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function position(at: number): Point {
  let lo = 0;
  let hi = path.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path[mid]!.distance <= at) lo = mid;
    else hi = mid;
  }
  const a = path[lo]!;
  const b = path[hi]!;
  const t = Math.max(0, Math.min(1, (at - a.distance) / (b.distance - a.distance)));
  return [a.point[0] + (b.point[0] - a.point[0]) * t, a.point[1] + (b.point[1] - a.point[1]) * t];
}

type Resident = { planted: number } & (
  { kind: 'sun'; readyTick: number } | { kind: Exclude<Defender, 'sun'>; ready: number }
);
export type Spirit = { kind: SpiritKind; at: number; point: Point; health: number; id: number; slow: boolean };
export type Event =
  | { kind: 'plant' | 'warm' | 'frost' | 'sun' | 'orchid'; point: Point }
  | { kind: 'spark'; point: Point; target: Point };

export class Garden {
  time = 0;
  sun = 125;
  heat = 100;
  warmed = 0;
  residents: (Resident | null)[] = plots.map(() => null);
  visitors: Spirit[] = [];
  events: Event[] = [];
  result: 'win' | 'loss' | null = null;
  private spawn = 0;
  private tick = 0;
  private requestedTime = 0;

  plant(index: number, kind: Defender) {
    if (this.result || !Number.isInteger(index) || !plots[index] || !Object.hasOwn(plants, kind) ||
        this.residents[index] || this.sun < plants[kind].cost) return false;
    this.sun -= plants[kind].cost;
    this.residents[index] = kind === 'sun'
      ? { kind, readyTick: this.tick + sunflowerInterval, planted: this.time }
      : { kind, ready: this.time, planted: this.time };
    this.events.push({ kind: 'plant', point: plots[index] });
    return true;
  }

  step(dt: number) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.advanceTo(this.requestedTime + dt);
  }

  advanceTo(seconds: number) {
    if (this.result || !Number.isFinite(seconds) || seconds <= this.requestedTime) return;
    this.requestedTime = Math.min(seconds, duration);
    const due = Math.min(duration * ticksPerSecond, Math.floor(this.requestedTime * ticksPerSecond + tickTolerance));
    while (this.tick < due && !this.result) this.runTick(++this.tick / ticksPerSecond);
  }

  private runTick(time: number) {
    const dt = time - this.time;
    this.time = time;
    this.sun += dt * 4.1;
    while (schedule[this.spawn] && schedule[this.spawn]!.time <= this.time) {
      const { kind } = schedule[this.spawn]!;
      this.visitors.push({ kind, at: 0, point: path[0]!.point, health: spirits[kind].health, id: this.spawn++, slow: false });
    }
    const lavender = plots.filter((_, i) => this.residents[i]?.kind === 'lavender');
    for (const visitor of this.visitors) {
      visitor.slow = lavender.some((plot) => distance(plot, visitor.point) <= plants.lavender.range);
      visitor.at += dt * spirits[visitor.kind].speed * (visitor.slow ? 0.52 : 1);
      visitor.point = position(visitor.at);
    }

    this.residents.forEach((resident, i) => {
      if (!resident || resident.kind === 'lavender') return;
      const point = plots[i]!;
      if (resident.kind === 'sun') {
        if (resident.readyTick > this.tick) return;
        this.sun += 16;
        resident.readyTick += sunflowerInterval;
        this.events.push({ kind: 'sun', point });
        return;
      }
      if (resident.ready > this.time) return;
      const inRange = this.visitors.filter((visitor) => visitor.health > 0 && distance(point, visitor.point) <= plants[resident.kind].range);
      if (!inRange.length) return;
      if (resident.kind === 'rose') {
        const target = inRange.reduce((lead, visitor) => visitor.at > lead.at ? visitor : lead);
        target.health -= 22;
        resident.ready = this.time + 0.91;
        this.events.push({ kind: 'spark', point, target: target.point });
      } else {
        for (const visitor of inRange) visitor.health -= 18;
        resident.ready = this.time + 1.4;
        this.events.push({ kind: 'orchid', point });
      }
    });

    this.visitors = this.visitors.filter((visitor) => {
      if (visitor.health <= 0) {
        this.warmed++;
        this.sun += 3;
        this.events.push({ kind: 'warm', point: visitor.point });
        return false;
      }
      if (visitor.at >= pathLength) {
        this.heat = Math.max(0, this.heat - spirits[visitor.kind].chill);
        this.events.push({ kind: 'frost', point: flower });
        return false;
      }
      return true;
    });

    if (this.heat === 0) this.result = 'loss';
    else if (this.time >= duration) this.result = 'win';
  }

  drain() {
    return this.events.splice(0);
  }
}
