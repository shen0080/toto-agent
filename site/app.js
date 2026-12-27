/* Fills the page from data.json, which the agent rewrites after every draw. */
{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const name = k => { if (NAMES[k]) return NAMES[k][0]; const c = k.match(/^challenger_(\d+)$/); if (c) return 'Challenger ' + c[1]; const [a, b] = k.split('+'); return b ? `${name(a)} + ${CHECK[b] || b}` : k; };
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Intl.DateTimeFormat('en-SG', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(Date.UTC(y, m - 1, d)); };
const time = s => new Intl.DateTimeFormat('en-SG', {day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Singapore'}).format(new Date(s));
const mini = (t, win = []) => `<span class="mini">${t.map(n => `<b class="${win.includes(n) ? 'hit' : ''}">${+n}</b>`).join('')}</span>`;
const pick = (k, t) => `<div class="pick"><span>${esc(name(k))}</span>${mini(t)}</div>`;

// Top 3 members. Hidden until member accounts are switched on in config.js.
const cash = x => x == null ? '–' : (x < 0 ? '−' : x > 0 ? '+' : '') + 'S$' + Math.abs(x).toLocaleString('en-SG', {maximumFractionDigits: 2});
const bet = b => b > 6 ? `System ${+b}` : 'Ordinary bet';
if (window.Members) {
  $('top3').hidden = false;
  Members.top().then(rows => {
    $('top3-list').innerHTML = [0, 1, 2].map(i => { const r = rows[i]; return r
      ? `<li><i>${i + 1}</i><div><b>${esc(r.display_name)}</b><span>${esc(r.method)}</span><small>${bet(r.bet)}, ${+r.wins} ${r.wins == 1 ? 'win' : 'wins'} in ${+r.draws} draws</small></div><strong>${cash(+r.net)}</strong></li>`
      : `<li class="open"><i>${i + 1}</i><div><b>Open place</b><small>Needs 5 scored draws and a win</small></div></li>`; }).join('');
  }).catch(e => { console.error(e); $('top3-list').innerHTML = "<li class=\"open\"><div><small>The ranking didn't load. Please refresh the page.</small></div></li>"; });
}

$('hetu').innerHTML = ART.hetu();
// One group at a time, with a button for each group and one for all of them.
function tabs(box, groups, head = '') {
  const draw = at => {
    box.innerHTML = `<div class="tabs" role="group" aria-label="Show">${[...groups.map(g => g[0]), 'All'].map((t, i) => `<button type="button" aria-pressed="${i === at}">${esc(t)}</button>`).join('')}</div>${head}<div class="panes${at === groups.length ? ' all' : ''}">${groups.filter((g, i) => i === at || at === groups.length).map(g => `<div class="pane"><h3>${esc(g[0])}</h3>${g[1]}</div>`).join('')}</div>`;
    box.querySelectorAll('.tabs button').forEach((b, i) => b.addEventListener('click', () => { draw(i); box.querySelectorAll('.tabs button')[i].focus(); }));
  };
  draw(0);
}
function show(d) {
  const n = d.next, r = d.replay, by = Object.fromEntries(r.methods.map(m => [m.method, m.wins])), net = Object.fromEntries(r.methods.map(m => [m.method, m.net]));
  if (n) {
    const past = Date.now() > new Date(n.date + 'T18:30:00+08:00');
    $('tray').innerHTML = `<h3>${past ? 'The' : "Agent's pick for the"} ${esc(day(n.date))} draw</h3><div class="balls">${n.tickets.agent.map(x => `<b>${+x}</b>`).join('')}</div>
      <p>Draw ${+n.draw}. Version ${esc(n.version)}. Saved ${esc(time(n.locked_at))}, Singapore time.${past ? ' The result is scored here once it is published.' : ''}</p>`;
    const g = n.reading; $('luoshu').innerHTML = ART.luoshu(n.tickets.agent); $('hex').innerHTML = ART.hexagram(g.lines, g.moving_line);
    $('hex-text').textContent = `The agent's pick casts hexagram ${g.hexagram}, changing to ${g.changed} through line ${g.moving_line}, shown in red. The Plum Blossom reading is ${g.plum_blossom ? 'favourable' : 'unfavourable'} and the BaZi reading is ${g.bazi ? 'favourable' : 'unfavourable'}. In our test, favourable picks won no more often.`;
  } else document.querySelectorAll('[data-view=reading]').forEach(e => e.hidden = true), document.querySelectorAll('a[href$="#reading"]').forEach(a => a.remove()), $('tray').innerHTML = '<h3>The next picks are on their way</h3><p>They appear here after the latest result is scored.</p>';

  const top = r.methods.reduce((a, b) => b.wins > a.wins ? b : a), max = 32, at = w => `${w / max * 100}%`;
  $('test-title').textContent = `On ${r.draws.toLocaleString('en-SG')} past draws, no method clearly beat random picks`;
  $('test-text').textContent = `An average random picker would win ${r.expected.toFixed(1)} times. The best method, ${name(top.method)}, won ${top.wins} times. With ${r.methods.length} methods tried, the luckiest of ${r.methods.length} random pickers does that well about ${Math.round(r.best_by_luck * 100)}% of the time, so it isn't evidence of skill.`;
  const paid = r.methods.filter(m => m.net != null), rich = paid.reduce((a, b) => b.net > a.net ? b : a), lost = paid.filter(m => m.net < 0).length;
  $('money-text').textContent = `With S$1 on every draw, ${lost} of ${paid.length} methods would have lost money, and a typical random picker would have lost S$${Math.abs(Math.round(r.money.typical))}. ${name(rich.method)} did best at ${cash(rich.net)}, and the best of ${r.money.compared} random pickers does that well about ${Math.round(r.money.best_by_luck * 100)}% of the time.`;
  const line = k => k in by ? `<div class="row ${k}"><div class="n">${esc(name(k))}<small>${esc(NAMES[k]?.[1] || '')}</small></div><div class="plot"><i class="zone" style="left:${at(r.low)};width:${at(r.high - r.low)}"></i><i class="mid" style="left:${at(r.expected)}"></i><i class="dot" style="left:${at(by[k])}"></i></div><div>${by[k]}</div><div>${cash(net[k])}</div></div>` : '';
  tabs($('chart'), FAMILIES.map(([f, ks]) => [f, ks.filter(k => k in by).sort((a, b) => by[b] - by[a]).map(line).join('')]),
    `<div class="row head"><div>Method</div><div class="plot"></div><div>Wins</div><div>Money</div></div>` + line('agent'));
  $('test-note').textContent = `Draws ${r.first} to ${r.last}. The agent row is version 1, which gives every method one equal vote. The next 104 draws are set aside for one final check and haven't been scored. Money is prizes minus S$1 a draw; one big prize can decide it. A dash means it wasn't worked out for that vote. Entering all ${r.draws.toLocaleString('en-SG')} draws with one S$1 ticket would have cost S$${r.draws.toLocaleString('en-SG')}.`;

  const c = Object.entries(r.checks), b0 = c[0][1];
  $('div-text').textContent = `No. We checked the picks of ${r.checked_methods} methods with traditional Chinese readings and changed any pick the reading rejected. The checked picks won slightly less often than the originals, and none did better than chance.`;
  const bars = [['Average by chance', Math.round(b0.chance), 1], ['No check', b0.before], ...c.map(([k, v]) => [CHECK[k] || k, v.after])];
  $('div-bars').innerHTML = bars.map(([l, v, ref]) => `<div class="bar ${ref ? 'ref' : ''}"><span>${esc(l)}</span><i style="width:${v / 330 * 100}%"></i><span>${v}</span></div>`).join('') + `<p class="small">Total wins for the ${r.checked_methods} methods over ${r.draws.toLocaleString('en-SG')} draws.</p>`;

  const a = d.live.agent, rr = d.live.random_rival;
  $('live-body').innerHTML = a ? `<div class="stats"><div><b>${a.draws}</b>draws scored</div><div><b>${a.wins}</b>agent wins</div><div><b>${cash(a.net)}</b>agent, prizes minus bets</div><div><b>${rr ? cash(rr.net) : '–'}</b>random rival, prizes minus bets</div></div>${a.waiting ? `<p class="small">${a.waiting} ${a.waiting === 1 ? 'result is' : 'results are'} waiting for the published prize amount.</p>` : ''}` +
    d.history.map(h => `<div class="draw"><h3>${esc(day(h.date))}, draw ${+h.draw}</h3><div class="pair"><div><small>Winning numbers, additional ${+h.additional}</small>${mini(h.win)}</div>${h.agent ? `<div><small>Agent's pick, version ${esc(h.version)}${h.net == null ? '' : `, ${cash(h.net)}`}</small>${mini(h.agent, h.win)}</div>` : ''}</div>
      ${h.counted ? `<p>${h.winners.length ? `${h.winners.length} of ${h.tickets} picks matched 3 or more: ${esc(h.winners.map(name).join(', '))}.` : `None of the ${h.tickets} picks matched 3 or more.`}</p>` : ''}<p class="small">${esc(h.notes.join(' '))} ${h.sources > 1 ? 'Result confirmed by two sources.' : 'Result from one source so far.'}</p></div>`).join('')
    : `<p>No draws scored yet.${n ? ` The first is draw ${+n.draw} on ${esc(day(n.date))}, and the result should appear here by the next morning.` : ''} Every draw stays on this list, win or lose.</p>`;

  if (n) {
    const T = n.tickets, used = new Set(['agent', ...FAMILIES.flatMap(f => f[1])]);
    $('picks-title').textContent = `Every pick for draw ${n.draw}`;
    $('picks-text').textContent = `There are ${n.any_win.different} different picks here, so there is about a ${Math.round(n.any_win.chance * 100)}% chance that at least one matches 3 or more by luck alone. One winner on this list is not proof that a method works.`;
    const list = (t, ks) => `<div><h3>${t}</h3>${ks.filter(k => k in T).map(k => pick(k, T[k])).join('')}</div>`, rest = Object.keys(T).filter(k => !used.has(k));
    const group = (f, ks) => [f, `<div class="picks">${ks.filter(k => n.tickets[k]).map(k => pick(k, n.tickets[k])).join('')}</div>`];
    tabs($('families'), [...FAMILIES.map(([f, ks]) => group(f, ks)), group('Divination checked', rest.filter(k => k.includes('+'))), group('Challengers', rest.filter(k => !k.includes('+')))]);
  } else $('picks').hidden = true;

  $('recipes').innerHTML = `<div class="recipe"><h3>Current version: ${esc(d.champion.version)}</h3><p>${esc(d.champion.recipe)}.</p></div>` + d.challengers.map(c => `<div class="recipe"><h3>Challenger ${+c.id}</h3><p>${esc(c.recipe)}. ${c.replay_wins} wins on ${c.replay_draws.toLocaleString('en-SG')} past draws, but it was picked because of those, so they don't count.
    ${c.draws ? `Since draw ${+c.from_draw}: ${c.wins} wins in ${c.draws} draws, against ${c.champion_wins} for the current version. Evidence ${c.evidence.toFixed(1)} of the ${+c.needed} it needs.` : `Its real test starts with draw ${+c.from_draw}.`}</p></div>`).join('') +
    '<p class="small">The second part of the version number goes up after every draw the agent learns from. The first goes up only when a challenger earns its place.</p>';
  $('updated').textContent = `Last updated ${time(d.updated)}, Singapore time.`;
}
fetch('data.json', {cache: 'no-cache'}).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(show).catch(e => { console.error(e); $('tray').innerHTML = "<h3>The picks didn't load</h3><p>Please refresh the page.</p>"; });
}
