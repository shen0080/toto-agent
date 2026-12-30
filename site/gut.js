/* The gut feeling test. Anyone can choose numbers; locking them needs an account. The database decides what is open and keeps every pick from being changed. */
{
const $ = i => document.getElementById(i), M = window.Members, G = M?.gut, FOUR = window.SITE_SIDE === '4d', LUCK = FOUR ? GutLuck.FOUR : GutLuck, {MEAN, ENOUGH, BAR} = LUCK, SIZE = FOUR ? 4 : 6;      // FOUR: the 4D page, where a pick is four digits in order
const LOCALE = L('en-SG', 'zh-CN'), stop = L('.', '。');
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Intl.DateTimeFormat(LOCALE, {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(Date.UTC(y, m - 1, d)); };
const time = s => new Intl.DateTimeFormat(LOCALE, {day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Singapore'}).format(new Date(s));
const tell = (text, bad) => { $('gut-msg').textContent = text; $('gut-msg').classList.toggle('bad', !!bad); };
const balls = (t, win = []) => FOUR ? `<span class="slots">${t.map((n, i) => `<b class="${win[i] === n ? 'hit' : ''}">${+n}</b>`).join('')}</span>` : `<span class="mini">${t.map(n => `<b class="${win.includes(n) ? 'hit' : ''}">${+n}</b>`).join('')}</span>`;
const as = p => p >= .995 ? L('almost always', '几乎每次') : p >= .1 ? L(`about ${Math.round(p * 100)}% of the time`, `约 ${Math.round(p * 100)}% 的机会`) : L(`about 1 time in ${Math.round(1 / p).toLocaleString('en-SG')}`, `约 ${Math.round(1 / p).toLocaleString('en-SG')} 次中有 1 次`);
// Numbers chosen but not locked are kept while the visitor logs in.
const KEEP = FOUR ? 'toto-gut-4d' : 'toto-gut'; let picked = []; try { picked = (JSON.parse(sessionStorage.getItem(KEEP)) || []).filter(n => Number.isInteger(n) && (FOUR ? n >= 0 && n < 10 : n > 0 && n < 50)).slice(0, SIZE); } catch {}
const keep = () => { try { sessionStorage.setItem(KEEP, JSON.stringify(picked)); } catch {} };
let stats = null, me = null, sure = false;

function now() {
  const n = stats.next, open = n && Date.now() < new Date(n.closes_at), own = n && me?.picks.find(p => p.draw === n.draw);
  if (own) { $('now').innerHTML = `<div class="tray"><h3>${L(`Locked for draw ${+n.draw}, ${day(n.date)}`, `第 ${+n.draw} 期（${day(n.date)}）已锁定`)}</h3><div class="balls${FOUR ? ' four' : ''}">${own.numbers.map(x => `<b>${+x}</b>`).join('')}</div><p>${L(`Locked ${time(own.locked_at)}, Singapore time. ${FOUR ? 'How many digits you had in the right place appears' : 'Your matches appear'} here after the draw.`, `新加坡时间 ${time(own.locked_at)}锁定。开彩后，${FOUR ? '位置正确的数字个数' : '对中的个数'}会显示在这里。`)}</p></div>`; return; }
  if (!open) { $('now').innerHTML = `<h2>${L('The next draw opens soon', '下一期即将开放')}</h2><p>${FOUR ? L("Picks close at 6pm on the day of a draw. The next one opens after the result is in, usually the same evening.", '每期在开彩当天下午 6 时截止。结果公布后便开放下一期，通常在当晚。') : L("Picks close at 6pm on the day of a draw. The next one opens after the result is in, usually by about 10:40pm.", '每期在开彩当天下午 6 时截止。结果公布后便开放下一期，通常在晚上 10 时 40 分左右。')}</p>`; return; }
  const left = SIZE - picked.length, shown = FOUR ? picked.join('') : [...picked].sort((a, b) => a - b).join(L(', ', '、'));
  $('now').innerHTML = `<h2>${FOUR ? L('Which number do you feel?', '您感应到哪个号码？') : L('Which six do you feel?', '您感应到哪六个？')}</h2>
    <p>${L(`For draw ${+n.draw} on ${day(n.date)}. Closes ${time(n.closes_at)}, Singapore time.`, `第 ${+n.draw} 期，${day(n.date)}。新加坡时间 ${time(n.closes_at)}截止。`)}</p>
    ${FOUR ? keys() : `<div class="feel" role="group" aria-label="${L('Numbers 1 to 49', '号码 1 至 49')}">${Array.from({length: 49}, (_, i) => `<button type="button" data-n="${i + 1}" aria-pressed="${picked.includes(i + 1)}">${i + 1}</button>`).join('')}</div>`}
    <div class="lock"><p>${left ? FOUR ? L(`${picked.length} of 4 digits chosen`, `已选 ${picked.length} / 4 个数字`) : L(`${picked.length} of 6 chosen`, `已选 ${picked.length} / 6`) : sure ? L(`Lock ${shown}? You can't change ${FOUR ? 'it' : 'them'} afterwards.`, `锁定 ${shown}？之后不能更改。`) : FOUR ? L('All four digits chosen', '四个数字已选好') : L('All six chosen', '六个号码已选好')}</p>
    ${me?.name ? sure && !left ? `<button type="button" class="btn" data-do="yes">${FOUR ? L('Yes, lock it', '确定锁定') : L('Yes, lock them', '确定锁定')}</button><button type="button" class="btn quiet" data-do="no">${L('Not yet', '再想想')}</button>` : `<button type="button" class="btn" data-do="lock"${left ? ' disabled' : ''}>${FOUR ? L('Lock in my number', '锁定我的号码') : L('Lock in my numbers', '锁定我的号码')}</button>`
      : `<a class="btn" href="${FOUR ? '4d-' : ''}methods.html#login" data-do="login">${me ? L(`Choose a username to lock ${FOUR ? 'it' : 'them'} in`, '选用户名后锁定') : L(`Log in to lock ${FOUR ? 'it' : 'them'} in`, '登录后锁定')}</a>`}</div>`;
}

// 4D: the four places, then the digits to fill them from left to right.
const keys = () => `<div class="slots big" aria-label="${L('Your number', '您的号码')}">${[0, 1, 2, 3].map(i => `<b class="${i === picked.length ? 'next' : ''}">${picked[i] ?? ''}</b>`).join('')}</div>
    <div class="feel keys" role="group" aria-label="${L('Digits 0 to 9', '数字 0 至 9')}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => `<button type="button" data-n="${n}"${picked.length === 4 ? ' disabled' : ''}>${n}</button>`).join('')}</div>
    <p><button type="button" class="btn quiet" data-do="back"${picked.length ? '' : ' disabled'}>${L('Take back the last digit', '取消最后一个数字')}</button></p>`;
const table = (draws, matches, rate) => `<dl class="facts"><div><dt>${draws[0]}</dt><dd>${draws[1]}</dd></div><div><dt>${FOUR ? L('digits right a draw', '平均每期对位') : L('matches a draw', '平均每期对中')}</dt><dd>${rate.toFixed(2)}</dd></div><div><dt>${FOUR ? L('digits right from luck alone', '单凭运气每期对位') : L('matches a draw from luck alone', '单凭运气每期对中')}</dt><dd>${MEAN.toFixed(2)}</dd></div></dl>`;
function mine() {
  const done = (me?.picks || []).filter(p => p.matches !== null && p.win), n = done.length; $('mine').hidden = !n; if (!n) return;
  const total = done.reduce((s, p) => s + p.matches, 0), p = LUCK.person(n, total), many = Math.max(1, +stats.strong);
  const verdict = n < ENOUGH ? L(`Too early to say. ${ENOUGH - n} more ${ENOUGH - n === 1 ? 'draw' : 'draws'} before your record can stand out.`, `现在下结论还太早。再参加 ${ENOUGH - n} 期，您的记录才可能算突出。`)
    : p < BAR / many ? L('Your record stands out. Now it has to happen again over your next 20 draws.', '您的记录很突出。接下来 20 期需要再次做到。') : L("So far this is within what luck does.", '目前仍在运气的范围内。');
  const rows = done.map(x => `<div class="draw"><h3>${L(`Draw ${+x.draw}, ${day(x.date)}`, `第 ${+x.draw} 期，${day(x.date)}`)}</h3><div class="pair"><div><small>${FOUR ? L('1st prize', '头奖') : L('Winning numbers', '中奖号码')}</small>${balls(FOUR ? x.win : x.win.slice().sort((a, b) => a - b))}</div><div><small>${FOUR ? L(`You had ${x.matches} ${x.matches === 1 ? 'digit' : 'digits'} right`, `您对位 ${x.matches} 个数字`) : L(`You matched ${x.matches}`, `您对中 ${x.matches} 个`)}</small>${balls(x.numbers, x.win)}</div></div></div>`);
  $('record').innerHTML = table([L('draws scored', '已计分期数'), n], total, total / n) + `<p>${L(`Luck alone does this well or better ${as(p)}. `, `单凭运气，${as(p)}能达到或超过这个成绩。`)}<strong>${verdict}</strong></p>
    <div class="past">${rows.slice(0, 3).join('')}</div>${n > 3 ? `<details><summary>${L(`${n - 3} earlier ${n === 4 ? 'draw' : 'draws'}`, `更早的 ${n - 3} 期`)}</summary><div class="past">${rows.slice(3).join('')}</div></details>` : ''}`;
}

function everyone() {
  $('all').hidden = false; const s = stats, joined = s.next?.picks || 0, so = L(`${joined.toLocaleString('en-SG')} ${joined === 1 ? 'person has' : 'people have'} locked in a pick for draw ${s.next?.draw}.`, `第 ${s.next?.draw} 期已有 ${joined.toLocaleString('en-SG')} 人锁定选号。`);
  if (!+s.picks) { $('everyone').innerHTML = `<p>${L('No draws scored yet.', '尚未有开彩计分。')}${L(' ', '')}${s.next ? so : ''}</p>`; return; }
  const p = LUCK.group(+s.picks, +s.matches, +s.spread);
  $('everyone').innerHTML = table([L(`picks in ${+s.draws} ${+s.draws === 1 ? 'draw' : 'draws'}`, `${+s.draws} 期的选号组数`), (+s.picks).toLocaleString('en-SG')], +s.matches, s.matches / s.picks)
    + `<p>${L(`Luck alone does this well or better ${as(p)}. `, `单凭运气，${as(p)}能达到或超过这个成绩。`)}<strong>${s.draws < ENOUGH ? L('Too early to say.', '现在下结论还太早。') : p < BAR ? L('As a group, this stands out. It now has to happen again.', '整体成绩突出，接下来需要再次做到。') : L('No sign of a sixth sense in the group so far.', '目前整体没有第六感的迹象。')}</strong></p>`
    + (s.best ? `<p>${L(`${+s.strong} ${+s.strong === 1 ? 'person has' : 'people have'} played ${ENOUGH} draws or more. The best averages ${(s.best.matches / s.best.draws).toFixed(2)} ${FOUR ? 'digits right' : 'matches'} over ${+s.best.draws} draws. Luck alone would produce someone that good ${as(1 - (1 - LUCK.person(+s.best.draws, +s.best.matches)) ** +s.strong)}.`, `已有 ${+s.strong} 人参加 ${ENOUGH} 期或以上。最好的一位在 ${+s.best.draws} 期中平均${FOUR ? '对位' : '对中'} ${(s.best.matches / s.best.draws).toFixed(2)} 个。单凭运气，${as(1 - (1 - LUCK.person(+s.best.draws, +s.best.matches)) ** +s.strong)}会出现这样的人。`)}</p>` : '') + (s.next ? `<p class="small">${so}</p>` : '');
}

async function load() {
  stats = await G.stats(); me = M.ready && await M.ready() ? await G.mine() : null;
  now(); mine(); everyone();
}
$('now').addEventListener('click', async e => {
  const b = e.target.closest('button,a'); if (!b) return; const n = b.dataset.n === undefined ? null : +b.dataset.n, go = b.dataset.do; let next = n !== null ? `[data-n="${n}"]` : '';
  if (go === 'login') { keep(); try { sessionStorage.setItem('toto-back', FOUR ? '4d-gut' : 'gut'); } catch {} return; }      // methods.js brings them back
  tell('');
  if (FOUR && n !== null) { if (picked.length < 4) picked.push(n); if (picked.length === 4) next = '[data-do=lock],[data-do=login]'; sure = false; keep(); }
  else if (n) { if (picked.includes(n)) picked = picked.filter(x => x !== n); else if (picked.length < 6) picked.push(n); else return tell(L('You already have six. Tap one to take it out.', '您已选了六个。点一下其中一个可以取消。')); sure = false; keep(); }
  if (go === 'back') { picked.pop(); sure = false; keep(); next = picked.length ? '[data-do=back]' : '[data-n]'; }
  if (go === 'lock') { sure = true; next = '[data-do=yes]'; } if (go === 'no') { sure = false; next = '[data-do=lock]'; }
  if (go === 'yes') {
    b.disabled = true;
    try { await G.save(stats.next.draw, picked); picked = []; sure = false; keep(); await load(); $('now').scrollIntoView({block: 'center'}); }
    catch (x) { console.error(x); sure = false; await load().catch(() => {}); tell(Lang.tr(x.message) || L('Something went wrong. Please try again.', '出了点问题，请再试一次。'), true); }
    return;
  }
  now(); if (next) $('now').querySelector(next)?.focus({preventScroll: true});
});
if (!G) $('now').innerHTML = `<h2>${L("The test isn't open yet", '测试尚未开放')}</h2>`;
else {
  load().catch(e => { console.error(e); $('now').innerHTML = `<h2>${L("The test didn't load", '测试未能载入')}</h2><p>${L('Please refresh the page.', '请刷新页面。')}</p>`; });
  M.onChange?.(() => load().catch(console.error));
}
}
