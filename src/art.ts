import { flower, path, plants, plots, spirits } from './game';
import type { Defender, Event, Garden, Point, Spirit } from './game';

export const width = 1200;
export const height = 800;
const trail = new Path2D();
path.forEach(({ point }, i) => i ? trail.lineTo(...point) : trail.moveTo(...point));

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
export const bloomDuration = 4.6;
const stars = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 181.731) % width,
  y: (i * 83.759) % height,
  size: 0.65 + (i % 5) * 0.36,
  speed: 8 + (i % 7) * 3.2,
}));
const boughs: Point[][] = [
  [[558, 353], [520, 363], [475, 377], [429, 389], [382, 417], [344, 448], [319, 471], [288, 484], [245, 462], [222, 434], [193, 405]],
  [[643, 356], [686, 369], [730, 390], [773, 402], [815, 427], [865, 419], [903, 395], [942, 374], [979, 394], [1012, 426], [1036, 452]],
  [[558, 498], [531, 524], [490, 547], [447, 561], [414, 568], [371, 573], [340, 596], [295, 597], [252, 572], [218, 542]],
  [[636, 492], [662, 519], [705, 539], [739, 551], [778, 566], [815, 589], [863, 602], [901, 586], [946, 575], [984, 553], [1016, 533]],
  [[485, 346], [463, 326], [436, 299], [422, 275], [407, 248], [401, 223], [401, 198], [408, 172], [426, 144]],
  [[720, 345], [749, 327], [778, 302], [790, 274], [801, 249], [797, 222], [796, 197], [788, 170], [773, 142]],
  [[338, 348], [300, 344], [267, 327], [245, 302], [227, 270], [219, 239]],
  [[874, 343], [907, 322], [933, 300], [950, 276], [965, 252], [977, 225]],
];

type Effect = Event & { born: number };

function surface(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d')!);
  return canvas;
}

const softLights = new Map<string, HTMLCanvasElement>();
function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  let light = softLights.get(color);
  if (!light) {
    light = surface(128, 128, (layer) => {
      const gradient = layer.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, 'transparent');
      layer.fillStyle = gradient;
      layer.fillRect(0, 0, 128, 128);
    });
    softLights.set(color, light);
  }
  ctx.drawImage(light, x - size, y - size, size * 2, size * 2);
}

function petal(ctx: CanvasRenderingContext2D, length: number, breadth: number, color: string, core: string, bend = 0) {
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.bezierCurveTo(-breadth, -length * 0.47, -breadth * 0.53, -length * 0.93, bend, -length);
  ctx.bezierCurveTo(breadth * 0.7, -length * 0.94, breadth, -length * 0.38, 0, 1);
  const fill = ctx.createLinearGradient(0, 0, 0, -length);
  fill.addColorStop(0, core);
  fill.addColorStop(1, color);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = '#fff2cd65';
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -3);
  ctx.quadraticCurveTo(-breadth * 0.12, -length * 0.45, bend * 0.65, -length * 0.85);
  ctx.strokeStyle = '#fff3d74f';
  ctx.stroke();
}

function stem(ctx: CanvasRenderingContext2D, tall: number, growth = 1) {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-tall * 0.12, -tall * 0.51, 0, -tall);
  ctx.lineWidth = Math.max(1.25, tall / 24);
  ctx.strokeStyle = '#adc486';
  ctx.stroke();
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.translate(-1, -tall * (sign === -1 ? 0.31 : 0.54));
    ctx.rotate(sign * (0.28 + growth * 0.8));
    petal(ctx, tall * (0.24 + 0.17 * growth), tall * 0.15, '#a2bb79', '#224c3d', sign * 2);
    ctx.rotate(sign * 0.46);
    petal(ctx, tall * 0.21, tall * 0.08, '#718b57', '#1d473a');
    ctx.restore();
  }
}

function crown(ctx: CanvasRenderingContext2D, count: number, radius: number, breadth: number, color: string, center: string, phase = 0) {
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.rotate(i * Math.PI * 2 / count + phase);
    petal(ctx, radius * (i % 2 ? 0.89 : 1), breadth, color, center, i % 2 ? -2 : 2);
    ctx.restore();
  }
}

export function paintSeed(ctx: CanvasRenderingContext2D, kind: Defender, x: number, y: number, scale = 1) {
  const tone = plants[kind].color;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ellipse(ctx, 0, 0, 16, 5, '#081713b5');
  stem(ctx, kind === 'lavender' ? 33 : 25);
  ctx.translate(0, -26);
  if (kind === 'lavender') {
    for (let i = 0; i < 10; i++) {
      const x = (i % 2 ? -1 : 1) * (4.8 - i * 0.34);
      const y = -i * 1.47;
      ellipse(ctx, x, y, 4.3 - i * 0.28, 2.45, i % 2 ? '#a999cf' : '#79669f');
      ellipse(ctx, x - 0.7, y - 0.8, 2.2 - i * 0.1, 0.95, '#e0cef3');
    }
    ellipse(ctx, 0, -16.3, 1.7, 2.3, '#e9daff');
  } else if (kind === 'sun') {
    crown(ctx, 13, 14.5, 3.7, '#c58a43', '#6c4930', 0.27);
    crown(ctx, 11, 12.5, 3.3, '#f5cb6e', '#a76231');
    ellipse(ctx, 0, 0, 5.2, 4.8, '#674230');
    for (let i = 0; i < 11; i++) {
      const a = i * 2.399;
      ellipse(ctx, Math.cos(a) * Math.sqrt(i), Math.sin(a) * Math.sqrt(i), 0.74, 0.69, i % 2 ? '#d9a367' : '#b78354');
    }
  } else if (kind === 'rose') {
    crown(ctx, 8, 13.5, 6, '#ce7669', '#67343b');
    crown(ctx, 7, 10.1, 5.8, tone, '#87384e', 0.27);
    crown(ctx, 5, 6.7, 3.8, '#f7be9a', '#9c3c4c', 0.51);
    crown(ctx, 3, 4.1, 2.65, '#ed987c', '#803344', 0.16);
  } else {
    crown(ctx, 5, 13.7, 5.7, '#b7eee0', '#4b796f', 0.17);
    crown(ctx, 3, 8.5, 4.3, '#f8eadb', '#a6788a', 0.35);
    ellipse(ctx, 0, 0.5, 3.5, 2.75, '#b8848f');
    ellipse(ctx, 0, 0.2, 1.4, 1.25, '#ffd5ab');
  }
  ctx.restore();
}

function ease(n: number) {
  const t = Math.max(0, Math.min(1, n));
  return t * t * (3 - 2 * t);
}

const flowerFrames = new Map<string, HTMLCanvasElement>();
function flowerFrame(time: number, outcome: Garden['result'], age: number) {
  const opening = outcome === 'win' ? 0.55 + ease(age / 1.75) * 0.45 : ease((time - 45) / 15) * 0.55;
  const index = Math.round(opening * 18);
  const phase = outcome ?? (time >= 45 ? 'petals' : time >= 30 ? 'light' : time >= 15 ? 'leaves' : 'bud');
  const key = phase + index;
  let cached = flowerFrames.get(key);
  if (cached) return cached;
  cached = surface(176, 175, (ctx) => {
    const grow = index / 18;
    const spread = 1 + grow * 0.18;
    const frozen = phase === 'loss';
    ctx.translate(88, 147);
    ellipse(ctx, 0, 2, 26 + 27 * grow, 7 + 7 * grow, '#101912a5');
    const tall = 50 + 25 * grow;
    stem(ctx, tall, phase === 'bud' ? 0.12 : 1);
    ctx.translate(0, -tall);
    ctx.scale(spread, 0.84);
    if (frozen) {
      crown(ctx, 7, 22, 7.6, '#c6e8f4', '#537b93', 0.2);
      ellipse(ctx, 0, 0, 3.5, 3.5, '#a5c9e6');
    } else if (phase === 'petals' || phase === 'win') {
      crown(ctx, 13, 34 + grow * 31, 10 + grow * 6, '#e8b588', '#67444c', 0.18);
      crown(ctx, 12, 31 + grow * 25, 10 + grow * 7, '#ffebc5', '#92554b', 0.42);
      crown(ctx, 10, 23 + grow * 21, 10, '#fff3d4', '#cb8954', 0.21);
      crown(ctx, 8, 15 + grow * 12, 7, '#fff8df', '#de9e56', 0.47);
      crown(ctx, 6, 11.5, 4.4, '#ffe6a1', '#bf7b51', 0.22);
      ellipse(ctx, 0, 0, 8.2, 7.8, '#e4a957');
      for (let i = 0; i < 25; i++) {
        const a = i * 2.399;
        const r = Math.sqrt(i) * 1.53;
        ellipse(ctx, Math.cos(a) * r, Math.sin(a) * r, 1.3, 1.2, i % 4 ? '#fff1aa' : '#fffce9');
      }
    } else {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.rotate(side * 0.47);
        petal(ctx, 32, 10, phase === 'light' ? '#ffd990' : '#dfb899', '#7d5045', side * 4);
        ctx.restore();
      }
      petal(ctx, 34, 9.5, phase === 'light' ? '#fff4bd' : '#f2d5a4', '#b57c58');
    }
  });
  flowerFrames.set(key, cached);
  return cached;
}

function paintFlower(ctx: CanvasRenderingContext2D, time: number, outcome: Garden['result'], age: number) {
  const [x, y] = flower;
  if (time >= 30 && outcome !== 'loss') {
    const halo = outcome === 'win' ? 119 + 47 * ease(age / 2.7) : 73;
    glow(ctx, x, y - (outcome === 'win' ? 71 : 49), halo, '#ffd78875');
  }
  ctx.drawImage(flowerFrame(time, outcome, age), x - 88, y - 147);
}

const seedSprites = new Map<Defender, HTMLCanvasElement>();
function drawPlant(ctx: CanvasRenderingContext2D, kind: Defender, x: number, y: number) {
  let sprite = seedSprites.get(kind);
  if (!sprite) {
    sprite = surface(58, 84, (layer) => paintSeed(layer, kind, 29, 72, 1.6));
    seedSprites.set(kind, sprite);
  }
  ctx.drawImage(sprite, x - 29, y - 72);
}

const spiritSprites = new Map<Spirit['kind'], HTMLCanvasElement>();
function spiritSprite(kind: Spirit['kind']) {
  let sprite = spiritSprites.get(kind);
  if (sprite) return sprite;
  sprite = surface(92, 92, (ctx) => {
    ctx.translate(46, 46);
    paintSpiritShape(ctx, kind);
  });
  spiritSprites.set(kind, sprite);
  return sprite;
}

function paintSpiritShape(ctx: CanvasRenderingContext2D, kind: Spirit['kind']) {
  const { size: base, color } = spirits[kind];
  const size = base * 1.35;
  ctx.lineWidth = 1.1;
  const sheen = ctx.createLinearGradient(-size * 0.4, -size, size * 0.6, size);
  sheen.addColorStop(0, '#fff8e6');
  sheen.addColorStop(0.37, color);
  sheen.addColorStop(1, '#47727e');
  ctx.strokeStyle = '#dbf0e2';
  ctx.fillStyle = sheen;
  ctx.beginPath();
  if (kind === 'flake') {
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      const r = i % 2 ? size * 0.42 : size * 1.23;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
  } else if (kind === 'crystal') {
    ctx.moveTo(0, -size * 1.35);
    ctx.lineTo(size * 0.76, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size * 0.76, 0);
  } else {
    ctx.moveTo(0, -size * 1.18);
    ctx.bezierCurveTo(size * 1.48, -size, size * 1.05, size * 1.48, 0, size * 0.76);
    ctx.bezierCurveTo(-size * 1.3, size * 1.29, -size * 1.08, -size * 0.87, 0, -size * 1.18);
  }
  ctx.closePath();
  ctx.globalAlpha = 0.94;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
  if (kind === 'guardian') {
    ctx.beginPath();
    ctx.moveTo(-size * 0.8, -size * 0.6);
    ctx.lineTo(-size * 0.9, -size * 1.28);
    ctx.lineTo(-size * 0.23, -size * 1.06);
    ctx.lineTo(0, -size * 1.49);
    ctx.lineTo(size * 0.22, -size * 1.06);
    ctx.lineTo(size * 0.87, -size * 1.28);
    ctx.lineTo(size * 0.82, -size * 0.6);
    ctx.stroke();
  }
  if (kind === 'crystal') {
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.35);
    ctx.lineTo(-size * 0.23, -size * 0.02);
    ctx.lineTo(0, size);
    ctx.lineTo(size * 0.76, 0);
    ctx.lineTo(-size * 0.23, -size * 0.02);
    ctx.strokeStyle = '#e3e7ffab';
    ctx.stroke();
  }
  ellipse(ctx, -size * 0.32, -size * 0.52, size * 0.19, size * 0.10, '#ffffffb0');
  ellipse(ctx, -size * 0.19, -0.5, 1.25, 1.7, '#344e58');
  ellipse(ctx, size * 0.19, -0.5, 1.25, 1.7, '#344e58');
}

function drawSpirit(ctx: CanvasRenderingContext2D, spirit: Spirit, now: number) {
  const { size: base, health } = spirits[spirit.kind];
  const size = base * 1.35;
  const [x, ground] = spirit.point;
  const lane = (spirit.id % 3 - 1) * 5;
  const bob = reducedMotion.matches ? 0 : Math.sin(now * 3.4 + spirit.id * 2.1) * 2.5;
  const y = ground - size - 4 + bob;
  ellipse(ctx, x + lane, ground + 1, size, size * 0.25, '#18253280');
  glow(ctx, x + lane, y, size * 1.9, spirit.slow ? '#d5b4ff55' : '#b5ebff48');
  ctx.drawImage(spiritSprite(spirit.kind), x + lane - 46, y - 46);
  if (spirit.health < health) {
    const x0 = x + lane - size * 0.77;
    ctx.fillStyle = '#243347';
    ctx.fillRect(x0, ground + 3, size * 1.54, 2);
    ctx.fillStyle = '#f9d998';
    ctx.fillRect(x0, ground + 3, size * 1.54 * spirit.health / health, 2);
  }
}

const blossomTones = [
  ['#fff0bf', '#c99559'], ['#f9d5a0', '#a05d55'], ['#ffe2c9', '#a85f68'],
  ['#fdf2d5', '#878659'], ['#f6c18a', '#a96748'],
] as const;
const blossoms = blossomTones.map(([tip, base], i) => surface(52, 48, (ctx) => {
  ctx.translate(26, 28);
  ctx.rotate(i * 0.8);
  glow(ctx, 0, -4, 20, '#ffc86b79');
  for (const angle of [-1.6, 1.8]) {
    ctx.save();
    ctx.rotate(angle);
    petal(ctx, 18, 5, '#879f65', '#325944', 1.5);
    ctx.restore();
  }
  ctx.scale(1, 0.85);
  crown(ctx, 7 + i % 3, 14.5, 5.4, tip, base, 0.17);
  crown(ctx, 6, 9.5, 4.25, '#ffedca', tip, 0.42);
  ellipse(ctx, 0, 0, 3.5, 3.5, '#ffce79');
  ellipse(ctx, -0.7, -0.6, 1.5, 1.5, '#fff7de');
}));

function paintCascades(ctx: CanvasRenderingContext2D, age: number) {
  const rush = ease(age / bloomDuration);
  glow(ctx, 599, 374, 165 + 345 * rush, '#f0a64154');
  ctx.save();
  ctx.globalAlpha = rush;
  glow(ctx, 357, 307, 218, '#efb65c39');
  glow(ctx, 850, 306, 218, '#f1b35e39');
  glow(ctx, 601, 184, 197, '#f5ca8033');
  glow(ctx, 588, 507, 257, '#ffcc6d38');
  ctx.restore();
  for (const [row, bough] of boughs.entries()) {
    for (const [i, point] of bough.entries()) {
      const [x, y] = point;
      const start = 0.5 + row * 0.12 + i * 0.2;
      const open = ease((age - start) / 1.05);
      if (!open) continue;
      const size = open * (0.59 + ((row * 2 + i * 3) % 7) * 0.10) * (y < 345 ? 0.75 : 1);
      const motif = blossoms[(i + row * 2) % blossoms.length]!;
      ctx.drawImage(motif, x - 26 * size, y - 25 * size, 52 * size, 48 * size);
      if (i % 2 === 0) {
        const small = size * 0.63;
        ctx.drawImage(blossoms[(i + row + 2) % blossoms.length]!, x + 7, y + 1, 52 * small, 48 * small);
      }
    }
  }
}

let finaleLayer: HTMLCanvasElement | undefined;
let routeLayer: HTMLCanvasElement | undefined;

function route() {
  routeLayer ??= surface(840, 320, (ctx) => {
    ctx.translate(-220, -315);
    ctx.setLineDash([2, 7]);
    ctx.strokeStyle = '#ffe0a2b3';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.stroke(trail);
    glow(ctx, 1015, 469, 29, '#b9edff55');
  });
  return routeLayer;
}

export class Scene {
  private effects: Effect[] = [];

  clear() { this.effects = []; }

  draw(ctx: CanvasRenderingContext2D, game: Garden, now: number, paused: boolean, active: boolean, selected: Defender | null, hover: number | null, finale: number, postcard = false) {
    ctx.clearRect(0, 0, width, height);
    const win = game.result === 'win';
    const loss = game.result === 'loss';
    const age = reducedMotion.matches || postcard ? bloomDuration : finale;
    if (win) {
      if (age >= bloomDuration) {
        finaleLayer ??= surface(width, height, (layer) => paintCascades(layer, bloomDuration));
        ctx.drawImage(finaleLayer, 0, 0);
      } else {
        paintCascades(ctx, age);
      }
    }
    if (loss) {
      glow(ctx, 557, 441, 378, '#73beff3c');
      glow(ctx, 807, 469, 255, '#9ed3fa27');
    }
    if (active) {
      ctx.drawImage(route(), 220, 315);
      if (hover !== null && !paused) {
        const selectedKind = game.residents[hover]?.kind ?? selected;
        const range = selectedKind ? plants[selectedKind].range : 0;
        if (range) {
          ctx.beginPath();
          ctx.arc(...plots[hover]!, range, 0, Math.PI * 2);
          ctx.fillStyle = '#f7d89112';
          ctx.strokeStyle = '#ffdf9a94';
          ctx.lineWidth = 1.25;
          ctx.fill();
          ctx.setLineDash([5, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      const canopy: { depth: number; paint: () => void }[] = [
        { depth: flower[1], paint: () => paintFlower(ctx, game.time, game.result, age) },
      ];
      game.residents.forEach((resident, i) => {
        if (!resident) return;
        const [x, y] = plots[i]!;
        canopy.push({ depth: y, paint: () => drawPlant(ctx, resident.kind, x, y) });
      });
      for (const spirit of game.visitors) {
        canopy.push({ depth: spirit.point[1], paint: () => drawSpirit(ctx, spirit, now) });
      }
      canopy.sort((a, b) => a.depth - b.depth).forEach(({ paint }) => paint());
    } else {
      paintFlower(ctx, game.time, game.result, age);
    }

    if (!postcard) {
      const events = game.drain();
      // A stalled frame may process several seconds of gameplay. Draw only the newest effects.
      this.effects = this.effects.filter((effect) => now - effect.born < 0.58);
      this.effects.push(...events.slice(-12).map((event) => ({ ...event, born: now })));
      for (const effect of this.effects) this.paintEffect(ctx, effect, now - effect.born);
    }

    this.paintSnow(ctx, now, win, win ? ease(age / bloomDuration) : 0);
  }

  private paintSnow(ctx: CanvasRenderingContext2D, now: number, win: boolean, warmth: number) {
    const t = reducedMotion.matches ? 0 : now;
    ctx.fillStyle = win ? '#ffd892' : '#d2e8ff';
    for (const [i, star] of stars.entries()) {
      if (reducedMotion.matches && i % 3) continue;
      const y = (star.y + t * star.speed * (win ? 0.42 : 1)) % height;
      const x = star.x + Math.sin(t * 0.42 + i) * 23;
      if (!win && x > 140 && x < 1060 && y > 320 && y < 680) continue;
      const size = star.size * (1 + warmth * 0.28);
      ctx.globalAlpha = (0.32 + warmth * 0.16) + Math.sin(i + t * 1.3) * 0.15;
      ctx.fillRect(x, y, size, size);
    }
    if (win) {
      for (let i = 0; i < 42; i++) {
        if (reducedMotion.matches && i % 3) continue;
        const a = i * 2.399 + t * 0.12;
        const r = ((i * 19.7 + t * (17 + i % 4)) % 408) * (0.36 + warmth * 0.64);
        const x = 599 + Math.cos(a) * r;
        const y = 384 + Math.sin(a) * r * 0.59;
        const size = 0.75 + i % 5 * 0.46;
        ctx.globalAlpha = (0.22 + 0.43 * warmth) * (0.64 + 0.36 * Math.sin(a * 2 + t * 1.7));
        ctx.fillRect(x - size, y - 0.45, size * 2, 0.9);
        if (i % 4 === 0) ctx.fillRect(x - 0.45, y - size, 0.9, size * 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  private paintEffect(ctx: CanvasRenderingContext2D, effect: Effect, age: number) {
    const [x, y] = effect.point;
    const t = Math.min(1, age / 0.58);
    ctx.save();
    ctx.globalAlpha = 1 - t;
    if (effect.kind === 'spark') {
      const [tx, ty] = effect.target;
      const p = Math.min(1, t * 2.5);
      const px = x + (tx - x) * p;
      const py = y - 42 + (ty - 8 - (y - 42)) * p - 36 * p * (1 - p);
      glow(ctx, px, py, 12, '#ffc05abe');
      ellipse(ctx, px, py, 3.2, 2.7, '#fff3bb');
    } else if (effect.kind === 'orchid' || effect.kind === 'frost') {
      ctx.beginPath();
      const spread = effect.kind === 'orchid' ? plants.orchid.range : 63;
      ctx.ellipse(x, y, 7 + spread * t, 3 + spread * t * 0.55, 0, 0, Math.PI * 2);
      ctx.strokeStyle = effect.kind === 'orchid' ? '#caebd8' : '#a9dbff';
      ctx.lineWidth = 2.7;
      ctx.stroke();
    } else {
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const dx = Math.cos(angle) * (6 + t * 28);
        const dy = Math.sin(angle) * (4 + t * 12) - t * 17;
        ellipse(ctx, x + dx, y - 7 + dy, 2.8 - t, 2.8 - t, effect.kind === 'warm' ? '#e5f6ef' : '#ffdb8d');
      }
    }
    ctx.restore();
  }
}

export function downloadPostcard(image: HTMLImageElement, game: Garden) {
  const card = document.createElement('canvas');
  card.width = 1800;
  card.height = 1320;
  const ctx = card.getContext('2d');
  if (!ctx || !image.naturalWidth) return;
  ctx.fillStyle = '#0a1422';
  ctx.fillRect(0, 0, card.width, card.height);
  ctx.filter = 'brightness(1.12) saturate(1.12)';
  ctx.drawImage(image, 0, 0, 1800, 1200);
  ctx.filter = 'none';
  ctx.save();
  ctx.scale(1.5, 1.5);
  const lights = document.createElement('canvas');
  lights.width = width;
  lights.height = height;
  const lighting = lights.getContext('2d')!;
  new Scene().draw(lighting, game, 4.6, false, false, null, null, bloomDuration, true);
  ctx.drawImage(lights, 0, 0);
  const blend = ctx.createLinearGradient(0, 748, 0, 820);
  blend.addColorStop(0, '#0a142200');
  blend.addColorStop(1, '#0a1422');
  ctx.fillStyle = blend;
  ctx.fillRect(0, 748, width, 132);
  ctx.strokeStyle = '#dbbd81';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(17, 17, 1166, 846);
  ctx.strokeStyle = '#dbbd815e';
  ctx.strokeRect(22, 22, 1156, 836);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5e3bf';
  ctx.font = '44px Georgia, serif';
  ctx.fillText('The Midnight Bloom', 600, 819);
  ctx.fillStyle = '#e0bd79';
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Warm wishes for Christmas', 600, 846);
  ctx.restore();
  card.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'the-midnight-bloom-christmas-postcard.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
