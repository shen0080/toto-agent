/* The winning numbers on every game's Picks page: picks saved before a real draw that then won a prize. The update writes them
   (agent/winners.py); the test on past draws and the training never appear here. Prizes are simulated, because nobody placed the bets. */
window.Winners = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`), count = n => n.toLocaleString('en-SG');
  const FIRST = 2;                                 // draws shown before "Show all"
  const TIERS = [['first', L('1st prize', '头奖')], ['second', L('2nd prize', '二奖')], ['third', L('3rd prize', '三奖')], ['starter', L('Starter', '入围奖')], ['consolation', L('Consolation', '安慰奖')]];
  const special = L('Special', '特别奖');           // what the Malaysian operators call the starter prizes
  const waiting = L('prize amount not published yet', '奖金数额尚未公布');

  // t: totals for the bet type. head(d) and card(pick, draw) make the HTML of one draw's heading and of one pick. empty: the text before any draw is scored.
  function show(box, {t, draws, best, money, head, card, empty, bet, more = '', foot = ''}) {
    const title = `<h3>${L('Numbers that won a prize', '中奖号码榜')}</h3><p class="small">${L('Real draws only. Each pick was saved before the draw and checked against the official result. Prizes are simulated, because nobody placed these bets.', '只计真实开彩。每组选号都在开彩前保存，再与官方开彩结果核对。奖金为模拟，因为并没有人真正投注。')}</p>`;
    if (!t) { box.innerHTML = `${title}<p>${empty}</p>${foot}`; return; }
    const luck = t.luck < 10 ? t.luck.toFixed(1) : Math.round(t.luck);
    const sum = L(`${count(t.picks)} picks checked in ${count(t.draws)} ${t.draws === 1 ? 'draw' : 'draws'}${bet ? `, bet type ${bet}` : ''}.`, `${bet ? `以${bet}投注，` : ''}至今共核对 ${count(t.draws)} 期、${count(t.picks)} 组选号。`), chance = L(`Luck alone would give about ${luck} ${luck === '1.0' ? 'win' : 'wins'}.`, `单凭运气，约会中 ${luck} 次。`);
    if (!t.wins) { box.innerHTML = `${title}<p><strong>${L('No winners yet.', '暂时没有中奖号码。')}</strong> ${sum} ${chance} ${L('The first one will appear here.', '一有中奖便会显示在这里。')}</p>${more}${foot}`; return; }
    const draw = all => {
      box.innerHTML = `${title}<div class="stats"><div><b>${count(t.wins)}</b>${t.wins === 1 ? L('winning pick', '组选号中奖') : L('winning picks', '组选号中奖')}</div><div><b>${best ? money(best) : '–'}</b>${best ? L('biggest prize', '最高奖金') : waiting}</div><div><b>${luck}</b>${L('wins expected by luck', '单凭运气的平均次数')}</div></div><p>${sum}</p>
        ${draws.slice(0, all ? draws.length : FIRST).map(d => `<div class="won"><h4>${head(d)}</h4><div class="won-picks">${d.picks.map(p => card(p, d)).join('')}</div></div>`).join('')}
        ${!all && draws.length > FIRST ? `<button type="button" class="btn quiet">${L(`Show all ${draws.length} draws with a winner`, `显示全部 ${draws.length} 期中奖记录`)}</button>` : ''}${more}${foot}`;
      box.querySelector('.btn')?.addEventListener('click', () => { draw(true); const h = box.querySelectorAll('.won h4')[FIRST]; h.tabIndex = -1; h.focus({preventScroll: true}); });
    };
    draw(false);
  }
  const biggest = (draws, prize) => Math.max(0, ...draws.flatMap(d => d.picks.map(p => prize(p) || 0)));
  const paid = (x, money) => x == null ? waiting : money(x);

  /* TOTO, for the bet type chosen on the page. o: bet, its title and how many numbers it takes, name(method), day(date), balls(pick, winning numbers), money(amount), others: [[bet type, wins]], my: a Malaysian game */
  function toto(box, d, o) {
    const w = d.winners || {totals: {}, draws: []}, draws = w.draws.map(x => ({...x, picks: x.picks.filter(p => o.bet in p.prizes)})).filter(x => x.picks.length), n = d.next, also = o.others.filter(x => x[1]);
    const matched = (p, r) => { const mine = p.numbers.slice(0, o.size), k = mine.filter(x => r.win.includes(x)).length, extra = r.extra != null && mine.includes(r.extra); return L(`Matched ${k}${extra ? ' plus the additional number' : ''}`, `对中 ${k} 个${extra ? '，另加附加号码' : ''}`); };
    const first = !n ? '' : o.my ? L(` The first is on ${o.day(n.date)}.`, `第一期在${o.day(n.date)}。`) : L(` The first is draw ${n.lists_saved || o.bet === '6' ? n.draw : n.draw + 1}.`, `第一期是第 ${n.lists_saved || o.bet === '6' ? n.draw : n.draw + 1} 期。`);
    show(box, {t: w.totals[o.bet], draws, best: biggest(draws, p => p.prizes[o.bet]), money: o.money, bet: o.my ? '' : o.title, empty: L(`No ${o.title} draws checked yet.${first}`, `${o.title} 尚未有开彩核对。${first}`),
      head: x => `${esc(o.day(x.date))}${o.my ? '' : L(`, draw ${+x.draw}`, `，第 ${+x.draw} 期`)}<small>${L('Winning numbers', '中奖号码')} ${x.result.win.map(Number).join(', ')}${x.result.extra == null ? '' : L(`, additional ${+x.result.extra}`, `，附加号码 ${+x.result.extra}`)}</small>`,
      card: (p, x) => `<div class="won-pick"><span>${esc(o.name(p.method))}</span>${o.balls(p, x.result.win)}<p><strong>${paid(p.prizes[o.bet], o.money)}</strong> ${matched(p, x.result)}</p></div>`,
      more: also.length ? `<p class="small">${L('Winning picks with other bet types: ', '其他投注类型的中奖选号：')}${also.map(([b, k]) => `${b} ${L(`(${k})`, `（${k}）`)}`).join(L(', ', '、'))}${L('. Bigger bets win more often because they cost more.', '。较大的投注更常中奖，是因为花的钱更多。')}</p>` : ''});
  }

  /* 4D: one card for each winning number, with every bet type it won. o: name(method), day(date), num(number, hit), title(bet type), bets, money(amount), my, which: the game's name */
  const orders = n => [...n].sort().join('');
  function four(box, d, o) {
    const w = d.winners || {totals: {}, draws: []}, n = d.next, top = p => Math.max(...o.bets.map(b => p.prizes[b] || 0));
    const matched = (x, r) => TIERS.flatMap(([k, t]) => [r[k]].flat().filter(y => orders(y) === orders(x)).map(y => `${k === 'starter' && o.my ? special : t}${y === x ? L(', exact', '，完全对中') : L(` ${y}, in another order`, ` ${y}，顺序不同`)}`));
    show(box, {t: w.totals.any, draws: w.draws, best: biggest(w.draws, top), money: o.money, empty: L(`No ${o.which} draws checked yet.${n ? ` The first is on ${o.day(n.date)}.` : ''}`, `尚未有 ${o.which} 开彩核对。${n ? `第一期在${o.day(n.date)}。` : ''}`),
      head: x => `${esc(o.day(x.date))}${o.my ? '' : L(`, draw ${+x.draw}`, `，第 ${+x.draw} 期`)}`,
      card: (p, x) => `<div class="won-pick"><span>${esc(o.name(p.method))}</span>${o.num(p.numbers, true)}<p>${matched(p.numbers, x.result).map(esc).join(L('; ', '；'))}</p><p>${o.bets.filter(b => p.prizes[b]).map(b => `${o.title(b)} <strong>${o.money(p.prizes[b])}</strong>`).join(L(', ', '，'))}</p></div>`,
      foot: w.totals.any ? `<p class="small">${L('A number counts once here, even if it won with several bet types.', '同一号码即使在多种投注类型中奖，这里也只算一次。')}</p>` : ''});
  }
  return {toto, four};
})();
