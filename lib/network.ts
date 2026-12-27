// The two lines, their stations and the places people name, read from data/network.json, and the search that turns
// what someone typed into one of them.

import data from '../data/network.json' with { type: 'json' };
import { editDistance, keywords, metresBetween, plain } from './geo.ts';
import type { Point } from './geo.ts';

export type LineId = 'BRT' | 'TER';

export interface Station extends Point {
  id: string;
  name: string;
  line: LineId;
  aliases: string[];
}

export interface Place extends Point {
  name: string;
  kind: string;
  aliases: string[];
}

export interface Line {
  id: LineId;
  name: string;
  stations: Station[];
}

export const LINES = data.lines as Line[];
export const STATIONS: Station[] = LINES.flatMap((line) => line.stations);
export const PLACES = data.places as Place[];
export const SOURCE = data.source;

export const lineOf = (id: LineId): Line => LINES.find((line) => line.id === id) as Line;

/** "Rufisque (TER)" or "Gueule Tapée, quartier": one name may mean two places, and `search` reads this label back. */
export const labelOf = (found: Found): string => (found.station
  ? `${found.name} (${found.station.line})`
  : `${found.name}, ${found.kind}`);

export interface Found extends Point {
  name: string;
  kind: string;
  station?: Station;
}

export type Search =
  | { status: 'found'; found: Found }
  | { status: 'ambiguous'; candidates: Found[] }
  | { status: 'unknown'; candidates: Found[] };

interface Entry {
  found: Found;
  names: { words: string[]; text: string }[];
}

const named = (names: string[]) => names.map((name) => ({ words: keywords(name), text: keywords(name).join(' ') }));

// Stations come first: when a station and its neighbourhood share a name, the station is the better answer.
const INDEX: Entry[] = [
  ...STATIONS.map((station) => ({
    found: { name: station.name, kind: `station ${station.line}`, lat: station.lat, lon: station.lon, station },
    names: named([station.name, ...station.aliases]),
  })),
  ...PLACES.map((place) => ({
    found: { name: place.name, kind: place.kind, lat: place.lat, lon: place.lon },
    names: named([place.name, ...place.aliases]),
  })),
];

const KINDS = new Set(PLACES.map(({ kind }) => plain(kind)));

const EXACT = 1;
const SOLID = 0.72;
const HINT = 0.45;
const SAME_AREA_M = 1_500;
// A town and the station named after it are one request, even when the map puts the town's centre further away.
const SAME_NAME_M = 5_000;

// How close one typed word is to one word of a name: the same, its start, or a likely misspelling.
function wordScore(typed: string, word: string): number {
  if (typed === word) {
    return 1;
  }
  if (/^\d+$/.test(typed) || /^\d+$/.test(word)) {
    return 0;
  }
  if (typed.length >= 3 && word.startsWith(typed)) {
    return 0.9;
  }
  const allowed = typed.length >= 8 ? 2 : Number(typed.length >= 5);
  return allowed > 0 && editDistance(typed, word, allowed) <= allowed ? 0.85 : 0;
}

function nameScore(typed: string[], name: { words: string[]; text: string }): number {
  if (typed.join(' ') === name.text) {
    return EXACT;
  }
  const scores = typed.map((word) => Math.max(0, ...name.words.map((other) => wordScore(word, other))));
  if (scores.some((score) => score === 0)) {
    // One word matches nothing: worth a suggestion, never an answer.
    return (scores.reduce((sum, score) => sum + score, 0) / typed.length) * 0.6;
  }
  const mean = scores.reduce((sum, score) => sum + score, 0) / typed.length;
  // The less of the name was typed, the less sure the match.
  return mean * (0.7 + 0.28 * Math.min(1, typed.length / name.words.length));
}

// "Parcelles" and "Parcelles Assainies" name one area, "Golf Nord" and "Golf Sud" two.
const namesOf = (found: Found) => INDEX.find((entry) => entry.found === found)?.names ?? [];
const sameName = (a: Found, b: Found) => a === b
  || namesOf(a).some((one) => namesOf(b).some((other) => one.text === other.text));

/** The place or the station someone means. A tie between two distant places is returned as a question, not guessed. */
export function search(query: string): Search {
  const [, head, tail] = /^(.+),([^,]+)$/.exec(query) ?? [];
  const kind = tail && KINDS.has(plain(tail)) ? plain(tail) : null;
  const typed = keywords(kind ? head : query);
  if (typed.length === 0) {
    return { status: 'unknown', candidates: [] };
  }
  // "gare de Rufisque", "station Colobane", "Grand Dakar BRT": the visitor named a line or a kind of stop.
  const words = plain(query).split(' ');
  const wanted = words.includes('brt') ? 'BRT' : words.includes('ter') ? 'TER' : null;
  const ranked = INDEX
    .map((entry) => ({
      found: entry.found,
      score: Math.max(...entry.names.map((name) => nameScore(typed, name)))
        + ((wanted && entry.found.station?.line === wanted) || (kind && plain(entry.found.kind) === kind) ? 0.05 : 0),
    }))
    .filter(({ score }) => score >= HINT)
    .sort((a, b) => b.score - a.score);
  const [best] = ranked;
  if (!best || best.score < SOLID) {
    return { status: 'unknown', candidates: ranked.slice(0, 4).map(({ found }) => found) };
  }
  const tied = ranked.filter(({ score }) => best.score - score < 0.03);
  const asksForStation = words.some((word) => word === 'gare' || word === 'station');
  const stationsOnly = tied.filter(({ found }) => found.station);
  const rivals = asksForStation && stationsOnly.length > 0 ? stationsOnly : tied;
  const anchor = rivals.find(({ found }) => found.station)?.found ?? best.found;
  const isSplit = rivals.some(({ found }) => metresBetween(found, anchor)
    > (anchor.station && sameName(found, anchor) ? SAME_NAME_M : SAME_AREA_M));
  if (isSplit) {
    return { status: 'ambiguous', candidates: rivals.slice(0, 5).map(({ found }) => found) };
  }
  return { status: 'found', found: anchor };
}

export interface Near {
  station: Station;
  metres: number;
}

/** The stations closest to a point, nearest first, in straight line metres. */
export function nearest(point: Point, limit = 3, line?: LineId): Near[] {
  return STATIONS
    .filter((station) => !line || station.line === line)
    .map((station) => ({ station, metres: metresBetween(point, station) }))
    .sort((a, b) => a.metres - b.metres)
    .slice(0, limit);
}
