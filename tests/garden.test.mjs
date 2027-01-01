import test from 'node:test';
import assert from 'node:assert/strict';
import { Garden, duration, path, plants, plots, position } from '../src/game.ts';

// Zero-based bed indices, elapsed active seconds, and actual seed purchases.
const strategies = [
  [[0, 5, 'rose'], [0, 8, 'rose'], [4, 3, 'sun'], [12, 9, 'orchid'], [22, 6, 'rose'], [26, 7, 'lavender'], [32, 4, 'orchid']],
  [[0, 4, 'sun'], [0, 9, 'orchid'], [8, 5, 'rose'], [14, 6, 'lavender'], [21, 8, 'orchid'], [28, 7, 'rose'], [36, 0, 'orchid']],
  [[0, 5, 'rose'], [0, 7, 'orchid'], [12, 9, 'orchid'], [19, 8, 'lavender'], [28, 6, 'rose'], [40, 0, 'rose']],
];

function play(orders) {
  const garden = new Garden();
  let next = 0;
  let tick = 0;
  while (!garden.result) {
    const order = orders[next];
    if (order && garden.time + 0.001 >= order[0] && garden.plant(order[1], order[2])) next++;
    garden.step(++tick / 60 - garden.time);
    garden.drain();
  }
  return { garden, next };
}

test('the route has ten distinct beds and ends at the flower', () => {
  assert.equal(plots.length, 10);
  assert.equal(new Set(plots.map(String)).size, 10);
  for (let i = 1; i < path.length; i++) assert.ok(path[i].distance > path[i - 1].distance);
  const end = path.at(-1);
  assert.deepEqual(position(end.distance + 100), end.point);
});

test('an unattended garden freezes before midnight', () => {
  const { garden } = play([]);
  assert.equal(garden.result, 'loss');
  assert.equal(garden.heat, 0);
  assert.ok(garden.time < duration);
});

for (const [i, orders] of strategies.entries()) {
  test(`strategy ${i + 1} reaches midnight with warmth remaining`, () => {
    const { garden, next } = play(orders);
    assert.equal(next, orders.length);
    assert.equal(garden.result, 'win');
    assert.equal(garden.time, duration);
    assert.ok(garden.heat > 0);
    assert.ok(garden.warmed > 10);
  });
}

test('two opening roses lose warmth during the final wave', () => {
  const { garden } = play([[0, 5, 'rose'], [0, 8, 'rose']]);
  assert.ok(garden.time >= 45);
  assert.ok(garden.heat < 60);
});

test('planting spends light once; occupied and unaffordable purchases leave it untouched', () => {
  const garden = new Garden();
  assert.ok(garden.plant(0, 'orchid'));
  assert.equal(garden.sun, 125 - plants.orchid.cost);
  assert.equal(garden.plant(0, 'lavender'), false);
  assert.equal(garden.plant(1, 'orchid'), false);
  assert.equal(garden.sun, 125 - plants.orchid.cost);
});

test('a sunflower produces its first bonus at four active seconds', () => {
  const garden = new Garden();
  garden.plant(0, 'sun');
  garden.step(3.9);
  const before = garden.sun;
  garden.step(0.1);
  assert.ok(Math.abs(garden.sun - before - 16.41) < 1e-8);
});

test('elapsed partitions reproduce the same event trace and terminal accounting', () => {
  function run(parts) {
    const garden = new Garden();
    garden.plant(5, 'rose');
    garden.plant(8, 'rose');
    let index = 0;
    while (!garden.result && index < 12000) {
      garden.step(parts[index++ % parts.length]);
    }
    assert.ok(garden.result);
    return { time: garden.time, sun: garden.sun, heat: garden.heat, warmed: garden.warmed,
      result: garden.result, visitors: garden.visitors, events: garden.drain() };
  }
  const clock = run([1/60]);
  assert.equal(clock.warmed, 24);
  for (const partition of [[60],[1/30],[1/90],[1/120],[1/144],[.003,.042,.007,2.2,.001]]) {
    assert.deepEqual(run(partition), clock);
  }
});

test('fractional time carries through the authored first spawn tick', () => {
  const garden = new Garden();
  garden.step(.549);
  assert.equal(garden.visitors.length, 0);
  garden.step(.001);
  assert.equal(garden.time, .55);
  assert.equal(garden.visitors.length, 1);
  assert.equal(garden.visitors[0].id, 0);
  assert.ok(Math.abs(garden.visitors[0].at - 169/60) < 1e-12);
});

test('huge elapsed input stops once and pays every sunflower due before the outcome', () => {
  const garden = new Garden();
  assert.ok(garden.plant(0, 'sun'));
  garden.step(1e100);
  assert.equal(garden.result, 'loss');
  const sunny = garden.drain().filter(event => event.kind === 'sun');
  assert.equal(sunny.length, Math.floor(garden.time / 4));
  const finished = garden.time;
  garden.step(60);
  assert.equal(garden.time, finished);
  assert.deepEqual(garden.drain(), []);
});

test('bad clock and purchase inputs cannot corrupt garden state', () => {
  const garden = new Garden();
  for (const value of [NaN, Infinity, -Infinity, -1, 0]) garden.step(value);
  assert.equal(garden.time, 0);
  assert.equal(garden.sun, 125);
  assert.equal(garden.plant(0, 'constructor'), false);
  assert.equal(garden.plant(.5, 'rose'), false);
  garden.advanceTo(1);
  garden.advanceTo(.5);
  assert.equal(garden.time, 1);
});

test('two sunflowers pay on the same exact tick before a boundary purchase', () => {
  const garden = new Garden();
  garden.advanceTo(125 / 60);
  assert(garden.plant(2, 'sun'));
  assert(garden.plant(0, 'sun'));
  garden.drain();
  garden.advanceTo(364 / 60);
  assert.deepEqual(garden.drain().filter(event => event.kind === 'sun'), []);
  garden.sun = 3;
  assert.equal(garden.plant(1, 'sun'), false);
  garden.advanceTo(365 / 60);
  assert.deepEqual(garden.drain().filter(event => event.kind === 'sun').map(event => event.point), [plots[0], plots[2]]);
  assert(garden.plant(1, 'sun'));
  const settled = garden.sun;
  garden.advanceTo(365 / 60);
  assert.equal(garden.sun, settled);
  assert.deepEqual(garden.drain().map(event => event.kind), ['plant']);
  garden.advanceTo(605 / 60);
  assert.deepEqual(garden.drain().filter(event => event.kind === 'sun').map(event => event.point), [plots[0], plots[1], plots[2]]);
});

test('equal-position visitors retain arrival order and a warming grants three sunlight once', () => {
  const garden = new Garden();
  garden.advanceTo(.25);
  assert(garden.plant(0, 'rose'));
  garden.drain();
  // Two identical visitors one step into range of the first rose.
  for (const id of [9, 11]) {
    garden.visitors.push({ id, kind: 'flake', at: 0, point: path[0].point, health: 21, slow: false });
  }
  const before = garden.sun;
  garden.advanceTo(16 / 60);
  assert.deepEqual(garden.drain().map(event => event.kind), ['spark', 'warm']);
  assert.deepEqual(garden.visitors.map(visitor => visitor.id), [11]);
  assert.equal(garden.warmed, 1);
  assert.ok(Math.abs(garden.sun - before - 4.1 / 60 - 3) < 1e-10);
});

test('a lethal arrival on the last tick defeats the garden', () => {
  const garden = new Garden();
  garden.heat = 100000;
  garden.advanceTo(3599 / 60);
  const end = path.at(-1);
  garden.heat = 16;
  garden.visitors = [{ id: 100, kind: 'flake', at: end.distance - .1, point: position(end.distance - .1), health: 21, slow: false }];
  garden.drain();
  garden.advanceTo(60);
  assert.deepEqual(garden.drain().map(event => event.kind), ['frost']);
  assert.equal(garden.heat, 0);
  assert.equal(garden.result, 'loss');
  garden.advanceTo(600);
  assert.deepEqual(garden.drain(), []);
});
