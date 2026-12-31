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
// ---------- 八字 luck index: the member's saved pillars against the next draw's day (in bazi.js) ----------
const PILLAR = [L('year', '年'), L('month', '月'), L('day', '日'), L('hour', '时')], signed = n => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0', zh = c => `<b lang="zh">${c}</b>`, many = a => new Intl.ListFormat(LOCALE, {type: 'conjunction'}).format(a);
function sign(x, day) {
  const mine = x.i === undefined ? '' : zh(Bazi.cell(me.bazi[x.i]).branch), at = PILLAR[x.i], stem = zh(Bazi.cell(me.bazi[2]).stem), d = zh(day.stem), b = zh(day.branch);
  if (x.kind === 'elements') return L(`${x.helpful} of the draw's 8 characters ${x.helpful === 1 ? 'is an element' : 'are elements'} that help${x.helpful === 1 ? 's' : ''} you (${many(x.good.map(e => ELEMENTS[e]))}). The draw day counts three times as much as the rest.`, `开彩八字中有 ${x.helpful} 个字属于对您有利的五行（${x.good.map(e => ELEMENTS[e]).join('、')}）。开彩日柱的比重是其他柱的三倍。`);
  return {
    bond: () => L(`Your day master ${stem} combines with the day's ${d} (五合).`, `您的日主${stem}与当日天干${d}相合（五合）。`),
    attack: () => L(`The day's ${d} attacks your day master ${stem} (七杀).`, `当日天干${d}克您的日主${stem}（七杀）。`),
    noble: () => L(`The day's ${b} is your nobleman star (天乙贵人).`, `当日地支${b}是您的天乙贵人。`),
    pair: () => L(`${mine} in your ${at} pillar pairs with the day's ${b} (六合).`, `您${at}柱的${mine}与当日地支${b}六合。`),
    trio: () => L(`${mine} in your ${at} pillar is in the same trio as the day's ${b} (三合).`, `您${at}柱的${mine}与当日地支${b}同属三合。`),
    clash: () => L(`${mine} in your ${at} pillar clashes with the day's ${b} (六冲).`, `您${at}柱的${mine}与当日地支${b}相冲（六冲）。`),
    harm: () => L(`${mine} in your ${at} pillar harms the day's ${b} (六害).`, `您${at}柱的${mine}与当日地支${b}相害（六害）。`)
  }[x.kind]();
}
// The 盲派 index (blind-luck.js). mine and at: the member's branch that takes part, and its pillar.
function blindSign(x, day) {
  const mine = x.i === undefined ? '' : zh(Bazi.cell(me.bazi[x.i]).branch), at = PILLAR[x.i], stem = zh(Bazi.cell(me.bazi[2]).stem), d = zh(day.stem), b = zh(day.branch), c = x.part === 'stem' ? d : b, un = x.branch === undefined ? '' : zh(Bazi.cell(x.branch).branch);
  const side = x.host ? L(' This is your own side.', '这是您的主位。') : L(' This is the outer side, so it counts less.', '这是宾位，比重较小。');
  return {
    wealth: () => L(`The day's ${c} is your 财.`, `当日的${c}是您的财星。`), source: () => L(`The day's ${c} is your 食伤, which makes 财.`, `当日的${c}是您的食伤，能生财。`), rival: () => L(`The day's ${c} is your 比劫, which competes for 财.`, `当日的${c}是您的比劫，会争财。`),
    take: () => L(`Your day master ${stem} combines with the day's 财, ${d}.`, `您的日主${stem}与当日的财星${d}相合。`),
    open: () => L(`The day's ${b} clashes with ${mine} in your ${at} pillar and opens your 财库.`, `当日的${b}冲开您${at}柱的财库${mine}。`) + side,
    hurt: () => L(`The day's ${b} clashes with ${mine} in your ${at} pillar, which is your 禄.`, `当日的${b}冲您${at}柱的禄神${mine}。`) + side,
    clash: () => L(`The day's ${b} clashes with ${mine} in your ${at} pillar.`, `当日的${b}冲您${at}柱的${mine}。`),
    join: () => L(`The day's ${b} joins ${mine} in your ${at} pillar (六合).`, `当日的${b}与您${at}柱的${mine}六合。`) + side,
    half: () => L(`The day's ${b} and ${mine} in your ${at} pillar make half a 三合.`, `当日的${b}与您${at}柱的${mine}半三合。`) + side,
    pierce: () => L(`The day's ${b} pierces ${mine} in your ${at} pillar (穿).`, `当日的${b}穿您${at}柱的${mine}。`) + side,
    arrive: () => L(`Your ${at} pillar and the next one imply ${un}, a 财 that isn't written in your chart (拱夹), and the day brings it.`, `您的${at}柱与下一柱拱夹出命局没有的财星${un}，当日正好到位。`),
    hidden: () => L(`${mine} in your ${at} pillar and the day's ${b} imply ${un}, a hidden 财 (拱夹).`, `您${at}柱的${mine}与当日的${b}拱夹出暗财${un}。`)
  }[x.kind]();
}
function luck() {
  const n = stats.next, page = `${FOUR ? '4d-' : ''}methods.html`, title = n ? L(`Are you lucky on ${day(n.date)}?`, `${day(n.date)}，您走运吗？`) : L('Is the next draw your lucky day?', '下一期开彩日，您走运吗？'); $('luck').hidden = false;
  if (!me?.name) { $('luck-index').innerHTML = `<h2>${title}</h2><p>${L('Your luck index compares your 八字 with the day of the draw and gives you a score out of 100. It needs your 八字, so log in first, then add your birth date.', '幸运指数把您的八字与开彩日对照，满分 100 分。测算需要您的八字，请先登录，再输入出生日期。')}</p><p><a class="btn" href="${page}#login" data-do="login">${me ? L('Choose a username first', '请先选用户名') : L('Log in to test your luck', '登录后测运气')}</a></p>`; return; }
  if (!me.bazi) { $('luck-index').innerHTML = `<h2>${title}</h2><p>${L("You haven't saved your 八字 yet, so we can't test your luck. Get your 八字 from your birth date and time, press Save, then come back here for your score out of 100.", '您还没有保存八字，因此无法测算运气。请用出生日期和时间排出八字，按“保存到我的账户”，再回到这里查看满分 100 分的幸运指数。')}</p><p><a class="btn" href="${page}#bazi">${L('Get my 八字', '排我的八字')}</a></p>`; return; }
  if (!n) { $('luck-index').innerHTML = `<h2>${title}</h2><p>${L('Your luck index appears here once the next draw opens.', '下一期开放后，您的幸运指数会显示在这里。')}</p>`; return; }
  const old = LuckIndex.on(me.bazi, n.date), blind = BlindLuck.on(me.bazi, n.date), today = Bazi.cell(old.theirs[2]);
  const VERDICT = {lucky: L('Lucky day', '走运'), even: L('Neither lucky nor unlucky', '平平'), unlucky: L('Not your lucky day', '不走运')};
  const one = (name, asks, x, start, say) => `<div><h3>${name}</h3><p class="small">${asks}</p><p class="score"><b>${x.score}</b> / 100</p><p class="verdict">${VERDICT[x.verdict]}</p><div class="gauge" aria-hidden="true"><i style="width:${x.score}%"></i></div>
    <ul class="signs"><li><span>${L('Everyone starts at', '起始分')}</span><b>${start}</b></li>${x.signs.map(s => `<li><span>${say(s, today, x)}</span><b>${signed(s.points)}</b></li>`).join('')}</ul></div>`;
  const pair = old.verdict === blind.verdict ? L('The two schools agree on this day.', '两派对这一天的看法一致。') : L('The two schools read this day differently, because they ask different questions.', '两派对这一天的看法不同，因为它们看的重点不同。');
  $('luck-index').innerHTML = `<h2>${title}</h2><p>${L(`Your 八字 against a ${zh(today.stem + today.branch)} day, read in two ways. ${pair}`, `您的八字对照${zh(today.stem + today.branch)}日，用两派的看法来读。${pair}`)}</p>
    <div class="index two">${one(L('Traditional 八字', '传统八字'), L('Does the day suit you? It goes by whether your day master is strong or weak.', '这一天适合您吗？以日主的强弱来判断。'), old, 50, sign)}${one(L('盲派 (blind school) 八字', '盲派八字'), L(`Does the day bring wealth (财) to you? Your 财 is ${ELEMENTS[blind.wealth]}. Your day and hour pillars count most, as your own side.`, `这一天会把财带到您这边吗？您的财星属${ELEMENTS[blind.wealth]}。日柱和时柱是您自己的一方（主位），比重最大。`), blind, BlindLuck.START, blindSign)}</div>
    <p class="small">${L(`${LuckIndex.LUCKY} or more is lucky, below ${LuckIndex.UNLUCKY} is unlucky. `, `${LuckIndex.LUCKY} 分或以上为走运，低于 ${LuckIndex.UNLUCKY} 分为不走运。`)}${L("The signs come from the two traditions, but the points are our own, and a 八字 master may read the day differently, above all in 盲派, which relies on the reader's judgment. The draw is random, so a high score doesn't improve your odds and isn't a reason to bet more. Your browser works this out. We don't save the scores, and nobody else sees them.", '这些征象出自两派传统，分数则由我们自订，命理师可能有不同判断，盲派尤其讲究师傅的功力。开彩是随机的，分数高不会提高中奖机会，也不是多下注的理由。指数由您的浏览器计算，我们不会保存，其他人也看不到。')}</p>`;
}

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
  now(); luck(); mine(); everyone();
}
// methods.js brings them back after logging in
const leaving = () => { keep(); try { sessionStorage.setItem('toto-back', FOUR ? '4d-gut' : 'gut'); } catch {} };
$('luck').addEventListener('click', e => { if (e.target.closest('[data-do=login]')) leaving(); });
$('now').addEventListener('click', async e => {
  const b = e.target.closest('button,a'); if (!b) return; const n = b.dataset.n === undefined ? null : +b.dataset.n, go = b.dataset.do; let next = n !== null ? `[data-n="${n}"]` : '';
  if (go === 'login') return leaving();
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
