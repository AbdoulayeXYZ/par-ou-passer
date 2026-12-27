import assert from 'node:assert/strict';
import { test } from 'node:test';
import { metresBetween } from './geo.ts';
import { labelOf, LINES, nearest, PLACES, search } from './network.ts';

const name = (query: string) => {
  const result = search(query);
  return result.status === 'found' ? labelOf(result.found) : result.status;
};

test('the lines have the stations the operators announce', () => {
  assert.deepEqual(LINES.map(({ id, stations }) => [id, stations.length]), [['BRT', 23], ['TER', 14]]);
});

test('a name is found without its accents, with a typo or by its nickname', () => {
  assert.equal(name('guediawaye'), 'Préfecture de Guédiawaye (BRT)');
  assert.equal(name('Gediawaye'), 'Préfecture de Guédiawaye (BRT)');
  assert.equal(name('l’aéroport'), 'AIBD (TER)');
  assert.equal(name('the airport'), 'AIBD (TER)');
  assert.equal(name('Petersen'), 'Papa Gueye Fall (BRT)');
  assert.equal(name('UCAD'), 'Université Cheikh Anta Diop, université');
  assert.equal(name('sandaga'), 'Marché Sandaga, marché');
});

test('numbered stations never stand in for each other', () => {
  assert.equal(name('Liberte 6'), 'Liberté 6 (BRT)');
  assert.equal(name('liberté 5'), 'Liberté 5 (BRT)');
});

test('a town and its station are one place', () => {
  assert.equal(name('Diamniadio'), 'Diamniadio (TER)');
  assert.equal(name('Parcelles Assainies'), 'Parcelles (BRT)');
});

test('one name for two distant places is a question, and each label answers it', () => {
  const result = search('Gueule Tapée');
  assert.equal(result.status, 'ambiguous');
  const labels = result.status === 'ambiguous' ? result.candidates.map(labelOf) : [];
  assert.deepEqual(labels, ['Gueule Tapée (BRT)', 'Gueule Tapée, quartier']);
  assert.deepEqual(labels.map(name), labels);
});

test('a place out of the data is unknown, never a guess', () => {
  for (const query of ['Paris', 'Thiès', 'xyz', '', '   ']) {
    assert.equal(name(query), 'unknown', query);
  }
});

test('every station and every place answers to its own label', () => {
  for (const { stations } of LINES) {
    for (const station of stations) {
      assert.equal(name(`${station.name} (${station.line})`), `${station.name} (${station.line})`);
    }
  }
  // A place that shares its name and its spot with a station answers as that station.
  for (const place of PLACES) {
    const result = search(labelOf(place));
    assert.ok(result.status === 'found', `${labelOf(place)}: ${result.status}`);
    assert.ok(metresBetween(result.found, place) < 5_000, `${labelOf(place)} gave ${labelOf(result.found)}`);
  }
});

test('the nearest stations come in order', () => {
  const { found } = search('Médina') as { found: { lat: number; lon: number } };
  const metres = nearest(found, 4).map((near) => near.metres);
  assert.deepEqual(metres, [...metres].sort((a, b) => a - b));
});
