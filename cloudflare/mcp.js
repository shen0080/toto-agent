// The Cloudflare Worker behind https://mcp.tiobehpio.com: it passes each request on to the connector in supabase/functions/mcp.
// It has no keys and keeps nothing. If the connector ever moves, change CONNECTOR here and nobody has to add it again.
const CONNECTOR = 'https://jhmzlsohbsyhvolkijru.supabase.co/functions/v1/mcp';

export default {
  async fetch(request) {
    const {pathname} = new URL(request.url);
    if (!['/', '/mcp', '/mcp/'].includes(pathname)) return new Response('Not found\n', {status: 404});   // also how agents learn that no login is needed
    const headers = new Headers(request.headers);
    for (const h of ['host', 'cookie', 'authorization']) headers.delete(h);                                // the connector needs none of them
    headers.set('x-mcp-caller', request.headers.get('cf-connecting-ip') ?? '');                          // for the limit on each caller
    return fetch(CONNECTOR, {method: request.method, headers, body: request.body, redirect: 'manual'});
  },
};
