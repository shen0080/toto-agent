/* Counts visits for the owner's page: adds one to today's number for this page in the database, with nothing about who opened it.
   For a new visit it also adds one to the country the connection is in, which Cloudflare tells the browser (cloudflare/mcp.js), as in games.js.
   A visit starts when this browser comes back after 30 minutes or more. Only the live site counts, and never the owner, a moderator or an automated test.
   Some pages have no config.js, so the address and the public key are here too. */
{
  const url = 'https://jhmzlsohbsyhvolkijru.supabase.co', key = 'sb_publishable_GnmvuIl_C5NTN7xB1ydjpg_9qhDct76', AWAY = 30 * 6e4;
  const page = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '');
  const staff = () => ['toto-member-info', 'toto-member-info-4d'].some(k => { try { return !!JSON.parse(localStorage.getItem(k))?.staff; } catch { return false; } });
  if (/^(www\.)?tiobehpio\.com$/.test(location.hostname) && !navigator.webdriver && page !== 'owner' && !staff()) {
    let fresh; try { const last = +localStorage.getItem('toto-visit'); fresh = !(Date.now() - last < AWAY); localStorage.setItem('toto-visit', Date.now()); }
    catch { fresh = !document.referrer.startsWith(location.origin); }                // a browser that keeps nothing
    const add = (what, ask) => fetch(`${url}/rest/v1/rpc/${what}`, {method: 'POST', keepalive: true, headers: {apikey: key, 'Content-Type': 'application/json'}, body: JSON.stringify(ask)}).catch(() => {});
    add('count_visit', {p_page: page, p_new: fresh});
    if (fresh) fetch('https://mcp.tiobehpio.com/where', {signal: AbortSignal.timeout(8000)}).then(r => r.json()).then(({country}) => { if (/^[A-Z][A-Z0-9]$/.test(country)) add('count_country', {p_country: country}); }).catch(() => {});      // without an answer the visit shows as not known
  }
}
