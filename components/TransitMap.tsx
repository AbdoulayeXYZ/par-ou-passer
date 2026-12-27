'use client';

// The coast of Dakar and the two lines, drawn in SVG from the data. The view moves to the trip once there is one.

import { useEffect, useRef, useState } from 'react';
import coast from '../data/coast.json' with { type: 'json' };
import { LINES, STATIONS } from '../lib/network.ts';
import type { Station } from '../lib/network.ts';
import type { Plan, Ride } from '../lib/planner.ts';

type Box = [x: number, y: number, width: number, height: number];

// Degrees to map units, with longitudes shortened by the latitude of Dakar.
const SCALE = 2000;
const SQUEEZE = Math.cos((14.73 * Math.PI) / 180);
const x = (lon: number) => (lon + 17.8) * SCALE * SQUEEZE;
const y = (lat: number) => (14.95 - lat) * SCALE;
const path = (points: number[][]) => points.map(([lon, lat], i) => `${i ? 'L' : 'M'}${x(lon).toFixed(1)} ${y(lat).toFixed(1)}`).join('');

// The mainland's line enters by the north and leaves by the south: two points far to the east close it.
const [mainland, ...islands] = [...(coast as number[][][])].sort((a, b) => b.length - a.length);
const LAND = [`${path([...mainland, [-16.6, 14.4], [-16.6, 15.1]])}Z`, ...islands.map((island) => `${path(island)}Z`)];

const HOME = { west: -17.56, east: -17.03, north: 14.815, south: 14.635 };
const LABELLED = new Set([
  'brt-prefecture-de-guediawaye', 'brt-grand-medine', 'brt-papa-gueye-fall', 'ter-thiaroye', 'ter-rufisque', 'ter-diamniadio', 'ter-aibd',
]);
// A phone has room for four names.
const LABELLED_NARROW = new Set(['brt-prefecture-de-guediawaye', 'ter-dakar', 'ter-diamniadio', 'ter-aibd']);
const NARROW = 600;
// On which side of its dot a name sits, so that it stays off the lines.
type Side = 'left' | 'above' | 'below' | 'right' | 'corner' | 'under';
// The side of its dot a name prefers. Another side is taken when that one would hide a dot or a name.
const SIDE: Record<string, Side> = {
  'brt-prefecture-de-guediawaye': 'above', 'ter-thiaroye': 'under', 'ter-rufisque': 'below', 'ter-diamniadio': 'above',
  'ter-aibd': 'below', 'ter-dakar': 'below',
};
const SIDES: Side[] = ['left', 'right', 'corner', 'under', 'above', 'below'];

const FONT = 14;
const LABEL_HEIGHT = 22;
// Overpass Bold is about 0.56 em wide on average: close enough for the label's background.
const labelWidth = (text: string) => text.length * FONT * 0.56 + 12;

interface Size {
  width: number;
  height: number;
  inset: number;
}

interface Dot {
  x: number;
  y: number;
}

interface Label {
  text: string;
  dot: Dot;
  side: Side;
}

interface Placed extends Dot {
  text: string;
  width: number;
}

function placedAt({ text, dot }: Label, side: Side): Placed {
  const width = labelWidth(text);
  const dx = side === 'left' ? -width - 9 : side === 'right' || side === 'corner' ? 9 : side === 'under' ? -2 : -width / 2;
  const dy = { above: -LABEL_HEIGHT - 10, below: 11, corner: 4, under: 22, left: -LABEL_HEIGHT / 2, right: -LABEL_HEIGHT / 2 }[side];
  return { text, width, x: dot.x + dx, y: dot.y + dy };
}

// Points every few pixels along a line, to see whether a name covers it.
function alongLine(stations: Dot[]): Dot[] {
  return stations.slice(1).flatMap((end, i) => {
    const start = stations[i];
    const count = Math.ceil(Math.hypot(end.x - start.x, end.y - start.y) / 5);
    return Array.from({ length: count }, (_, k) => ({
      x: start.x + ((end.x - start.x) * k) / count, y: start.y + ((end.y - start.y) * k) / count,
    }));
  });
}

const isUnder = (label: Placed, dot: Dot, margin: number) => dot.x > label.x - margin && dot.x < label.x + label.width + margin
  && dot.y > label.y - margin && dot.y < label.y + LABEL_HEIGHT + margin;

// Puts each name, in screen pixels, on the first side where it hides no dot, line or earlier name and stays in view.
function placeLabels(labels: Label[], dots: Dot[], lines: Dot[], size: Size): Placed[] {
  const done: Placed[] = [];
  const faults = (label: Placed) => {
    const [right, bottom] = [label.x + label.width, label.y + LABEL_HEIGHT];
    const isOut = label.x < size.inset + 4 || right > size.width - 4 || label.y < 4 || bottom > size.height - 4;
    const hidden = dots.filter((dot) => isUnder(label, dot, 5));
    const cut = lines.filter((dot) => isUnder(label, dot, 3));
    const crossed = done.filter((other) => label.x < other.x + other.width + 3 && other.x < right + 3
      && label.y < other.y + LABEL_HEIGHT + 2 && other.y < bottom + 2);
    return Number(isOut) * 3 + hidden.length + cut.length * 0.1 + crossed.length * 4;
  };
  for (const label of labels) {
    const tries = [label.side, ...SIDES.filter((side) => side !== label.side)].map((side) => placedAt(label, side));
    done.push(tries.reduce((best, next) => (faults(next) < faults(best) ? next : best)));
  }
  return done;
}

function boxAround(points: { lat: number; lon: number }[], size: Size, pad: number): Box {
  const xs = points.map(({ lon }) => x(lon));
  const ys = points.map(({ lat }) => y(lat));
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // The form covers the left of a wide map, so the drawing is fitted in what remains.
  const free = { width: size.width - size.inset - pad * 2, height: size.height - pad * 2 };
  const unit = Math.max((right - left) / free.width, (bottom - top) / free.height, 0.06);
  const height = size.height * unit;
  return [
    (left + right) / 2 - (size.inset + (size.width - size.inset) / 2) * unit, (top + bottom) / 2 - height / 2, size.width * unit, height,
  ];
}

const WIDE = 900;
const FORM_WIDTH = 490;
const MOVE_MS = 600;

const byId = new Map(STATIONS.map((station) => [station.id, station]));

export function TransitMap({ plan, label }: { plan: Plan | null; label: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ width: 1200, height: 480, inset: FORM_WIDTH });
  const rides = plan?.status === 'ok' ? plan.trip.steps.filter((step): step is Ride => step.type === 'ride') : [];
  const lit = new Set(rides.flatMap((ride) => ride.stationIds));
  const ends = plan && plan.status !== 'unclear' ? [plan.from, plan.to] : [];
  const home = [{ lat: HOME.north, lon: HOME.west }, { lat: HOME.south, lon: HOME.east }];
  const shown = ends.length > 0 ? [...ends, ...[...lit].map((id) => byId.get(id) as Station)] : home;
  const target = boxAround(shown, size, ends.length > 0 ? 60 : size.width < NARROW ? 24 : 12);
  const [box, setBox] = useState<Box>(target);
  const boxNow = useRef(box);
  const key = target.map((value) => value.toFixed(1)).join(' ');

  useEffect(() => {
    const element = frame.current;
    if (!element) {
      return undefined;
    }
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height, inset: width >= WIDE ? FORM_WIDTH : 0 });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const goal = key.split(' ').map(Number) as Box;
    const start = boxNow.current;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let request = 0;
    let began = 0;
    const move = (now: number) => {
      began ||= now;
      const t = still ? 1 : Math.min(1, (now - began) / MOVE_MS);
      const eased = 1 - (1 - t) ** 3;
      const next = start.map((value, i) => value + (goal[i] - value) * eased) as Box;
      boxNow.current = next;
      setBox(next);
      if (t < 1) {
        request = requestAnimationFrame(move);
      }
    };
    request = requestAnimationFrame(move);
    return () => cancelAnimationFrame(request);
  }, [key]);

  // One screen pixel in map units: names and dots keep their size while the view moves.
  const px = box[2] / size.width;
  const isNamed = (station: Station) => (lit.size > 0
    ? rides.some(({ stationIds }) => station.id === stationIds[0] || station.id === stationIds.at(-1))
    : (size.width < NARROW ? LABELLED_NARROW : LABELLED).has(station.id));

  // The start and the end that no ride touches get their own mark.
  const offLine = ends.filter((end) => !end.station || !lit.has(end.station.id));

  const onScreen = ({ lat, lon }: { lat: number; lon: number }): Dot => ({ x: (x(lon) - box[0]) / px, y: (y(lat) - box[1]) / px });
  const marked = lit.size > 0 ? STATIONS.filter(({ id }) => lit.has(id)) : STATIONS;
  const names = placeLabels(
    [
      ...offLine.map((end): Label => ({ text: end.name, dot: onScreen(end), side: 'below' })),
      ...STATIONS.filter(isNamed).map((station): Label => ({
        text: station.name, dot: onScreen(station), side: SIDE[station.id] ?? (station.line === 'BRT' ? 'left' : 'right'),
      })),
    ],
    [...marked, ...offLine].map(onScreen),
    LINES.flatMap((line) => alongLine(line.stations.map(onScreen))),
    size,
  );

  return (
    <div className="map" ref={frame}>
      <svg viewBox={box.join(' ')} preserveAspectRatio="xMidYMid slice" role="img" aria-label={label}>
        {LAND.map((d) => <path key={d.slice(0, 24)} d={d} className="land" />)}
        {LINES.map((line) => (
          <g key={line.id} className={`line line-${line.id.toLowerCase()}${lit.size > 0 ? ' dim' : ''}`}>
            <path d={path(line.stations.map(({ lon, lat }) => [lon, lat]))} />
          </g>
        ))}
        {rides.map((ride) => (
          <g key={`${ride.line}${ride.from}`} className={`line line-${ride.line.toLowerCase()}`}>
            <path d={path(ride.stationIds.map((id) => byId.get(id) as Station).map(({ lon, lat }) => [lon, lat]))} />
          </g>
        ))}
        {names.map((name) => (
          <g key={`${name.text}${name.x < 0}`} className="label"
            transform={`translate(${box[0] + name.x * px} ${box[1] + name.y * px}) scale(${px})`}>
            <rect width={name.width} height={LABEL_HEIGHT} rx={5} />
            <text x={name.width / 2} y={16} fontSize={FONT} textAnchor="middle">{name.text}</text>
          </g>
        ))}
        {STATIONS.map((station) => {
          const isLit = lit.has(station.id);
          const named = isNamed(station);
          return (
            <circle key={station.id} cx={x(station.lon)} cy={y(station.lat)} r={(named ? 5.5 : isLit ? 4 : 2.6) * px}
              className={`stop stop-${station.line.toLowerCase()}${lit.size > 0 && !isLit ? ' dim' : ''}`}>
              <title>{`${station.name} (${station.line})`}</title>
            </circle>
          );
        })}
        {offLine.map((end) => (
          <circle key={end.name} className="place" cx={x(end.lon)} cy={y(end.lat)} r={6 * px} />
        ))}
      </svg>
    </div>
  );
}
