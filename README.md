# Par où passer ? (Which way?)

**Live: [par-ou-passer.netlify.app](https://par-ou-passer.netlify.app)**, also [in English](https://par-ou-passer.netlify.app/en)

A trip guide for Dakar's two rapid lines: the BRT, and the TER, the train that reached the airport in September 2026.
You type two places, or you ask in your own words. The answers run on the visitor's own AI account, through
[AI Connect](https://github.com/tensorpass/aiconnect), and read the site's own MCP server.

![A trip from Pikine to Sacré-Cœur, on the map and step by step](docs/trip.png)

## The idea

People in Dakar say "I'm in Médina and I'm going to Diamniadio". They do not say station names. So the model should
understand the sentence, and the site should compute the trip. The model never guesses a station, a time or a fare: it
calls a tool, and explains what comes back.

When the visitor's AI plans a trip, the same trip lights up on the map. `components/Explorer.tsx` wraps the chat's tool
source for that, in about fifteen lines.

## The tools

| Tool | What it answers |
| --- | --- |
| `plan_trip` | The way between two places: walks, rides with their direction and stops, and the parts that need a bus or a taxi |
| `nearest_stations` | The four stations closest to a neighbourhood, a landmark or a station |
| `network_info` | Stations in order, hours, frequency, BRT fares, sources, and what the data does not cover |

Three choices behind them:

- **Names as people write them.** "gediawaye", "UCAD" and "the airport" all work.
- **A question rather than a wrong answer.** Gueule Tapée is a BRT station in Guédiawaye and a neighbourhood near the
  centre, 12 km apart. The tool returns both, and the model asks.
- **Limits inside the answer.** A trip that needs a taxi says that its time leaves that part out.

## Run it

Node.js 22.18 or later.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The form works at once. The chat needs an AI account: AI Wallet in the browser, or a sign in
to OpenRouter. With a TensorPass site key, each visitor also gets three free answers a day without an account.

```bash
npm test          # search, trips, and the MCP route called with AI Connect's own client
npm run typecheck
```

## Put it online

1. Import the repository in Netlify or Vercel, or run `npm run build && npm start` on a server that sets `X-Real-IP`.
2. Create the site key: `npx @tensorpass/aiconnect site-key <your domain>`.
3. Set `NEXT_PUBLIC_TENSORPASS_SITE_KEY` and deploy again. The page and `/.well-known/tensorpass-site.txt` both read it.

## The data

- Stations, neighbourhoods and coast: © OpenStreetMap contributors, ODbL. `npm run data` downloads them again.
- Hours, frequency and fares: `lib/service.ts`, each with its source and date.
- Times are estimates: the operator's end to end time, shared out along the track, plus half the interval as a wait.

What is missing: city buses (Dakar Dem Dikk, AFTU), TER fares and live times. The press says that line B1 serves 21 of
the BRT's 23 stations without naming the other two, so the site tells visitors to check.

## Credits

Made by Abdoulaye Niasse in Dakar, with Claude as a coding agent. Independent, not affiliated with SunuBRT or the TER.
Code under the Apache License 2.0; see [NOTICE](NOTICE) for the data and the font.
