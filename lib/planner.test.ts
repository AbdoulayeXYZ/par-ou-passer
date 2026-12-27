import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LINES, STATIONS } from './network.ts';
import { plan, stationsBetween } from './planner.ts';
import type { Plan } from './planner.ts';

const steps = (result: Plan) => (result.status === 'ok'
  ? result.trip.steps.map((step) => (step.type === 'ride' ? `${step.line} ${step.from} > ${step.to}` : step.type))
  : result.status);

test('one line, with its direction, stops and fare', () => {
  const result = plan('Parcelles', 'Liberté 6');
  assert.deepEqual(steps(result), ['BRT Parcelles > Liberté 6']);
  assert.equal(result.status, 'ok');
  const [ride] = result.status === 'ok' ? result.trip.steps : [];
  assert.ok(ride.type === 'ride');
  assert.deepEqual([ride.direction, ride.stops, ride.fare], ['Papa Gueye Fall', 7, 500]);
});

test('the BRT costs 400 francs within a zone and 500 across', () => {
  const fare = (from: string, to: string) => {
    const result = plan(from, to);
    const ride = result.status === 'ok' ? result.trip.steps.find((step) => step.type === 'ride') : null;
    return ride?.type === 'ride' ? ride.fare : null;
  };
  assert.equal(fare('Golf Nord', 'Parcelles'), 400);
  assert.equal(fare('Parcelles', 'Croisement 22'), 500);
  assert.equal(fare('Croisement 22', 'Khar Yalla'), 400);
  assert.equal(fare('Liberté 6', 'Papa Gueye Fall'), 400);
});

test('two lines, with the walk between them', () => {
  assert.deepEqual(steps(plan('Pikine', 'Sacré-Cœur')), [
    'TER Pikine > Colobane', 'walk', 'BRT Place de la Nation > Sacré-Cœur',
  ]);
});

test('a trip and its return use the same stations', () => {
  const there = plan('Dakar', 'aéroport');
  const back = plan('aéroport', 'Dakar');
  assert.ok(there.status === 'ok' && back.status === 'ok');
  assert.equal(there.trip.minutes, back.trip.minutes);
});

test('a start far from the lines says so, and leaves that part out of the time', () => {
  const result = plan('Ngor', 'Sandaga');
  assert.ok(result.status === 'ok');
  assert.equal(result.trip.steps[0].type, 'connect');
  assert.equal(result.trip.partial, true);
});

test('close places are a walk, and the same place is no trip', () => {
  assert.equal(plan('Petersen', 'Gare de Dakar').status, 'walk');
  assert.equal(plan('Dakar', 'gare de Dakar').status, 'same');
});

test('an unclear end names the end and the candidates', () => {
  const result = plan('Dakar', 'Gueule Tapée');
  assert.ok(result.status === 'unclear');
  assert.deepEqual([result.which, result.reason, result.candidates.length], ['to', 'ambiguous', 2]);
});

test('every pair of stations has an answer whose steps join end to end', () => {
  for (const a of STATIONS) {
    for (const b of STATIONS) {
      const result = plan(`${a.name} (${a.line})`, `${b.name} (${b.line})`);
      if (a.id === b.id) {
        assert.equal(result.status, 'same');
        continue;
      }
      assert.ok(result.status === 'ok' || result.status === 'walk', `${a.id} ${b.id}: ${result.status}`);
      if (result.status === 'ok') {
        const { steps: path } = result.trip;
        assert.equal(path[0].from, a.name);
        assert.equal(path.at(-1)?.to, b.name);
        path.slice(1).forEach((step, i) => assert.equal(step.from, path[i].to, `${a.id} ${b.id}`));
      }
    }
  }
});

test('a ride lists its stations in travel order', () => {
  const [brt] = LINES;
  const path = stationsBetween(brt.stations[5], brt.stations[2]);
  assert.deepEqual(path.map(({ id }) => id), [5, 4, 3, 2].map((i) => brt.stations[i].id));
});
