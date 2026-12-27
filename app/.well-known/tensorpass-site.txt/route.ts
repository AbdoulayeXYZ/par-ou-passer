// States the site key on the domain, which is how TensorPass knows that the domain and the key belong together.
// Setting NEXT_PUBLIC_TENSORPASS_SITE_KEY is the only step: the chat and this file both read it.

export const dynamic = 'force-static';

export function GET(): Response {
  const key = process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY;
  return key
    ? new Response(`tensorpass-key=${key}\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } })
    : new Response('No site key is set.\n', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
