import './style.css';
import { downloadPostcard, height, paintSeed, Scene, width } from './art';
import { duration, Garden, plants, plots, waveNames } from './game';
import type { Defender } from './game';

const seeds = Object.keys(plants) as Defender[];
const app = document.querySelector<HTMLElement>('#app')!;
const art = `${import.meta.env.BASE_URL}art/conservatory.webp`;
app.innerHTML = `
  <header class="masthead">
    <a class="brand" href="./" aria-label="The Midnight Bloom home"><span class="seal" aria-hidden="true"></span>Midnight Bloom</a>
    <button class="quiet sound" id="sound" type="button" aria-pressed="false">Sound off</button>
  </header>
  <div class="page" data-state="intro">
    <div class="copy">
      <section id="intro" class="intro" aria-labelledby="title">
        <p class="eyebrow"><span aria-hidden="true"></span> A Christmas garden tale</p>
        <h1 id="title">The Midnight<br><em>Bloom</em></h1>
        <p class="subtitle">Sixty Seconds Until a Miracle</p>
        <div class="rule" aria-hidden="true"></div>
        <p class="blurb">Deep inside a snow globe, a flower wakes once every hundred years. Plant a garden of warmth and keep the frost at bay until midnight.</p>
        <div class="opening"><button class="gold" type="button" id="start" disabled>Begin the Night <span aria-hidden="true">→</span></button>
          <p>One garden. Four waves. Sixty seconds.</p></div>
        <p id="load-status" role="status"></p>
      </section>
      <section id="hud" class="hud" aria-label="Garden status" hidden>
        <p class="eyebrow" id="wave-label"></p>
        <div class="clock"><span id="clock" aria-label="Seconds until midnight">60</span><span class="clock-caption">Seconds<br>to midnight</span></div>
        <div class="time-track" aria-hidden="true"><div id="time-line"></div><i></i><i></i><i></i></div>
        <div class="stats">
          <div><small>Sunlight</small><strong id="sun">125</strong></div>
          <div><small>Flower warmth</small><strong id="heat">100%</strong></div>
        </div>
      </section>
      <section id="workbench" class="workbench" aria-label="Plant defenders" hidden>
        <div class="seed-heading"><h2>Seed tray</h2><span>Cost in sunlight</span></div>
        <div class="seeds">
          ${seeds.map((kind, i) => `<button class="seed" type="button" aria-pressed="false" aria-keyshortcuts="${i + 1}" data-seed="${kind}" title="${plants[kind].detail}">
            <canvas width="42" height="42" aria-hidden="true"></canvas><span>${plants[kind].name}</span><b>${plants[kind].cost}</b></button>`).join('')}
        </div>
        <p class="instruction" id="plant-status" role="status">Choose a seed, then select an empty brass ring in the garden.</p>
        <div class="game-actions"><button type="button" class="quiet" id="pause">Pause</button><button type="button" class="quiet" id="restart">Restart</button></div>
      </section>
      <section class="end" id="end" aria-labelledby="end-title" hidden>
        <p class="eyebrow"><span aria-hidden="true"></span><span id="end-tag"></span></p>
        <h2 tabindex="-1" id="end-title"></h2>
        <p class="subtitle" id="end-line"></p>
        <p class="end-score" id="end-score"></p>
        <div class="end-actions"><button type="button" class="gold" id="postcard">Download the postcard <span aria-hidden="true">↓</span></button>
          <button type="button" class="quiet" id="again">Play again</button></div>
      </section>
    </div>
    <div class="stage" aria-label="The snow globe garden">
      <div class="globe">
        <img class="environment" src="${art}" width="1440" height="960" alt="An antique brass snow globe encloses a lantern-lit Victorian conservatory in a winter night.">
        <canvas id="garden" width="${width}" height="${height}" aria-hidden="true"></canvas>
        <div class="beds" hidden>${plots.map(([x, y], i) => `<button class="bed" type="button" data-plot="${i}" style="--x:${x / width * 100}%;--y:${y / height * 100}%" aria-label="Planting bed ${i + 1}"></button>`).join('')}</div>
        <div class="veil" id="veil" hidden>
          <p>Garden paused</p><button class="gold" type="button" id="resume">Resume the Night <span aria-hidden="true">→</span></button>
        </div>
      </div>
      <p class="stage-caption"><span aria-hidden="true"></span><span id="caption">The conservatory at winter’s edge</span><span aria-hidden="true"></span></p>
    </div>
  </div>
  <footer class="footer"><span>Advent of AI Slop <i></i> Day 18</span><span>A winter miniature</span></footer>
`;

function find<T extends HTMLElement = HTMLElement>(id: string) {
  return document.querySelector<T>(`#${id}`)!;
}

const scene = new Scene();
const page = document.querySelector<HTMLElement>('.page')!;
const globe = document.querySelector<HTMLElement>('.globe')!;
const image = document.querySelector<HTMLImageElement>('.environment')!;
const beds = document.querySelector<HTMLElement>('.beds')!;
const bedButtons = Array.from(beds.querySelectorAll<HTMLButtonElement>('.bed'));
const seedButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.seed'));
const canvas = find<HTMLCanvasElement>('garden');
const ctx = canvas.getContext('2d')!;
const status = find('plant-status');
const waveLabel = find('wave-label');
const clock = find('clock');
const sunReadout = find('sun');
const heatReadout = find('heat');
const timeLine = find('time-line');

type State = 'intro' | 'playing' | 'paused' | 'win' | 'loss';
let state: State = 'intro';
let game = new Garden();
let selected: Defender | null = null;
let hover: number | null = null;
let lastFrame: number | null = null;
let drawAt = -Infinity;
let activeSince = 0;
let elapsed = 0;
let ticks = 0;
let animation = 0;
let ending = 0;
let frameId = 0;
let sound = false;
let audio: AudioContext | undefined;
const ticksPerSecond = 60;
const drawInterval = 32;

for (const [i, control] of seedButtons.entries()) {
  const icon = control.querySelector('canvas')!;
  paintSeed(icon.getContext('2d')!, seeds[i]!, 21, 37, 0.81);
  control.addEventListener('click', () => select(seeds[i]!));
}

function chime(notes: number[], time = 0.13, loudness = 0.037) {
  if (!sound || !audio || audio.state !== 'running') return;
  const start = audio.currentTime;
  for (const [i, note] of notes.entries()) {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const when = start + i * time * 0.64;
    oscillator.type = 'sine';
    oscillator.frequency.value = note;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(loudness, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + time);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(when);
    oscillator.stop(when + time + 0.01);
  }
}

function show(next: State, moveFocus = true) {
  state = next;
  drawAt = -Infinity;
  page.dataset.state = next;
  find('intro').hidden = next !== 'intro';
  find('hud').hidden = next !== 'playing' && next !== 'paused';
  find('workbench').hidden = find('hud').hidden;
  beds.hidden = next !== 'playing';
  find('veil').hidden = next !== 'paused';
  find('end').hidden = next !== 'win' && next !== 'loss';
  find('postcard').hidden = next !== 'win';
  find<HTMLButtonElement>('pause').disabled = next === 'paused';
  const seedTray = document.querySelector<HTMLElement>('.seeds')!;
  seedTray.inert = next === 'paused';
  find('caption').textContent = next === 'win' ? 'The garden at midnight' : next === 'loss' ? 'Frost settles over the conservatory' : 'The conservatory at winter’s edge';
  if (!moveFocus) return;
  if (next === 'playing') seedButtons[Math.max(0, selected ? seeds.indexOf(selected) : 0)]?.focus({ preventScroll: true });
  if (next === 'paused') find('resume').focus({ preventScroll: true });
}

function redraw() {
  scene.draw(ctx, game, animation, state === 'paused', state === 'playing' || state === 'paused', selected, hover, ending);
}

function resizeCanvas() {
  const ratio = Math.min(1, globe.clientWidth * Math.min(devicePixelRatio, 1.5) / width);
  const pixels = Math.max(1, Math.round(width * ratio));
  if (canvas.width === pixels) return;
  canvas.width = pixels;
  canvas.height = Math.round(height * ratio) || 1;
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  redraw();
  drawAt = -Infinity;
}

function updateReadout() {
  const wave = Math.min(3, Math.floor(game.time / 15));
  const waveText = `Wave ${wave + 1} of 4 · ${waveNames[wave]}`;
  if (waveLabel.textContent !== waveText) waveLabel.textContent = waveText;
  const seconds = String(Math.ceil(duration - game.time)).padStart(2, '0');
  if (clock.textContent !== seconds) clock.textContent = seconds;
  const sun = String(Math.floor(game.sun));
  if (sunReadout.textContent !== sun) {
    sunReadout.textContent = sun;
    seedButtons.forEach((button, i) => { button.dataset.affordable = String(game.sun >= plants[seeds[i]!].cost); });
  }
  const warmth = `${game.heat}%`;
  if (heatReadout.textContent !== warmth) {
    heatReadout.textContent = warmth;
    heatReadout.classList.toggle('low', game.heat <= 30);
  }
  timeLine.style.transform = `scaleX(${1 - game.time / duration})`;
}

function reset() {
  game = new Garden();
  hover = null;
  elapsed = 0;
  ticks = 0;
  activeSince = performance.now();
  ending = 0;
  scene.clear();
  bedButtons.forEach((button, i) => {
    button.removeAttribute('data-occupied');
    button.setAttribute('aria-label', `Planting bed ${i + 1}`);
  });
  sunReadout.textContent = '';
  updateReadout();
  show('playing');
  select('rose');
  status.textContent = 'Ember Rose selected. Choose a brass planting ring, or pick another seed.';
  chime([392, 523.25], 0.2);
}

function select(kind: Defender) {
  if (state !== 'playing') return;
  selected = kind;
  seedButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.seed === kind)));
  globe.style.setProperty('--sprout', plants[kind].color);
  status.textContent = plants[kind].detail + (plants[kind].range ? ' Focus or hover a ring to see its reach.' : '');
}

for (const [i, button] of bedButtons.entries()) {
  button.addEventListener('pointerenter', () => { hover = i; });
  button.addEventListener('pointerleave', () => { hover = null; });
  button.addEventListener('focus', () => { hover = i; });
  button.addEventListener('blur', () => { hover = null; });
  button.addEventListener('click', () => {
    if (!selected || state !== 'playing') return;
    advance(performance.now());
    if (game.result) return;
    const planted = game.residents[i];
    if (planted) {
      status.textContent = `${plants[planted.kind].name} · ${plants[planted.kind].detail}`;
      return;
    }
    if (!game.plant(i, selected)) {
      status.textContent = `${plants[selected].name} needs ${plants[selected].cost} sunlight. The garden gathers more each second.`;
      return;
    }
    button.dataset.occupied = 'true';
    button.setAttribute('aria-label', `Planting bed ${i + 1}: ${plants[selected].name}`);
    status.textContent = `${plants[selected].name} planted. ${plants[selected].detail}`;
    chime([392, 587.33], 0.12);
    updateReadout();
  });
}

function finish(outcome: 'win' | 'loss') {
  ending = 0;
  show(outcome);
  find('end-tag').textContent = outcome === 'win' ? 'The midnight bloom' : 'A winter hush';
  find('end-title').textContent = outcome === 'win' ? 'Midnight has arrived.' : 'Some flowers need a little more time.';
  find('end-line').textContent = outcome === 'win' ? 'And the garden is still alive.' : 'The garden can try again.';
  find('end-score').textContent = outcome === 'win'
    ? `${game.heat}% warmth kept · ${game.warmed} spirits warmed`
    : `${Math.floor(game.time)} seconds held · ${game.warmed} spirits warmed`;
  find('end-title').focus({ preventScroll: true });
  chime(outcome === 'win' ? [392, 523.25, 659.25, 783.99, 1046.5] : [392, 293.66], 0.36, 0.045);
}

function advance(now: number) {
  // Rendering may skip frames. Catch the fixed-step simulation up to the active wall clock.
  const due = Math.min(duration * ticksPerSecond, Math.floor((elapsed + now - activeSince) * ticksPerSecond / 1000 + 1e-7));
  if (due <= ticks) return;
  const { heat, warmed } = game;
  while (ticks < due && !game.result) {
    ticks++;
    game.step(ticks / ticksPerSecond - game.time);
  }
  if (game.warmed > warmed) chime([897], 0.105, 0.016);
  if (game.heat < heat) chime([196], 0.25, 0.023);
  updateReadout();
  if (game.result) finish(game.result);
}

function pause(moveFocus = true) {
  const now = performance.now();
  advance(now);
  if (game.result) return;
  elapsed += now - activeSince;
  show('paused', moveFocus);
}

function resume() {
  activeSince = performance.now();
  lastFrame = null;
  show('playing');
}

function frame(now: number) {
  const dt = lastFrame === null ? 0 : (now - lastFrame) / 1000;
  lastFrame = now;
  const previous = state;
  if (state !== 'paused') animation += dt;
  if (state === 'playing') advance(now);
  if (previous === 'win' || previous === 'loss') ending += dt;
  if (now - drawAt >= drawInterval && (state !== 'paused' || drawAt === -Infinity)) {
    redraw();
    drawAt = now;
  }
  frameId = requestAnimationFrame(frame);
}

find('start').addEventListener('click', reset);
find('again').addEventListener('click', reset);
find('restart').addEventListener('click', reset);
find('pause').addEventListener('click', () => pause());
find('resume').addEventListener('click', resume);
find('postcard').addEventListener('click', () => downloadPostcard(image, game));

find('sound').addEventListener('click', async () => {
  try {
    if (!sound) {
      audio ??= new AudioContext();
      await audio.resume();
    }
    sound = !sound;
    find('sound').textContent = sound ? 'Sound on' : 'Sound off';
    find('sound').setAttribute('aria-pressed', String(sound));
    chime([523.25, 659.25]);
  } catch {
    find('sound').textContent = 'Sound unavailable';
  }
});

document.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  if (event.key === 'Escape' && state === 'playing') {
    event.preventDefault();
    pause();
  } else if (event.key === 'Escape' && state === 'paused') {
    event.preventDefault();
    resume();
  } else if (state === 'playing' && /^[1-4]$/.test(event.key)) {
    const index = Number(event.key) - 1;
    select(seeds[index]!);
    seedButtons[index]?.focus({ preventScroll: true });
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state === 'playing') pause(false);
    cancelAnimationFrame(frameId);
    frameId = 0;
    lastFrame = null;
  } else if (!frameId) {
    if (state === 'paused') find('resume').focus({ preventScroll: true });
    frameId = requestAnimationFrame(frame);
  }
});

new ResizeObserver(resizeCanvas).observe(globe);
image.decode().then(() => { find<HTMLButtonElement>('start').disabled = false; }).catch(() => {
  find('load-status').textContent = 'The conservatory didn’t load. Refresh to try again.';
});
show('intro', false);
frameId = requestAnimationFrame(frame);
