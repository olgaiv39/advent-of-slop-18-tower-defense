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
