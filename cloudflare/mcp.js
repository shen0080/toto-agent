// The Cloudflare Worker behind https://mcp.tiobehpio.com: it passes each request on to the connector in supabase/functions/mcp.
// It has no keys and keeps nothing. If the connector ever moves, change CONNECTOR here and nobody has to add it again.
const CONNECTOR = 'https://jhmzlsohbsyhvolkijru.supabase.co/functions/v1/mcp';
const PATHS = {'/': '', '/mcp': '', '/member': '/member', '/.well-known/oauth-protected-resource/member': '/member/metadata'};   // the last tells agents where to log in

export default {
  async fetch(request) {
    const page = new URL(request.url).pathname.replace(/(.)\/$/, '$1');
    // The site asks which country a visitor is in, to open that country's games first (site/games.js). Cloudflare knows it from the connection.
    // Only the two letters go back. Nothing is kept, and nothing is passed on.
    if (page === '/where') return Response.json({country: request.cf?.country ?? null}, {headers: {'access-control-allow-origin': '*', 'cache-control': 'no-store'}});
    const path = PATHS[page];
    if (path === undefined) return new Response('Not found\n', {status: 404});                            // also how agents learn that /mcp needs no login
    const headers = new Headers(request.headers);
    for (const h of path ? ['host', 'cookie'] : ['host', 'cookie', 'authorization']) headers.delete(h);    // only the member address gets the agent's token
    headers.set('x-mcp-caller', request.headers.get('cf-connecting-ip') ?? '');                          // for the limit on each caller
    return fetch(CONNECTOR + path, {method: request.method, headers, body: request.body, redirect: 'manual'});
  },
};
