/* Every game's Winning picks page: picks saved before a real draw that then won a prize. The update writes them
   (agent/winners.py). Prizes are simulated, because nobody placed the bets. Below it, in a part of its own and marked as a test, past() lists each
   method's biggest wins on past draws, from past/GAME.json (agent/past_wins.py). The training never appears here. */
window.Winners = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`), count = n => n.toLocaleString('en-SG');
  const FIRST = 2;                                 // draws shown before "Show all"
  const TIERS = [['first', L('1st prize', '头奖')], ['second', L('2nd prize', '二奖')], ['third', L('3rd prize', '三奖')], ['starter', L('Starter', '入围奖')], ['consolation', L('Consolation', '安慰奖')]];
  const special = L('Special', '特别奖');           // what the Malaysian operators call the starter prizes
  const waiting = L('prize amount not published yet', '奖金数额尚未公布');

  // t: totals for the bet type. head(d) and card(pick, draw) make the HTML of one draw's heading and of one pick. empty: the text before any draw is scored.
  function show(box, {t, draws, best, money, head, card, empty, bet, more = '', foot = ''}) {
    const intro = `<p class="small">${L('Real draws only. Each pick was saved before the draw and checked against the official result. Prizes are simulated, because nobody placed these bets.', '只计真实开彩。每组选号都在开彩前保存，再与官方开彩结果核对。奖金为模拟，因为并没有人真正投注。')}</p>`;
    if (!t) { box.innerHTML = `${intro}<p>${empty}</p>${foot}`; return; }
    const luck = t.luck < 10 ? t.luck.toFixed(1) : Math.round(t.luck);
    const sum = L(`${count(t.picks)} picks checked in ${count(t.draws)} ${t.draws === 1 ? 'draw' : 'draws'}${bet ? `, bet type ${bet}` : ''}.`, `${bet ? `以${bet}投注，` : ''}至今共核对 ${count(t.draws)} 期、${count(t.picks)} 组选号。`), chance = L(`Luck alone would give about ${luck} ${luck === '1.0' ? 'win' : 'wins'}.`, `单凭运气，约会中 ${luck} 次。`);
    if (!t.wins) { box.innerHTML = `${intro}<p><strong>${L('No winners yet.', '暂时没有中奖号码。')}</strong> ${sum} ${chance} ${L('The first one will appear here.', '一有中奖便会显示在这里。')}</p>${more}${foot}`; return; }
    const draw = all => {
      box.innerHTML = `${intro}<div class="stats"><div><b>${count(t.wins)}</b>${t.wins === 1 ? L('winning pick', '组选号中奖') : L('winning picks', '组选号中奖')}</div><div><b>${best ? money(best) : '–'}</b>${best ? L('biggest prize', '最高奖金') : waiting}</div><div><b>${luck}</b>${L('wins expected by luck', '单凭运气的平均次数')}</div></div><p>${sum}</p>
        ${draws.slice(0, all ? draws.length : FIRST).map(d => `<div class="won"><h4>${head(d)}</h4><div class="won-picks">${d.picks.map(p => card(p, d)).join('')}</div></div>`).join('')}
        ${!all && draws.length > FIRST ? `<button type="button" class="btn quiet">${L(`Show all ${draws.length} draws with a winner`, `显示全部 ${draws.length} 期中奖记录`)}</button>` : ''}${more}${foot}`;
      box.querySelector('.btn')?.addEventListener('click', () => { draw(true); const h = box.querySelectorAll('.won h4')[FIRST]; h.tabIndex = -1; h.focus({preventScroll: true}); });
    };
    draw(false);
  }
  const biggest = (draws, prize) => Math.max(0, ...draws.flatMap(d => d.picks.map(p => prize(p) || 0)));
  const paid = (x, money) => x == null ? waiting : money(x);

  // A method's name. It opens the method's row on the Test results page, if it has one. o.groups: the families there, in the order of the buttons. o.tested(method): false for one without a row.
  const family = (k, o) => k === 'agent' ? 0 : o.groups.findIndex(g => g[1].includes(k));
  const named = (k, o) => family(k, o) < 0 || o.tested && !o.tested(k) ? esc(o.name(k)) : `<a class="to-test" href="#test" data-method="${esc(k)}" title="${L('See its test results', '查看它的测试结果')}">${esc(o.name(k))}</a>`;
  function links(box, o, before = () => {}) {
    box.onclick = e => {
      const a = e.target.closest('.to-test'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault(); const k = a.dataset.method;
      addEventListener('hashchange', () => {               // after menu.js has opened the page
        before(); const chart = document.getElementById('chart');
        if (k !== 'agent') chart.querySelectorAll('.tabs button')[family(k, o)].click();
        const row = chart.querySelector(`.row.${CSS.escape(k)}`); if (!row) return;
        const more = row.closest('details'); if (more) more.open = true;
        row.classList.add('found'); row.tabIndex = -1; row.focus({preventScroll: true}); row.scrollIntoView({block: 'center'});
      }, {once: true});
      location.hash = 'test';
    };
  }

  /* The test on past draws: for each method, its biggest wins and what it made in all, best first. Loaded only when the page is opened.
     o: file, bet, name, day, money, groups, and either balls(pick, winning numbers) for TOTO, or num, bets and title for 4D; before(bet): called on the way to the test results */
  const files = {}, SHOWN = 6; let four4 = 'big', all = false, now;
  function past(box, o) {
    now = o; box.innerHTML = '';
    if (location.hash === '#winning') load(box, o);
  }
  addEventListener('hashchange', () => { const box = document.getElementById('past-wins'); if (box && now && location.hash === '#winning' && !box.innerHTML) load(box, now); });
  function load(box, o) {
    const title = `<h3>${L('Test on past draws, not real wins', '过往开彩测试，并非真实中奖')}</h3>`;
    box.innerHTML = `${title}<p>${L('Loading…', '载入中…')}</p>`;
    (files[o.file] ||= fetch(`past/${o.file}.json`, {cache: 'no-cache'}).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }))
      .then(d => { if (o === now) table(box, o, d, title); })
      .catch(e => { delete files[o.file]; console.error(e); if (o === now) box.innerHTML = `${title}<p>${L("The test wins didn't load. Please refresh the page.", '测试中奖记录未能载入，请刷新页面。')}</p>`; });
  }
  function table(box, o, d, title) {
    const digits = !!o.bets, bet = digits ? four4 : o.bet, round = x => o.money(Math.round(x)), net = x => (x < 0 ? '−' : x > 0 ? '+' : '') + round(Math.abs(x));
    const rows = Object.entries(d.bets[bet]).filter(x => x[1].wins).sort(([, a], [, b]) => (b.net ?? -Infinity) - (a.net ?? -Infinity)), known = rows.filter(x => x[1].net != null), ahead = known.filter(x => x[1].net > 0), only = ahead.filter(([, m]) => m.net <= m.top[0][2]).length;
    const prize = x => x == null ? L('Prize amount still being collected', '奖金数额收集中') : round(x);
    const hit = t => digits ? t[4].map(([k, n]) => `${k === 'starter' && o.my ? special : TIERS.find(x => x[0] === k)[1]}${n === t[3] ? L(', exact', '，完全对中') : L(` ${n}, in another order`, ` ${n}，顺序不同`)}`).map(esc).join(L('; ', '；'))
      : (([win, extra]) => { const k = t[3].filter(x => win.includes(x)).length, e = extra != null && t[3].includes(extra); return L(`Matched ${k}${e ? ' plus the additional number' : ''}`, `对中 ${k} 个${e ? '，另加附加号码' : ''}`); })(d.results[t[0]]);
    const pick = t => `<div class="test-win">${digits ? o.num(t[3], true) : o.balls({numbers: t[3]}, d.results[t[0]][0])}<p><strong>${prize(t[2])}</strong> ${hit(t)}</p><p>${esc(o.day(t[1]))}</p></div>`;
    const card = ([k, m]) => `<div class="won-pick"><span>${named(k, o)}</span><p class="sum">${m.net == null ? '' : `<strong>${net(m.net)}</strong> ${L('overall', '总盈亏')}${L(', ', '，')}`}${L(`${count(m.wins)} ${m.wins === 1 ? 'win' : 'wins'} in ${count(d.draws)} draws`, `${count(d.draws)} 期中 ${count(m.wins)} 次`)}${m.net > 0 && m.net <= m.top[0][2] ? L('. Without its biggest win it would have lost money.', '。少了最大的一次便会亏钱。') : ''}</p>
      ${pick(m.top[0])}${m.top.length > 1 ? `<details><summary>${L(`Next ${m.top.length - 1} biggest ${m.top.length === 2 ? 'win' : 'wins'}`, `其次最大的 ${m.top.length - 1} 次`)}</summary>${m.top.slice(1).map(pick).join('')}</details>` : ''}</div>`;
    const draw = () => {
      box.innerHTML = `${title}<p>${L(`We replayed ${count(d.draws)} past draws, ${o.day(d.first_date)} to ${o.day(d.last_date)}. Each method picked using only the draws before. None of these bets were ever placed.`, `我们重演了${o.day(d.first_date)}至${o.day(d.last_date)}的 ${count(d.draws)} 期开彩，每种方法只用更早的开彩选号。这些投注从未真正发生。`)}</p>
        ${digits ? `<div class="tabs" role="group" aria-label="${L('Bet type', '投注类型')}">${o.bets.map(b => `<button type="button" data-past="${b}" aria-pressed="${b === bet}">${o.title(b)}</button>`).join('')}</div>` : ''}
        <p>${L(`${ahead.length} of ${known.length} methods ended ahead after paying for every bet${only ? `, ${only === ahead.length ? 'and only' : `${only} of them only`} because of one lucky draw` : ''}. With this many methods, luck alone makes some look good.`, `扣除所有投注费用后，${known.length} 种方法中有 ${ahead.length} 种有盈余${only ? `，其中 ${only} 种只靠一次幸运开彩` : ''}。方法这么多，单凭运气也会有几种显得出色。`)} ${L("Each card shows a method's biggest win.", '每张卡片显示一种方法最大的一次中奖。')}</p>
        <div class="won"><div class="won-picks">${rows.slice(0, all ? rows.length : SHOWN).map(card).join('')}</div></div>${!all && rows.length > SHOWN ? `<button type="button" class="btn quiet" data-all>${L(`Show all ${rows.length} methods`, `显示全部 ${rows.length} 种方法`)}</button>` : ''}`;
      links(box, o, () => o.before?.(bet)); const open = box.onclick;
      box.onclick = e => {
        const b = e.target.dataset.past;
        if (b) { four4 = b; table(box, o, d, title); box.querySelector(`[data-past="${b}"]`).focus({preventScroll: true}); }
        else if ('all' in e.target.dataset) { all = true; draw(); const next = box.querySelectorAll('.won-pick a')[SHOWN]; next?.focus({preventScroll: true}); }
        else open(e);
      };
    };
    draw();
  }

  /* TOTO, for the bet type chosen on the page. o: bet, its title and how many numbers it takes, name(method), day(date), balls(pick, winning numbers), money(amount), others: [[bet type, wins]], my: a Malaysian game */
  function toto(box, d, o) {
    const w = d.winners || {totals: {}, draws: []}, draws = w.draws.map(x => ({...x, picks: x.picks.filter(p => o.bet in p.prizes)})).filter(x => x.picks.length), n = d.next, also = o.others.filter(x => x[1]);
    const matched = (p, r) => { const mine = p.numbers.slice(0, o.size), k = mine.filter(x => r.win.includes(x)).length, extra = r.extra != null && mine.includes(r.extra); return L(`Matched ${k}${extra ? ' plus the additional number' : ''}`, `对中 ${k} 个${extra ? '，另加附加号码' : ''}`); };
    const first = !n ? '' : o.my ? L(` The first is on ${o.day(n.date)}.`, `第一期在${o.day(n.date)}。`) : L(` The first is draw ${n.lists_saved || o.bet === '6' ? n.draw : n.draw + 1}.`, `第一期是第 ${n.lists_saved || o.bet === '6' ? n.draw : n.draw + 1} 期。`);
    show(box, {t: w.totals[o.bet], draws, best: biggest(draws, p => p.prizes[o.bet]), money: o.money, bet: o.my ? '' : o.title, empty: L(`No ${o.title} draws checked yet.${first}`, `${o.title} 尚未有开彩核对。${first}`),
      head: x => `${esc(o.day(x.date))}${o.my ? '' : L(`, draw ${+x.draw}`, `，第 ${+x.draw} 期`)}<small>${L('Winning numbers', '中奖号码')} ${x.result.win.map(Number).join(', ')}${x.result.extra == null ? '' : L(`, additional ${+x.result.extra}`, `，附加号码 ${+x.result.extra}`)}</small>`,
      card: (p, x) => `<div class="won-pick"><span>${named(p.method, o)}</span>${o.balls(p, x.result.win)}<p><strong>${paid(p.prizes[o.bet], o.money)}</strong> ${matched(p, x.result)}</p></div>`,
      more: also.length ? `<p class="small">${L('Winning picks with other bet types: ', '其他投注类型的中奖选号：')}${also.map(([b, k]) => `${b} ${L(`(${k})`, `（${k}）`)}`).join(L(', ', '、'))}${L('. Bigger bets win more often because they cost more.', '。较大的投注更常中奖，是因为花的钱更多。')}</p>` : ''});
  }

  /* 4D: one card for each winning number, with every bet type it won. o: name(method), day(date), num(number, hit), title(bet type), bets, money(amount), my, which: the game's name */
  const orders = n => [...n].sort().join('');
  function four(box, d, o) {
    const w = d.winners || {totals: {}, draws: []}, n = d.next, top = p => Math.max(...o.bets.map(b => p.prizes[b] || 0));
    const matched = (x, r) => TIERS.flatMap(([k, t]) => [r[k]].flat().filter(y => orders(y) === orders(x)).map(y => `${k === 'starter' && o.my ? special : t}${y === x ? L(', exact', '，完全对中') : L(` ${y}, in another order`, ` ${y}，顺序不同`)}`));
    show(box, {t: w.totals.any, draws: w.draws, best: biggest(w.draws, top), money: o.money, empty: L(`No ${o.which} draws checked yet.${n ? ` The first is on ${o.day(n.date)}.` : ''}`, `尚未有 ${o.which} 开彩核对。${n ? `第一期在${o.day(n.date)}。` : ''}`),
      head: x => `${esc(o.day(x.date))}${o.my ? '' : L(`, draw ${+x.draw}`, `，第 ${+x.draw} 期`)}`,
      card: (p, x) => `<div class="won-pick"><span>${named(p.method, o)}</span>${o.num(p.numbers, true)}<p>${matched(p.numbers, x.result).map(esc).join(L('; ', '；'))}</p><p>${o.bets.filter(b => p.prizes[b]).map(b => `${o.title(b)} <strong>${o.money(p.prizes[b])}</strong>`).join(L(', ', '，'))}</p></div>`,
      foot: w.totals.any?.wins ? `<p class="small">${L('A number counts once here, even if it won with several bet types.', '同一号码即使在多种投注类型中奖，这里也只算一次。')}</p>` : ''});
  }
  return {toto: (box, d, o) => { toto(box, d, o); links(box, o); }, four: (box, d, o) => { four(box, d, o); links(box, o); }, past};
})();
