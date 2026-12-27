// Distances and text matching. No framework code, so the tests run in plain Node.

export interface Point {
  lat: number;
  lon: number;
}

const EARTH_RADIUS_M = 6_371_000;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Straight line distance in metres. */
export function metresBetween(a: Point, b: Point): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

// Streets are never straight. 1.3 is a usual detour factor for a dense city, and 4.5 km/h an ordinary walking pace.
const DETOUR = 1.3;
const WALK_METRES_PER_MINUTE = 75;

export const walkingMetres = (straight: number) => Math.round((straight * DETOUR) / 10) * 10;
export const walkingMinutes = (straight: number) => Math.max(1, Math.round((straight * DETOUR) / WALK_METRES_PER_MINUTE));

/** "Préfecture de Guédiawaye" -> "prefecture de guediawaye" */
export function plain(text: string): string {
  return text
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Words that say what a place is, not which one. "la gare de Thiaroye" and "Thiaroye" are the same request.
const FILLER = new Set([
  'a', 'au', 'aux', 'the', 'de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'gare', 'station', 'arret', 'quartier', 'stop', 'to', 'from', 'brt', 'ter',
]);

export function keywords(text: string): string[] {
  const words = plain(text).split(' ').filter(Boolean);
  const kept = words.filter((word) => !FILLER.has(word));
  return kept.length > 0 ? kept : words;
}

/** Edit distance, stopped at `max` + 1: people type Guediawaye, Gediawaye and Guédiawaye for one town. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) {
    return max + 1;
  }
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    if (Math.min(...row) > max) {
      return max + 1;
    }
    previous = row;
  }
  return previous[b.length];
}
