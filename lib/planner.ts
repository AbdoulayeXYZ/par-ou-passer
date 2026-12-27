// Finds the way from one place to another on the two lines: on foot to a station, one or two rides, on foot to the
// end. The answer is computed here, so the visitor's model explains a trip and never invents one.

import { metresBetween, walkingMetres, walkingMinutes } from './geo.ts';
import type { Point } from './geo.ts';
import { lineOf, nearest, search, STATIONS } from './network.ts';
import type { Found, LineId, Station } from './network.ts';
import { brtFare, brtZone, HEADWAY, SERVICE } from './service.ts';

export interface Walk {
  type: 'walk';
  from: string;
  to: string;
  metres: number;
  minutes: number;
}

/** From a place too far from both lines to walk. The planner knows no bus or taxi, so it gives the distance only. */
export interface Connect {
  type: 'connect';
  from: string;
  to: string;
  kilometres: number;
}

export interface Ride {
  type: 'ride';
  line: LineId;
  from: string;
  to: string;
  direction: string;
  stops: number;
  minutes: number;
  waitMinutes: number;
  frequency: string;
  /** In CFA francs. Known for the BRT only. */
  fare: number | null;
  stationIds: string[];
}

export type Step = Walk | Connect | Ride;

export interface Trip {
  minutes: number;
  /** Whether `minutes` leaves out a part no one can time here: the way to or from a station too far to walk. */
  partial: boolean;
  steps: Step[];
}

export type Plan =
  | { status: 'ok'; from: Found; to: Found; trip: Trip }
  | { status: 'walk'; from: Found; to: Found; metres: number; minutes: number }
  | { status: 'same'; from: Found; to: Found }
  | { status: 'unclear'; which: 'from' | 'to'; query: string; reason: 'ambiguous' | 'unknown'; candidates: Found[] };

// Straight line metres. Past WALKABLE, about 20 minutes on foot, a visitor needs a bus or a taxi to reach the station.
const WALKABLE_M = 1_200;
const TRANSFER_M = 1_200;
const SHORT_WALK_M = 900;
const SAME_SPOT_M = 150;
// The way to a far station is not timed for the visitor, but it weighs on the choice as a slow taxi would, with the
// minutes spent finding one.
const FAR_METRES_PER_MINUTE = 150;
const FAR_FIXED_MINUTES = 15;

const indexOf = (station: Station) => lineOf(station.line).stations.findIndex(({ id }) => id === station.id);

/** The stations of a ride, in the order the visitor meets them. */
export function stationsBetween(a: Station, b: Station): Station[] {
  const { stations } = lineOf(a.line);
  const [i, j] = [indexOf(a), indexOf(b)];
  return i <= j ? stations.slice(i, j + 1) : stations.slice(j, i + 1).reverse();
}

const trackMetres = (path: Station[]) => path.slice(1).reduce((sum, station, i) => sum + metresBetween(path[i], station), 0);
const LINE_METRES: Record<LineId, number> = {
  BRT: trackMetres(lineOf('BRT').stations), TER: trackMetres(lineOf('TER').stations),
};

function ride(a: Station, b: Station): Ride {
  const { stations } = lineOf(a.line);
  const path = stationsBetween(a, b);
  const goesForward = indexOf(a) < indexOf(b);
  const names = stations.map(({ name }) => name);
  const passesAirport = a.line === 'TER' && [a, b].some((station) => station.name === 'AIBD');
  const headway = passesAirport ? HEADWAY.TER_AIRPORT : HEADWAY[a.line];
  return {
    type: 'ride',
    line: a.line,
    from: a.name,
    to: b.name,
    direction: (goesForward ? stations.at(-1) as Station : stations[0]).name,
    stops: path.length - 1,
    // The operator's end to end time, shared out along the track.
    minutes: Math.max(2, Math.round((trackMetres(path) / LINE_METRES[a.line]) * SERVICE[a.line].endToEndMinutes)),
    waitMinutes: Math.round(headway / 2),
    frequency: SERVICE[a.line].frequency,
    fare: a.line === 'BRT' ? brtFare(brtZone(names, indexOf(a)), brtZone(names, indexOf(b))) : null,
    stationIds: path.map(({ id }) => id),
  };
}

interface End {
  station: Station;
  step: Walk | Connect | null;
  cost: number;
}

// The stations worth trying from one end: the closest ones of each line, on foot or not.
function ends(found: Found, toStation: boolean): End[] {
  return nearest(found, 3, 'BRT').concat(nearest(found, 3, 'TER')).map(({ station, metres }) => {
    if (found.station?.id === station.id) {
      return { station, step: null, cost: 0 };
    }
    const [from, to] = toStation ? [found.name, station.name] : [station.name, found.name];
    if (metres <= WALKABLE_M) {
      const minutes = walkingMinutes(metres);
      return { station, step: { type: 'walk', from, to, metres: walkingMetres(metres), minutes }, cost: minutes };
    }
    const kilometres = Math.round(walkingMetres(metres) / 100) / 10;
    return {
      station, step: { type: 'connect', from, to, kilometres }, cost: FAR_FIXED_MINUTES + metres / FAR_METRES_PER_MINUTE,
    };
  });
}

interface Transfer {
  a: Station;
  b: Station;
  metres: number;
}

const TRANSFERS: Transfer[] = STATIONS.flatMap((a) => STATIONS
  .filter((b) => a.line !== b.line)
  .map((b) => ({ a, b, metres: metresBetween(a, b) }))
  .filter(({ metres }) => metres <= TRANSFER_M));

const minutesOf = (step: Step) => (step.type === 'ride' ? step.minutes + step.waitMinutes : step.type === 'walk' ? step.minutes : 0);
const known = (steps: (Step | null)[]) => steps.filter((step): step is Step => step !== null);

interface Option {
  steps: Step[];
  cost: number;
}

function options(start: End, end: End): Option[] {
  if (start.station.id === end.station.id) {
    return [];
  }
  const outer = start.cost + end.cost;
  const build = (middle: Step[]): Option => ({
    steps: known([start.step, ...middle, end.step]),
    cost: outer + middle.reduce((sum, step) => sum + minutesOf(step), 0),
  });
  if (start.station.line === end.station.line) {
    return [build([ride(start.station, end.station)])];
  }
  // A change with no ride before or after it is a walk to another station, which `ends` already offers.
  return TRANSFERS
    .filter(({ a, b }) => a.line === start.station.line && b.line === end.station.line
      && a.id !== start.station.id && b.id !== end.station.id)
    .map(({ a, b, metres }) => {
      const change: Walk = {
        type: 'walk', from: a.name, to: b.name, metres: walkingMetres(metres), minutes: walkingMinutes(metres),
      };
      return build([ride(start.station, a), change, ride(b, end.station)]);
    });
}

/** The fastest trip between two known points, or the walk when the lines would not help. */
export function planBetween(from: Found, to: Found): Plan {
  const straight = metresBetween(from as Point, to as Point);
  const best = ends(from, true)
    .flatMap((start) => ends(to, false).flatMap((end) => options(start, end)))
    .sort((a, b) => a.cost - b.cost)[0];
  const onFoot = walkingMinutes(straight);
  if (straight <= SAME_SPOT_M) {
    return { status: 'same', from, to };
  }
  if (!best || straight <= SHORT_WALK_M || (straight <= WALKABLE_M && onFoot <= best.cost)) {
    return { status: 'walk', from, to, metres: walkingMetres(straight), minutes: onFoot };
  }
  return {
    status: 'ok',
    from,
    to,
    trip: {
      minutes: best.steps.reduce((sum, step) => sum + minutesOf(step), 0),
      partial: best.steps.some(({ type }) => type === 'connect'),
      steps: best.steps,
    },
  };
}

export function plan(from: string, to: string): Plan {
  const start = search(from);
  if (start.status !== 'found') {
    return { status: 'unclear', which: 'from', query: from, reason: start.status, candidates: start.candidates };
  }
  const end = search(to);
  if (end.status !== 'found') {
    return { status: 'unclear', which: 'to', query: to, reason: end.status, candidates: end.candidates };
  }
  return planBetween(start.found, end.found);
}
