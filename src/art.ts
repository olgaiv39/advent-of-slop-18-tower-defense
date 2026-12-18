import { flower, path, plants, plots, spirits } from './game';
import type { Defender, Event, Garden, Point, Spirit } from './game';

export const width = 1200;
export const height = 800;
const trail = new Path2D();
path.forEach(({ point }, i) => i ? trail.lineTo(...point) : trail.moveTo(...point));

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const stars = Array.from({ length: 68 }, (_, i) => ({
  x: (i * 181.731) % width,
  y: (i * 83.759) % height,
  size: 0.6 + (i % 5) * 0.31,
  speed: 8 + (i % 7) * 3.2,
}));
const celebration: Point[] = [[250, 463], [334, 416], [380, 367], [460, 372], [487, 440], [721, 421], [765, 521], [842, 393], [949, 470], [887, 577], [335, 567], [681, 612], [475, 598]];
type Effect = Event & { age: number };

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - size, y - size, size * 2, size * 2);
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
    petal(ctx, tall * (0.24 + 0.15 * growth), tall * 0.13, '#94b77c', '#254a3b', sign * 2);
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
    for (let i = 0; i < 5; i++) {
      ellipse(ctx, (i % 2 ? -1 : 1) * (4 - i * 0.38), -i * 2.6, 3.8, 2.1, tone);
    }
    ellipse(ctx, 0, -13, 2.2, 3.1, '#e9daff');
  } else {
    crown(ctx, kind === 'sun' ? 12 : kind === 'rose' ? 7 : 5, kind === 'sun' ? 14 : 12, 4.5, tone, kind === 'rose' ? '#933c55' : '#c47e3d');
    if (kind === 'rose') crown(ctx, 5, 6, 3, '#ffd1af', '#9c3c4c', 0.28);
    ellipse(ctx, 0, 0, 4, 3.6, kind === 'sun' ? '#8f542b' : '#fff3c9');
    ellipse(ctx, -1.5, -1.4, 1, 1, '#fff3c9');
  }
  ctx.restore();
}

function paintFlower(ctx: CanvasRenderingContext2D, time: number, outcome: Garden['result'], age: number) {
  const [x, ground] = flower;
  const opening = outcome === 'win' ? Math.min(1, 0.57 + age * 0.45) : Math.max(0, (time - 45) / 15) * 0.55;
  const warmth = time >= 30 && outcome !== 'loss' ? 1 : 0;
  ctx.save();
  ctx.translate(x, ground);
  ellipse(ctx, 0, 2, 44 + 21 * opening, 13 + 5 * opening, '#101912a5');
  if (warmth) glow(ctx, 0, -25, 70 + 160 * opening, outcome === 'win' ? '#ffba5575' : '#ffba5541');
  stem(ctx, 49 + 21 * opening, time >= 15 ? 1 : 0.05);
  ctx.translate(0, -49 - 21 * opening);
  ctx.scale(1 + opening * 0.13, 0.83);
  if (outcome === 'loss') {
    crown(ctx, 6, 17, 7, '#c6e8f4', '#537b93', 0.2);
  } else if (time >= 45 || outcome === 'win') {
    crown(ctx, 11, 34 + opening * 24, 11 + opening * 6, '#fff0cc', '#995c55', 0.22);
    crown(ctx, 9, 26 + opening * 17, 10, '#fff6db', '#d38b56');
    crown(ctx, 7, 17 + opening * 10, 7, '#fff8cf', '#ce7e47', 0.4);
    ellipse(ctx, 0, 0, 8, 7.5, '#ffd576');
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      ellipse(ctx, Math.cos(a) * (2 + i * 0.33), Math.sin(a) * (2 + i * 0.33), 1.15, 1.15, '#fff8dc');
    }
  } else {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * 0.44);
      petal(ctx, 27, 8, warmth ? '#ffe4a0' : '#efd4ac', '#8d5b50', side * 4);
      ctx.restore();
    }
    petal(ctx, 30, 8, warmth ? '#fff3c3' : '#e5c4a6', '#b57c58');
  }
  ctx.restore();
}

function paintSpirit(ctx: CanvasRenderingContext2D, spirit: Spirit, now: number) {
  const { size, color, health } = spirits[spirit.kind];
  const [x, ground] = spirit.point;
  const y = ground - size - 4 + Math.sin(now * 3.4 + spirit.id * 2.1) * 2.5;
  ellipse(ctx, x, ground + 1, size, size * 0.29, '#18253280');
  glow(ctx, x, y, size * 2.4, spirit.slow ? '#d5b4ff55' : '#b5ebff58');
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.beginPath();
  if (spirit.kind === 'flake') {
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      const r = i % 2 ? size * 0.42 : size * 1.23;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
  } else if (spirit.kind === 'crystal') {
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
  ctx.globalAlpha = 0.83;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
  if (spirit.kind === 'guardian') {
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
  ellipse(ctx, -size * 0.21, -0.5, 1.15, 1.6, '#354b67');
  ellipse(ctx, size * 0.21, -0.5, 1.15, 1.6, '#354b67');
  if (spirit.health < health) {
    ctx.fillStyle = '#243347';
    ctx.fillRect(-size * 0.74, size * 1.1 + 4, size * 1.48, 2);
    ctx.fillStyle = '#f9d998';
    ctx.fillRect(-size * 0.74, size * 1.1 + 4, size * 1.48 * spirit.health / health, 2);
  }
  ctx.restore();
}

export class Scene {
  private effects: Effect[] = [];

  clear() { this.effects = []; }

  draw(ctx: CanvasRenderingContext2D, game: Garden, now: number, dt: number, active: boolean, selected: Defender | null, hover: number | null, finale: number, postcard = false) {
    ctx.clearRect(0, 0, width, height);
    const win = game.result === 'win';
    const loss = game.result === 'loss';
    const age = reducedMotion.matches || postcard ? 5 : finale;
    if (win) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      glow(ctx, 599, 381, 190 + Math.min(age, 2) * 100, '#ec9c3548');
      glow(ctx, 300, 385, 180, '#ed9b341f');
      glow(ctx, 927, 394, 170, '#ec9c352b');
      ctx.restore();
      celebration.forEach(([x, y], i) => {
        const bloom = Math.max(0, Math.min(1, age * 1.45 - i * 0.105));
        if (bloom === 0) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(bloom * 0.68, bloom * 0.68);
        glow(ctx, 0, -21, 33, '#ffc86b79');
        paintSeed(ctx, i % 3 ? 'orchid' : 'sun', 0, 0);
        ctx.restore();
      });
    }
    if (loss) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      glow(ctx, 557, 441, 378, '#73beff3c');
      glow(ctx, 807, 469, 255, '#9ed3fa27');
      ctx.restore();
    }
    if (active) {
      ctx.setLineDash([2, 7]);
      ctx.strokeStyle = '#ffe0a2b3';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.stroke(trail);
      ctx.setLineDash([]);
      glow(ctx, 1015, 469, 29, '#b9edff55');
      if (hover !== null) {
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
      game.residents.forEach((resident, i) => {
        if (resident) paintSeed(ctx, resident.kind, ...plots[i]!, 1.18);
      });
      for (const visitor of game.visitors) paintSpirit(ctx, visitor, reducedMotion.matches ? 0 : now);
    }
    paintFlower(ctx, game.time, game.result, age);

    if (!postcard) {
      this.effects.push(...game.drain().map((event) => ({ ...event, age: 0 })));
      this.effects = this.effects.filter((effect) => effect.age < 0.61);
      for (const effect of this.effects) {
        effect.age += dt;
        this.paintEffect(ctx, effect);
      }
    }

    for (const [i, star] of stars.entries()) {
      if (reducedMotion.matches && i % 3) continue;
      const t = reducedMotion.matches ? 0 : now;
      const y = (star.y + t * star.speed * (win ? 0.5 : 1)) % height;
      const x = star.x + Math.sin(t * 0.42 + i) * 23;
      if (!win && !loss && x > 140 && x < 1060 && y > 320 && y < 680) continue;
      const color = win ? '#ffd389' : '#d2e8ff';
      ctx.globalAlpha = (win ? 0.47 : 0.26) + Math.sin(i + t * 1.3) * 0.16;
      ellipse(ctx, x, y, star.size * (win ? 1.4 : 1), star.size * (win ? 1.4 : 1), color);
    }
    ctx.globalAlpha = 1;
  }

  private paintEffect(ctx: CanvasRenderingContext2D, effect: Effect) {
    const [x, y] = effect.point;
    const t = Math.min(1, effect.age / 0.58);
    ctx.save();
    ctx.globalAlpha = 1 - t;
    if (effect.kind === 'spark') {
      const [tx, ty] = effect.target;
      const p = Math.min(1, t * 2.5);
      const px = x + (tx - x) * p;
      const py = y - 25 + (ty - 8 - (y - 25)) * p - 36 * p * (1 - p);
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
  ctx.drawImage(image, 0, 0, 1800, 1200);
  ctx.save();
  ctx.scale(1.5, 1.5);
  const lights = document.createElement('canvas');
  lights.width = width;
  lights.height = height;
  const lighting = lights.getContext('2d')!;
  new Scene().draw(lighting, game, 3.6, 0, false, null, null, 5, true);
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
