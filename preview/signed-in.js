/* PREVIEW ONLY. Opens every page already logged in as the made-up member of config.js, with a made-up 八字. Load it right after side.js.
   Never copied into site/. Where the page may not store anything, a stand-in keeps it going. */
{
  let store; try { store = window.localStorage; store.setItem('toto-preview', '1'); store.removeItem('toto-preview'); } catch { store = null; }
  if (!store) {
    const kept = new Map(); store = {getItem: k => kept.has(k) ? kept.get(k) : null, setItem: (k, v) => { kept.set(k, String(v)); }, removeItem: k => { kept.delete(k); }};
    try { Object.defineProperty(window, 'localStorage', {value: store, configurable: true}); } catch {}
  }
  if (!store.getItem('toto-preview-seen')) { store.setItem('toto-preview-seen', '1'); store.setItem('toto-member', 'SampleMei'); if (!store.getItem('toto-sample-bazi')) store.setItem('toto-sample-bazi', '[[12,33,45,6],null]'); }
}
