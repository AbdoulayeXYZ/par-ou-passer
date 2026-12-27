// The site's MCP server, on the site's own origin. It follows the pattern of AI Connect's Next.js example: stateless,
// one server and one transport per request, a limit per visitor and a cap on the body.

import {
  WebStandardStreamableHTTPServerTransport,
} from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { createRateLimit, tooManyRequests, visitorAddress } from '../../../lib/rateLimit.mjs';
import { transitServer } from '../../../lib/tools.ts';

const MAX_BODY_BYTES = 16_384;
// The counts live in this process. On a host that runs several copies the real limit is a little higher, which is
// fine for tools that only read public data.
const rateLimit = createRateLimit({ limit: 60, windowMs: 60_000 });
// next.config.ts sets it for the host.
const VISITOR_ADDRESS_HEADER = process.env.VISITOR_ADDRESS_HEADER ?? 'x-real-ip';

export async function POST(request: Request): Promise<Response> {
  const allowed = rateLimit(visitorAddress(request.headers, VISITOR_ADDRESS_HEADER));
  if (!allowed.ok) {
    return tooManyRequests(allowed.retryAfterSeconds);
  }
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    maxRequestBodySize: MAX_BODY_BYTES,
  });
  await transitServer().connect(transport);
  return transport.handleRequest(request);
}

const methodNotAllowed = () => Response.json({ error: 'Method not allowed' }, { status: 405, headers: { Allow: 'POST' } });

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
