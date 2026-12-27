'use client';

// The page's one client component. It holds the trip, whoever asked for it: the form, or the visitor's AI through the
// chat. When the AI calls plan_trip, the same trip lights up on the map.

import { useMemo, useState } from 'react';
import { AiConnect, McpToolSource } from '@tensorpass/aiconnect';
import type { ToolSource } from '@tensorpass/aiconnect';
import { AiChatInline, AiConnectProvider } from '@tensorpass/aiconnect-react';
import '@tensorpass/aiconnect-react/styles.css';
import { chatPolicy } from '../lib/chatPolicy.ts';
import { COPY } from '../lib/copy.ts';
import type { Lang } from '../lib/copy.ts';
import { plan } from '../lib/planner.ts';
import type { Plan } from '../lib/planner.ts';
import { TransitMap } from './TransitMap.tsx';
import { TripForm } from './TripForm.tsx';
import { TripSteps } from './TripSteps.tsx';

const SOURCE_URL = process.env.NEXT_PUBLIC_SOURCE_URL;

const createClient = () => new AiConnect({
  siteKey: process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY, signInCallback: '/aiconnect/callback',
});

// The site's tools, with one addition: the page hears about each trip the model plans.
function withTrips(tools: ToolSource, onTrip: (from: string, to: string) => void): ToolSource {
  return {
    listTools: (options) => tools.listTools(options),
    resume: tools.resume?.bind(tools),
    callTool: async (name, args, options) => {
      const result = await tools.callTool(name, args, options);
      if (name === 'plan_trip' && typeof args.from === 'string' && typeof args.to === 'string') {
        onTrip(args.from, args.to);
      }
      return result;
    },
  };
}

export function Explorer({ lang }: { lang: Lang }) {
  const copy = COPY[lang];
  const [client] = useState(createClient);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [trip, setTrip] = useState<Plan | null>(null);

  const show = (start: string, end: string) => {
    setFrom(start);
    setTo(end);
    setTrip(plan(start, end));
  };
  const tools = useMemo(() => withTrips(new McpToolSource('/api/mcp', 'Dakar BRT and TER'), show), []);

  return (
    <AiConnectProvider client={client} locale={lang}>
      <section className="hero">
        <TransitMap plan={trip} label={copy.mapLabel} />
        <div className="hero-panel">
          <h1>{copy.title}</h1>
          <p className="lead">{copy.lead}</p>
          <TripForm copy={copy} from={from} to={to} onSubmit={() => show(from, to)}
            onChange={(start, end) => { setFrom(start); setTo(end); }} />
        </div>
      </section>
      <div className={trip ? 'below' : 'below alone'}>
        {trip && (
          <section className="trip" aria-labelledby="trip-title">
            <h2 id="trip-title">{copy.tripTitle}</h2>
            <TripSteps plan={trip} copy={copy}
              onPick={(which, name) => (which === 'from' ? show(name, to) : show(from, name))} />
          </section>
        )}
        <section className="chat">
          <AiChatInline tools={tools} system={chatPolicy.instructions} guards={chatPolicy} title={copy.chatTitle}
            intro={copy.chatIntro} placeholder={copy.chatPlaceholder} suggestions={copy.suggestions}
            toolLabels={copy.toolLabels} credit />
        </section>
      </div>
      <footer>
        <p>{copy.limits}</p>
        <p>{copy.credit}</p>
        <p>
          {copy.madeBy}
          {SOURCE_URL && <a href={SOURCE_URL}>{copy.code}</a>}
        </p>
      </footer>
    </AiConnectProvider>
  );
}
