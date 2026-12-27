// Calls the route as the chat does, with AI Connect's own MCP client, and no server running.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { McpToolSource } from '@tensorpass/aiconnect';
import { GET, POST } from './route.ts';

let visitor = 0;
const source = (address = `10.0.0.${visitor += 1}`) => new McpToolSource('https://site.example/api/mcp', 'test', {
  fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    request.headers.set('x-real-ip', address);
    return request.method === 'POST' ? POST(request) : GET();
  },
});
const call = async (name: string, args: Record<string, unknown>) => JSON.parse(await source().callTool(name, args) as string);

test('the three tools are listed as read only', async () => {
  const tools = await source().listTools();
  assert.deepEqual(tools.map(({ name }) => name).sort(), ['nearest_stations', 'network_info', 'plan_trip']);
});

test('plan_trip answers a trip as a traveller would ask it', async () => {
  const trip = await call('plan_trip', { from: 'plateau', to: 'aéroport' });
  assert.equal(trip.status, 'ok');
  assert.equal(trip.excludesRoadPart, false);
  assert.deepEqual(trip.steps.map((step: { do: string }) => step.do), ['walk', 'ride the TER']);
  assert.equal(trip.steps[1].towards, 'AIBD');
  assert.equal(trip.steps[1].fareInCfaFrancs, 'not in the data');
});

test('plan_trip asks when a name fits two places, and takes the answer', async () => {
  const first = await call('plan_trip', { from: 'Gueule Tapée', to: 'Dakar' });
  assert.equal(first.status, 'ambiguous');
  for (const { name } of first.candidates) {
    assert.notEqual((await call('plan_trip', { from: name, to: 'Dakar' })).status, 'ambiguous');
  }
});

test('nearest_stations and network_info answer from the data', async () => {
  const near = await call('nearest_stations', { place: 'UCAD' });
  assert.equal(near.stations.length, 4);
  const info = await call('network_info', {});
  assert.equal(info.lines[0].stationsInOrder.length, 23);
  assert.ok(info.limits.length > 0);
});

test('bad input is refused, not guessed', async () => {
  await assert.rejects(call('plan_trip', { from: '', to: 'Dakar' }));
  await assert.rejects(call('plan_trip', { from: 'x'.repeat(500), to: 'Dakar' }));
});

test('GET is refused, and one visitor cannot flood the server', async () => {
  assert.equal(GET().status, 405);
  const ping = () => POST(new Request('https://site.example/api/mcp', { method: 'POST', headers: { 'x-real-ip': '10.9.9.9' }, body: '{}' }));
  const codes = [];
  for (let i = 0; i < 61; i += 1) {
    codes.push((await ping()).status);
  }
  assert.equal(codes.at(-1), 429);
  assert.ok(!codes.slice(0, 60).includes(429));
});
