/* A new Singapore result on the home page before the site has scored it. The after-draw update brings the checked result, the scores and the next picks;
   until then this reads one public copy (github.com/darrentan90/hobeh-draws, which GitHub keeps for up to 5 minutes) once a minute while the page is in view.
   It is only shown, marked as not double-checked, and never scored.
   Live.watch('toto' | '4d', next, show)   next: the draw the site is waiting for, {draw, date}. show(result) is called once. Live.stop() when another game is chosen. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Live = make(); })(typeof self !== 'undefined' ? self : this, () => {
  const FROM = 'https://raw.githubusercontent.com/darrentan90/hobeh-draws/HEAD/latest.json', EVERY = 6e4;
  const opens = next => +new Date(next.date + 'T18:30:00+08:00');
  /* The awaited draw in the file, or null if it isn't there yet or doesn't look right. */
  function find(side, next, file) {
    const r = (file[side === '4d' ? 'fourD' : 'toto'] || []).find(x => x.draw_no === +next.draw && x.draw_date === next.date); if (!r) return null;
    if (side === '4d') return [r.first, r.second, r.third].every(x => /^\d{4}$/.test(x)) ? {draw: r.draw_no, date: r.draw_date, first: r.first, second: r.second, third: r.third} : null;
    const win = [...(r.numbers || [])].sort((a, b) => a - b), all = [...win, r.additional];
    return win.length === 6 && new Set(all).size === 7 && all.every(x => Number.isInteger(x) && x > 0 && x < 50) ? {draw: r.draw_no, date: r.draw_date, win, extra: r.additional} : null;
  }
  let timer = 0;
  const stop = () => { clearInterval(timer); timer = 0; };
  function watch(side, next, show) {
    stop(); if (!next) return;
    let busy = false, last = 0;
    const look = async () => {
      if (busy || document.hidden || Date.now() < opens(next) || Date.now() - last < EVERY - 5e3) return;
      busy = true; last = Date.now(); const mine = timer;
      try { const r = await fetch(FROM, {cache: 'no-cache'}); if (!r.ok) throw Error(r.status); const got = find(side, next, await r.json()); if (got && mine === timer) { stop(); show(got); } }
      catch (e) { console.error(e); } finally { busy = false; }
    };
    timer = setInterval(look, 5e3); look();                          // every 5 seconds it only checks the clock and whether the page is in view
  }
  return {watch, stop, find, opens};
});
