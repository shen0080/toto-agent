/* The games on each side: Singapore's own and the Malaysian ones, with the row of buttons that switches between them.
   The choice stays in this browser, one for 4D and one for TOTO. ?game=magnum in an address opens that game.
   Someone who hasn't chosen yet sees the first game of the country they are in, or Singapore's if we have none for it or can't tell.
   Malaysian games get their data from my/GAME.json, written by malaysia/run.py; prizes are in malaysia/games.py. */
window.Games = (() => {
  const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
  // Every game's name starts with its country's code. note: the line under the buttons, for a country other than Singapore.
  // Another country needs a line here, a folder of data named after its code, and its games in LIST.
  const COUNTRY = {MY: {currency: 'RM', note: by => L(`Draws by ${by} in Malaysia (MY), scored in simulated ringgit (RM). For people aged 21 and over, and not for Muslims. We aren't connected to ${by} and take no bets.`, `由马来西亚（MY）${by} 开彩，以模拟令吉（RM）计分。只供 21 岁或以上的非穆斯林参考。本站与 ${by} 无关，也不接受投注。`)}};
  const abroad = code => (id, name, zh, by, more) => ({id, my: true, country: code, data: `${code.toLowerCase()}/${id}.json`, currency: COUNTRY[code].currency, name: `${code} ${L(name, zh)}`, by, ...more}), my = abroad('MY');
  const LIST = {
    '4d': [{id: 'singapore', data: '4d.json', digits: true, currency: 'S$', name: 'SG Pools', by: L('Singapore Pools', '新加坡博彩公司')},
      my('magnum', 'Magnum', '万能', 'Magnum', {digits: true, any: 'mBox'}), my('sportstoto', 'Sports Toto 4D', '多多 4D', 'Sports Toto', {digits: true, any: 'i-Perm'}), my('damacai', 'Da Ma Cai', '大马彩', 'Da Ma Cai', {digits: true, any: 'iBox'})],
    toto: [{id: 'singapore', data: 'data.json', currency: 'S$', balls: 49, name: 'SG TOTO 6/49', by: L('Singapore Pools', '新加坡博彩公司')},
      my('star', 'Star 6/50', 'Star 6/50', 'Sports Toto', {balls: 50, bonus: true, cost: 1, small: [8, 28]}), my('power', 'Power 6/55', 'Power 6/55', 'Sports Toto', {balls: 55, bonus: false, cost: 1, small: [3, 40]}), my('supreme', 'Supreme 6/58', 'Supreme 6/58', 'Sports Toto', {balls: 58, bonus: false, cost: 2, small: [8, 80]})]
  };
  // The page's own side, from its name, as in side.js.
  const side = /^4d/.test(location.pathname.split('/').pop()) ? '4d' : 'toto', list = LIST[side], key = 'toto-game-' + side;
  const find = id => list.find(g => g.id === id);
  let kept = ''; try { kept = localStorage.getItem(key); } catch {}
  const chosen = find(new URLSearchParams(location.search).get('game')) || find(kept);
  let now = chosen || list[0], change = () => {}, picked = !!chosen;
  // The country, as two letters, from cloudflare/mcp.js. If that doesn't answer within a second, the device's time zone decides. Kept for this visit only.
  const ZONES = {'Asia/Kuala_Lumpur': 'MY', 'Asia/Kuching': 'MY'};
  async function country() {
    try { const c = sessionStorage.getItem('toto-country'); if (c) return c; } catch {}
    try {
      const c = (await (await fetch('https://mcp.tiobehpio.com/where', {signal: AbortSignal.timeout(1000)})).json()).country;
      if (/^[A-Z]{2}$/.test(c)) { try { sessionStorage.setItem('toto-country', c); } catch {} return c; }
    } catch {}
    try { return ZONES[Intl.DateTimeFormat().resolvedOptions().timeZone]; } catch {}
  }
  const where = () => asked ||= country(); let asked;                                // asks once a page
  const from = chosen || !document.querySelector('.games') ? null : where();     // asked early, so the page waits less
  const count = n => n.toLocaleString('en-SG'), money = x => now.currency + count(x), cash = x => (x < 0 ? '−' : x > 0 ? '+' : '') + money(Math.abs(x));
  // Chance of 3 or more matches with b numbers, and what they cost.
  const chance = (g, b = 6) => { let s = 0; for (let k = 3; k <= 6; k++) s += C(6, k) * C(g.balls - 6, b - k); return s / C(g.balls, b); }, cost = (g, b = 6) => C(b, 6) * g.cost;
  const label = side === '4d' ? L('Whose 4D', '哪家 4D') : L('Which TOTO', '哪种 TOTO');
  function draw() {
    document.documentElement.dataset.game = now.my ? 'my' : 'sg';                     // style.css hides what only belongs to Singapore
    document.querySelectorAll('.games').forEach(box => {
      box.innerHTML = `<div class="tabs" role="group" aria-label="${label}">${list.map(g => `<button type="button" data-game="${g.id}" aria-pressed="${g === now}">${g.name}</button>`).join('')}</div>`
        + (now.my ? `<p class="small">${COUNTRY[now.country].note(now.by)}</p>` : '');
    });
  }
  // On some phones the menu wraps onto a third row, which would cover the buttons. scene.css leaves room for its real height.
  const menu = document.querySelector('nav.site');
  if (menu && window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty('--menu', menu.offsetHeight + 'px')).observe(menu);
  document.addEventListener('click', e => {
    const b = e.target.closest('.games [data-game]'); if (!b) return;
    const boxes = [...document.querySelectorAll('.games')], at = boxes.indexOf(b.closest('.games'));
    now = find(b.dataset.game); picked = true; try { localStorage.setItem(key, now.id); } catch {}
    draw(); boxes[at].querySelector(`[data-game="${now.id}"]`).focus({preventScroll: true}); change(now);
  });
  /* Calls show(data, game) with the chosen game's data now and after every change, or fail(error). A slow answer for a game that is no longer chosen is dropped. */
  const loaded = {};
  const blank = () => ['winners', 'past-wins', 'picks-table', 'picks-text', 'families', 'test-text', 'money-text', 'test-note', 'chart', 'live-body', 'recipes'].forEach(i => { const e = document.getElementById(i); if (e) e.innerHTML = ''; });      // never the last game's numbers under this one's name
  const use = (show, fail = () => {}) => follow(g => {
    loaded[g.id] ||= fetch(g.data, {cache: 'no-cache'}).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
    loaded[g.id].then(d => { if (g === now) show(d, g); }).catch(e => { delete loaded[g.id]; console.error(e); if (g === now) { blank(); fail(e); } });
  });
  /* Calls picked(game) now and after every change, for a page that loads its own data (training.js). */
  function follow(fn) {
    change = fn;
    if (picked) { draw(); return change(now); }
    draw(); from.then(c => { if (!picked) { now = list.find(g => g.country === c) || list[0]; draw(); change(now); } });
  }
  /* The top 3 methods made by members for the chosen game: by their real draws since they were saved, from 5 draws and 1 win on. page is where a member makes a method.
     share: how many random pickers a method does better than, rounded down so that 100% never shows. */
  const share = x => (Math.floor(+x * 10) / 10).toFixed(1) + '%';
  const fresh = () => L(' Just in. Scores and the next picks follow in a few minutes.', '结果刚公布，得分和下期选号几分钟后更新。');
  function top3(box, page) {
    if (!window.Members) return;
    const g = now, safe = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
    Members.top(g.my && g.id).then(rows => {
      if (g !== now) return;
      box.hidden = false;
      box.lastElementChild.innerHTML = rows.length ? `<ol>${rows.map((r, i) => `<li><i>${i + 1}</i><div><b>${box.id === 'home-top' ? safe(r.display_name) : L(`${safe(r.display_name)}'s method`, `${safe(r.display_name)} 的方法`)}</b><small>${L(`${count(+r.wins)} wins in ${count(+r.draws)} draws since it was saved, luck gives ${+r.luck}`, `保存后 ${count(+r.draws)} 期中 ${count(+r.wins)} 次，运气平均 ${+r.luck} 次`)}</small></div><strong>${share(r.beats)}</strong></li>`).join('')}</ol><p class="small">${box.id === 'home-top' ? L('Share of random pickers beaten on the draws after the method was saved.', '保存方法之后的开彩中，胜过多少随机选号者。') : L("The share of random pickers each member's method does better than, counting only draws after it was saved. To enter, it needs 5 draws and at least 1 win. A good record doesn't improve anyone's odds.", '百分比是会员的方法胜过多少随机选号者，只计算保存之后的开彩。须经过至少 5 期并中奖至少一次才能上榜。成绩好并不会提高中奖机会。')}</p>`
        : `<p>${L('Nobody is on it yet. Only draws after a method was saved count. It needs 5 draws, at least 1 win and a better record than luck.', '还没有人上榜。只计算保存方法之后的开彩，须经过至少 5 期、中奖至少一次，并胜过运气。')} <a href="${page}">${L('Test your own method', '测试我的方法')}</a></p>`;
    }).catch(e => { console.error(e); if (g === now) box.hidden = true; });
  }
  // A special draw, such as New Year's, is later than 6:30pm. n.time comes from schedule.json. Picks still close at 6:30pm.
  const opens = n => new Date(`${n.date}T${n.time || '18:30'}:00+08:00`);
  const late = n => { if (!n.time) return ''; const t = new Intl.DateTimeFormat(L('en-SG', 'zh-CN'), {hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Singapore'}).format(opens(n)); return `<p>${L(`A special draw, at ${t}. Picks here close at 6:30 pm.`, `特别开彩，时间为${t}。本站选号于傍晚 6 时 30 分截止。`)}</p>`; };
  // For a shared message: who the Malaysian games are for, and the chance of 3 or more matches with b numbers.
  const adults = g => g.my ? L(' For people aged 21 and over, and not for Muslims.', '只供 21 岁或以上的非穆斯林参考。') : '', said = (g, b = 6) => L(`About a 1 in ${count(Math.round(1 / chance(g, b)))} chance of matching 3 or more.`, `对中 3 个或以上的机会约为 ${count(Math.round(1 / chance(g, b)))} 分之 1。`) + adults(g);
  // The hourly training in short, for every game's Revisions, TOTO or 4D. t: d.training, missing until the game has trained.
  function sandbox(t) {
    if (!t) return '';
    const when = s => new Intl.DateTimeFormat(L('en-SG', 'zh-CN'), {day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Singapore'}).format(new Date(s));
    const avg = x => x.average.toFixed(now.digits ? 4 : 3), many = x => x.toLocaleString('en-SG'), old = t.earlier || [];
    return `<div class="recipe"><h3>${L('Hourly sandbox training', '每小时沙盒训练')}</h3><p>${L(`${many(t.formulas)} formulas, built from ${t.blocks} ingredients, tested in ${many(t.real.replays)} replays of past draws. ${now.digits ? 'Average digits in the right place in a winning number' : 'Average matches per draw'}: ${avg(t.real)} on real draws, ${avg(t.fake)} on fake random draws, and ${t.chance.toFixed(now.digits ? 4 : 3)} by chance. Unless the real draws stay clearly ahead of the fake ones, the training hasn't found a pattern. Last trained ${when(t.updated)}.${old.map(e => ` Before that, with ${e.blocks} ingredients: ${many(e.formulas)} formulas, ${avg(e.real)} on real draws and ${avg(e.fake)} on fake ones.`).join('')}`,
      `已在 ${many(t.real.replays)} 次过往开彩重玩中测试 ${many(t.formulas)} 个由 ${t.blocks} 种素材组成的公式。${now.digits ? '每个中奖号码平均位置正确的数字' : '平均每期对中号码数'}：真实开彩 ${avg(t.real)}，虚构的随机开彩 ${avg(t.fake)}，随机水平 ${t.chance.toFixed(now.digits ? 4 : 3)}。除非真实开彩的成绩持续明显高于虚构开彩，否则训练并未找到规律。最近训练：${when(t.updated)}。${old.map(e => `此前使用 ${e.blocks} 种素材：${many(e.formulas)} 个公式，真实开彩 ${avg(e.real)}，虚构开彩 ${avg(e.fake)}。`).join('')}`)}</p></div>`;
  }
  return {use, follow, top3, share, fresh, opens, late, sandbox, list, all: LIST, country: COUNTRY, where, money, cash, count, chance, cost, said, adults, get now() { return now; }};
})();
