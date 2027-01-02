/* A new Singapore result on the home page before the site has scored it. The after-draw update brings the checked result, the scores and the next picks;
   until then this reads public copies (github.com/darrentan90/hobeh-draws, which GitHub keeps for up to 5 minutes, 4dlivetoday.com for TOTO and TOTO-SG-Data for 4D) once a minute while the page is in view.
   It is only shown here. The update does the scoring.
   Live.watch('toto' | '4d', next, show)   next: the draw the site is waiting for, {draw, date, time}, time only for a special draw. show(result) is called once. Live.stop() when another game is chosen. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Live = make(); })(typeof self !== 'undefined' ? self : this, () => {
  const FROM = 'https://raw.githubusercontent.com/darrentan90/hobeh-draws/HEAD/latest.json', EVERY = 6e4;
  const MORE = 'https://4dlivetoday.com/api/v1/games/sg_toto?limit=1';      // TOTO only, also for special draws (CC BY 4.0, credited on the page)
  const ALSO = 'https://raw.githubusercontent.com/TheEverestLab/TOTO-SG-Data/HEAD/4d/latest.json';      // 4D only, the open data of the TOTO Results SG app
  const read = async url => { const r = await fetch(url, {cache: 'no-cache'}); if (!r.ok) throw Error(r.status); return r.json(); };
  /* The second source in the first one's words. */
  const same = file => ({toto: file.data.results.map(r => ({draw_no: +r.draw_no, draw_date: r.date, numbers: r.numbers.map(Number), additional: +r.bonus[0]}))});
  const same4D = file => ({fourD: file.draws.map(r => ({draw_no: r.drawNumber, draw_date: r.drawDate, first: r.firstPrize, second: r.secondPrize, third: r.thirdPrize, starters: r.starterPrizes, consolations: r.consolationPrizes}))});
  const opens = next => +new Date(`${next.date}T${next.time || '18:30'}:00+08:00`);
  /* The awaited draw in the file, or null if it isn't there yet or doesn't look right. */
  function find(side, next, file) {
    const r = (file[side === '4d' ? 'fourD' : 'toto'] || []).find(x => x.draw_no === +next.draw && x.draw_date === next.date); if (!r) return null;
    if (side === '4d') {                                              // a number like a year may be this source's one known mistake (fourd/update.py): then only what is sure is shown
      const sure = l => l.every(x => /^\d{4}$/.test(x) && !(x >= '2000' && x <= '2039')), starter = [...(r.starters || [])].sort(), consolation = [...(r.consolations || [])].sort();
      if (!sure([r.first, r.second, r.third])) return null;
      return {draw: r.draw_no, date: r.draw_date, first: r.first, second: r.second, third: r.third, ...(starter.length === 10 && consolation.length === 10 && sure([...starter, ...consolation]) ? {starter, consolation} : {})};
    }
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
      try { const looks = [read(FROM).then(f => find(side, next, f)), ...(side === 'toto' ? [read(MORE).then(f => find(side, next, same(f)))] : [read(ALSO).then(f => find(side, next, same4D(f)))])];
        const got = (await Promise.allSettled(looks)).map(x => x.value).find(Boolean); if (got && mine === timer) { stop(); show(got); } }
      catch (e) { console.error(e); } finally { busy = false; }
    };
    timer = setInterval(look, 5e3); look();                          // every 5 seconds it only checks the clock and whether the page is in view
  }
  return {watch, stop, find, same, same4D, opens};
});
