// The site's MCP tools: three questions a traveller asks, answered from the planner. Each answer is JSON the model
// reads, with the limits of the data stated inside it, so the model cannot miss them.

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { checkToolResult } from '@tensorpass/aiconnect/guards';
import { z } from 'zod';
import { chatPolicy } from './chatPolicy.ts';
import { walkingMetres, walkingMinutes } from './geo.ts';
import { labelOf, LINES, nearest, search, SOURCE } from './network.ts';
import type { Found } from './network.ts';
import { plan } from './planner.ts';
import type { Plan, Step } from './planner.ts';
import { SERVICE } from './service.ts';

const READ_ONLY = { readOnlyHint: true, openWorldHint: false };
const LONGEST_NAME = 80;
const placeName = z.string().trim().min(1).max(LONGEST_NAME);

const brief = (found: Found) => ({ name: labelOf(found), kind: found.kind });

const unclear = (query: string, reason: 'ambiguous' | 'unknown', candidates: Found[]) => ({
  status: reason,
  query,
  candidates: candidates.map(brief),
  next: reason === 'ambiguous'
    ? 'Ask the visitor which candidate they mean, then call again with its name.'
    : 'This place is not in the data. Ask for a neighbourhood, a landmark or a station nearby.',
});

function stepFor(step: Step) {
  if (step.type === 'walk') {
    return { do: 'walk', from: step.from, to: step.to, metres: step.metres, aboutMinutes: step.minutes };
  }
  if (step.type === 'connect') {
    return { do: 'take a bus or a taxi', from: step.from, to: step.to, aboutKilometres: step.kilometres };
  }
  return {
    do: `ride the ${step.line}`,
    from: step.from,
    to: step.to,
    towards: step.direction,
    stops: step.stops,
    aboutMinutes: step.minutes,
    averageWaitMinutes: step.waitMinutes,
    fareInCfaFrancs: step.fare ?? 'not in the data',
  };
}

export function tripAnswer(result: Plan) {
  if (result.status === 'unclear') {
    return { place: result.which, ...unclear(result.query, result.reason, result.candidates) };
  }
  const ends = { from: brief(result.from), to: brief(result.to) };
  if (result.status === 'same') {
    return { status: 'same place', ...ends };
  }
  if (result.status === 'walk') {
    return { status: 'walk', ...ends, metres: result.metres, aboutMinutes: result.minutes };
  }
  return {
    status: 'ok',
    ...ends,
    aboutMinutes: result.trip.minutes,
    excludesRoadPart: result.trip.partial,
    steps: result.trip.steps.map(stepFor),
  };
}

export function nearestAnswer(place: string) {
  const result = search(place);
  if (result.status !== 'found') {
    return unclear(place, result.status, result.candidates);
  }
  return {
    status: 'ok',
    place: brief(result.found),
    stations: nearest(result.found, 4).map(({ station, metres }) => ({
      name: station.name, line: station.line, metres: walkingMetres(metres), aboutMinutesOnFoot: walkingMinutes(metres),
    })),
  };
}

export function networkAnswer() {
  return {
    lines: LINES.map(({ id, name, stations }) => ({
      line: id,
      name,
      stationsInOrder: stations.map((station) => station.name),
      hours: SERVICE[id].hours ?? 'not in the data',
      frequency: SERVICE[id].frequency,
      endToEndMinutes: SERVICE[id].endToEndMinutes,
      sources: SERVICE[id].sources.map(({ url, date }) => `${url} (${date})`),
    })),
    brtFares: '400 CFA francs within one of the three zones, 500 across zones',
    limits: [
      'The BRT has 23 stations. The press says line B1 serves 21 of them, without naming the two others: advise a check on the SunuBRT app for a small station.',
      'TER fares, live times and the city buses (Dakar Dem Dikk, AFTU) are not in the data.',
    ],
    map: SOURCE.data,
  };
}

const answer = (value: unknown) => {
  const text = JSON.stringify(value);
  // The same guard the chat runs under: a result that breaks the policy never leaves the server.
  return checkToolResult(text, { scope: chatPolicy.scope }).ok
    ? { content: [{ type: 'text' as const, text }] }
    : { content: [{ type: 'text' as const, text: 'This result is not available.' }], isError: true };
};

export function transitServer(): McpServer {
  const server = new McpServer({ name: 'dakar-brt-ter', title: 'Dakar BRT and TER', version: '0.1.0' });

  server.registerTool('plan_trip', {
    title: 'Plan a trip in Dakar',
    description: 'Find the way between two places in the Dakar region on the BRT and the TER. Returns the steps in '
      + 'order: walks, rides with their direction and number of stops, and the parts that need a bus or a taxi. '
      + 'Takes neighbourhoods, landmarks and stations as people write them, such as "Guediawaye", "UCAD" or '
      + '"aéroport". Returns candidates when a name fits two places.',
    inputSchema: {
      from: placeName.describe('Where the visitor starts, in their own words.'),
      to: placeName.describe('Where the visitor goes, in their own words.'),
    },
    annotations: READ_ONLY,
  }, async ({ from, to }) => answer(tripAnswer(plan(from, to))));

  server.registerTool('nearest_stations', {
    title: 'Stations near a place',
    description: 'List the four BRT and TER stations closest to a neighbourhood, a landmark or a station of the Dakar '
      + 'region, with the walking distance.',
    inputSchema: { place: placeName.describe('The place, in the visitor\'s own words.') },
    annotations: READ_ONLY,
  }, async ({ place }) => answer(nearestAnswer(place)));

  server.registerTool('network_info', {
    title: 'Lines, hours and fares',
    description: 'Give both lines with their stations in order, hours, frequency, BRT fares, sources and what the '
      + 'data does not cover.',
    inputSchema: {},
    annotations: READ_ONLY,
  }, async () => answer(networkAnswer()));

  return server;
}
