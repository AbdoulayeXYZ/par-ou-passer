// Builds data/network.json and data/coast.json from OpenStreetMap, through the Overpass API.
//
//   node scripts/import-osm.mjs                 downloads, then builds
//   node scripts/import-osm.mjs --from ./cache  builds from saved answers (lines.json, places.json, coast.json)
//
// OpenStreetMap data is © OpenStreetMap contributors, under the ODbL.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { metresBetween } from '../lib/geo.ts';
import {
  AIRPORT_ALIASES, BRT, LANDMARKS, PLACE_ALIASES, RENAMED, SKIPPED_PLACES, TER,
} from './stations.mjs';

const OVERPASS = 'https://overpass.private.coffee/api/interpreter';
const BOX = '14.58,-17.56,14.90,-17.02';

const QUERIES = {
  lines: `[out:json][timeout:120];relation(id:${BRT.relations.concat(TER.relations).join(',')});out body;node(r);out body;`,
  places: `[out:json][timeout:120][bbox:${BOX}];(
    node["place"~"^(city|town|suburb|quarter|neighbourhood|village|island)$"]["name"];
    nwr["amenity"~"^(university|hospital|marketplace|ferry_terminal)$"]["name"];
    nwr["aeroway"="aerodrome"]["name"]; nwr["leisure"="stadium"]["name"]; nwr["tourism"="museum"]["name"];
    nwr["shop"="mall"]["name"]; nwr["historic"~"^(monument|memorial)$"]["name"];);out center tags;`,
  coast: `[out:json][timeout:120][bbox:${BOX}];way["natural"="coastline"];out geom;`,
};

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function download(name) {
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const answer = await fetch(OVERPASS, {
      method: 'POST',
      headers: { 'user-agent': 'par-ou-passer/0.1 (open source demo)' },
      body: new URLSearchParams({ data: QUERIES[name] }),
    });
    // A busy server answers with an HTML page and status 200 or 504, so the body decides.
    const body = await answer.text();
    if (body.startsWith('{')) {
      return JSON.parse(body);
    }
    console.log(`${name}: server busy, attempt ${attempt}`);
    await wait(20_000);
  }
  throw new Error(`Overpass gave no data for ${name}`);
}

const from = process.argv.includes('--from') ? process.argv[process.argv.indexOf('--from') + 1] : null;
const load = async (name) => (from ? JSON.parse(await readFile(`${from}/${name}.json`, 'utf8')) : download(name));

const round = (value) => Math.round(value * 1e5) / 1e5;
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const slug = (text) => text.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Each direction has its own platform, a few metres apart: a station sits at the mean of all of them.
function stationsOf(line, elements) {
  const nodes = new Map(elements.filter((e) => e.type === 'node').map((e) => [e.id, e]));
  const members = elements
    .filter((e) => e.type === 'relation' && line.relations.includes(e.id))
    .flatMap((relation) => relation.members)
    .filter((member) => member.type === 'node')
    .map((member) => nodes.get(member.ref))
    .filter(Boolean);
  return line.stations.map(({ name, osm = [name], aliases = [] }) => {
    const found = members.filter((node) => osm.includes(node.tags?.name));
    if (found.length === 0) {
      throw new Error(`No node named ${osm.join(' or ')} on ${line.id}`);
    }
    return {
      id: `${line.id.toLowerCase()}-${slug(name)}`,
      name,
      line: line.id,
      lat: round(mean(found.map((node) => node.lat))),
      lon: round(mean(found.map((node) => node.lon))),
      aliases,
    };
  });
}

const KINDS = { city: 'ville', town: 'ville', suburb: 'quartier', quarter: 'quartier', neighbourhood: 'quartier', village: 'village', island: 'île' };

// A village far from both lines has no use here, and its name could answer in place of a neighbourhood's.
const VILLAGE_LIMIT_M = 6_000;
// The map holds some neighbourhoods twice, as a point and as an area.
const SAME_PLACE_M = 1_500;

function placesOf(elements, stations) {
  const places = [];
  for (const element of elements) {
    const { tags = {} } = element;
    const point = element.center ?? element;
    const landmark = LANDMARKS.find((item) => item.osm.includes(tags.name));
    const kind = landmark?.kind ?? KINDS[tags.place];
    if (!kind || SKIPPED_PLACES.has(tags.name) || (landmark && tags.place)) {
      continue;
    }
    const name = landmark?.name ?? RENAMED[tags.name] ?? tags.name;
    const isFar = Math.min(...stations.map((station) => metresBetween(point, station))) > VILLAGE_LIMIT_M;
    const isKnown = places.some((place) => place.name === name && (landmark || metresBetween(place, point) < SAME_PLACE_M));
    if ((kind === 'village' && isFar) || isKnown) {
      continue;
    }
    places.push({
      name, kind, lat: round(point.lat), lon: round(point.lon), aliases: landmark?.aliases ?? PLACE_ALIASES[name] ?? [],
    });
  }
  return places.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

// The coast: the ways joined end to end, then thinned with Douglas and Peucker to about 40 metres.
function joined(ways) {
  const lines = ways.map((way) => way.geometry.map(({ lon, lat }) => [lon, lat]));
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  for (let changed = true; changed;) {
    changed = false;
    outer: for (let i = 0; i < lines.length; i += 1) {
      for (let j = 0; j < lines.length; j += 1) {
        if (i !== j && same(lines[i].at(-1), lines[j][0])) {
          lines[i] = lines[i].concat(lines[j].slice(1));
          lines.splice(j, 1);
          changed = true;
          break outer;
        }
      }
    }
  }
  return lines;
}

function thinned(line, tolerance) {
  if (line.length < 3) {
    return line;
  }
  const [a, b] = [line[0], line.at(-1)];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0;
  let index = 0;
  line.forEach((p, i) => {
    const distance = length === 0
      ? Math.hypot(p[0] - a[0], p[1] - a[1])
      : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / length;
    if (distance > far) {
      far = distance;
      index = i;
    }
  });
  if (far <= tolerance) {
    return [a, b];
  }
  return thinned(line.slice(0, index + 1), tolerance).slice(0, -1).concat(thinned(line.slice(index), tolerance));
}

const [lines, places, coast] = [await load('lines'), await load('places'), await load('coast')];

const builtLines = [BRT, TER].map((line) => ({ id: line.id, name: line.name, stations: stationsOf(line, lines.elements) }));
const network = {
  source: {
    data: '© OpenStreetMap contributors, ODbL',
    snapshot: lines.osm3s?.timestamp_osm_base ?? null,
  },
  lines: builtLines,
  places: placesOf(places.elements, builtLines.flatMap((line) => line.stations)),
};
network.lines.find((line) => line.id === 'TER').stations.at(-1).aliases = AIRPORT_ALIASES;

await mkdir('data', { recursive: true });
await writeFile('data/network.json', `${JSON.stringify(network, null, 1)}\n`);
await writeFile('data/coast.json', `${JSON.stringify(joined(coast.elements)
  .map((line) => thinned(line, 0.0004).map(([lon, lat]) => [round(lon), round(lat)]))
  .filter((line) => line.length > 2))}\n`);
console.log(network.lines.map((line) => `${line.id}: ${line.stations.length} stations`).join(', '), `, ${network.places.length} places`);
