// What the map does not hold: speeds, frequencies and fares, each with the page and the date it was read from. One
// place to correct them when the operators change them.

import type { LineId } from './network.ts';

export interface Service {
  line: LineId;
  /** Minutes from one end to the other, as the operator announces them. */
  endToEndMinutes: number;
  hours: string | null;
  frequency: string;
  sources: { url: string; date: string }[];
}

export const SERVICE: Record<LineId, Service> = {
  BRT: {
    line: 'BRT',
    endToEndMinutes: 45,
    hours: '6 h à 21 h, tous les jours',
    frequency: 'toutes les 6 min du lundi au samedi ; le dimanche et les jours fériés, 10 min jusqu’à 11 h puis 7 min',
    sources: [
      { url: 'https://au-senegal.com/brt-dakar-lignes-stations-tarifs-et-comment-l-utiliser,18546.html', date: '2026-09-29' },
      { url: 'https://sunubrt.sn/app/uploads/2024/08/sunubrt-guide-du-voyageur-vf.pdf', date: '2024-08' },
    ],
  },
  TER: {
    line: 'TER',
    endToEndMinutes: 55,
    hours: null,
    frequency: 'toutes les 8 min entre Dakar et Diamniadio, toutes les 24 min entre Diamniadio et l’aéroport',
    sources: [
      { url: 'https://www.dakaractu.com/TER-la-desserte-de-l-AIBD-officiellement-mise-en-service_a276475.html', date: '2026-09-28' },
      { url: 'https://senego.com/ter-la-desserte-de-laibd-officiellement-mise-en-service_2007129.html', date: '2026-09-28' },
    ],
  },
};

/** Minutes between two departures, for the average wait. */
export const HEADWAY = { BRT: 6, TER: 8, TER_AIRPORT: 24 };

// The three fare zones of the BRT, going from Guédiawaye to the centre: Préfecture de Guédiawaye to Parcelles,
// Croisement 22 to Khar Yalla, Liberté 6 to Papa Gueye Fall.
const FARE_ONE_ZONE = 400;
const FARE_MORE_ZONES = 500;

/** The fare zone of a BRT station, from its place in the line and the names of the line's stations in order. */
export function brtZone(names: string[], index: number): 1 | 2 | 3 {
  if (index <= names.indexOf('Parcelles')) {
    return 3;
  }
  return index <= names.indexOf('Khar Yalla') ? 2 : 1;
}

export const brtFare = (zoneA: number, zoneB: number) => (zoneA === zoneB ? FARE_ONE_ZONE : FARE_MORE_ZONES);
