/* The Hourly training page. The numbers come from training.json on the repository's training branch, or training-GAME.json for another game. 4d-training.html is the same page for 4D. agent/train.py rewrites them after every run,
   so the page is up to date without publishing the site again. tests/test_training.js checks the timing and the wording of formulas. */
const Training = (() => {
  const CHANCE = 36 / 49;                                      // average matches by luck in Singapore's 6/49
  // How much the average of one replay varies by luck, in a game with n balls.
  const spread = (n, draws) => Math.sqrt(36 / n * (n - 6) / n * (n - 6) / (n - 1) / draws);
  const SPREAD_4D = draws => Math.sqrt(4 * .09 / 23 / draws);           // the same for 4D: digits in the right place, over 23 numbers
  const MIN = 6e4, TEN = 10 * MIN;
  // The database looks every 10 minutes, at 3, 13, 23... past, and starts a run once the last one began 55 minutes ago (supabase/functions/update-timer).
  const next = started => Math.ceil((started + 55 * MIN - 3 * MIN) / TEN) * TEN + 3 * MIN;
  // before: waiting. running: due, and results take about 5 minutes. late: nothing has come 20 minutes after it was due.
  const state = (started, now) => { const due = next(started); return {due, is: now < due ? 'before' : now < due + 20 * MIN ? 'running' : 'late'}; };
  const parts = f => [...new Set(typeof f === 'string' ? [f] : f.slice(1).flatMap(parts))];
  // A formula in words. names(ingredient) and steps are passed in, so the test can use them too.
  const words = (f, names, steps) => {
    if (typeof f === 'string') return names(f);
    const [word] = steps[f[0]], x = f.slice(1).map(p => words(p, names, steps));
    return x.length === 1 ? `${word} (${x[0]})` : /^[+−×]$/.test(word) ? f.slice(1).map((p, i) => typeof p === 'string' ? x[i] : `(${x[i]})`).join(` ${word} `) : `${word} (${x.join(', ')})`;
  };
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  // Places the dots of one lane so that none overlap: each goes as near the middle line as it can.
  const swarm = (xs, r) => { const put = []; return xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]).map(([x, i]) => {
    let y = 0; for (let k = 0; put.some(p => (p[0] - x) ** 2 + (p[1] - y) ** 2 < (2 * r) ** 2); k++) y = (k % 2 ? 1 : -1) * Math.ceil((k + 1) / 2) * r * .5;
    put.push([x, y]); return {i, x, y}; }).sort((a, b) => a.i - b.i); };
  // The real history's place among the made-up ones that are replayed as often, once each has been played 3 times. t: {real: [replays, total], 0: [...], ...}
  const place = (t, twins = 20) => { const {real, ...x} = t || {}, all = Object.values(x), avg = ([n, sum]) => sum / n; return !real || all.length < twins || all.some(([n]) => n < 3) ? null : 1 + all.filter(y => avg(y) > avg(real)).length; };
  // The name of a run's file: 2026-12-30T11:45:40+08:00 is 20261230114540, as in keep() in agent/train.py.
  const code = ended => ended.replace(/\D/g, '').slice(0, 14);
  // What each formula of a replay earned: its draws, its average, and the matches it scored above luck, best first. path: [[formula, draws, average, first, last], ...]
  const earned = (path, chance) => { const m = new Map(); for (const [f, n, a] of path) { const k = JSON.stringify(f), x = m.get(k) || {formula: f, draws: 0, sum: 0}; x.draws += n; x.sum += n * a; m.set(k, x); }
    return [...m.values()].map(x => ({formula: x.formula, draws: x.draws, average: x.sum / x.draws, gain: x.sum - x.draws * chance})).sort((a, b) => b.gain - a.gain); };
  return {code, earned, place, CHANCE, spread, SPREAD_4D, next, state, parts, words, mean, swarm};
})();
if (typeof module !== 'undefined') module.exports = Training;
else if (document.getElementById('training')) {                    // the home page borrows only the part above
const $ = i => document.getElementById(i), main = $('training'), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const LOCALE = L('en-SG', 'zh-CN'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let game = Games.now, chance = Training.CHANCE, shelves = SHELF, INFO = {};
const name = k => INFO[k] ? INFO[k][0] : k;
// 4D is scored on digits in the right place, not on matches, and its scores vary about ten times less.
const say = (en, zh) => game.digits ? L(en.replace(/matches a draw/g, 'digits right per number').replace(/\bmatches\b/g, 'digits right'), zh.replace(/每期平均对中/g, '每个号码平均对位').replace(/每期对中/g, '每个号码对位').replace(/平均对中/g, '平均对位')) : L(en, zh);
const fine = () => game.digits ? .1 : 1, title = () => game.digits ? game.my ? game.name : '4D' : game.my ? game.name : 'TOTO', file = () => game.digits ? `training-4d-${game.id}.json` : game.my ? `training-${game.id}.json` : 'training.json';
const many = n => Number(n).toLocaleString('en-SG'), avg = x => Number(x).toFixed(game.digits ? 4 : 3), when = (s, o) => new Intl.DateTimeFormat(LOCALE, {timeZone: 'Asia/Singapore', ...o}).format(new Date(s));
const clock = s => when(s, {hour: 'numeric', minute: '2-digit'}), day = s => when(s, {day: 'numeric', month: 'short'}), cash = Games.cash;
const SIDES = [['real', L('Real draws', '真实开彩')], ['fake', L('Made-up draws', '虚构开彩')]], tag = k => `<i class="tag is-${k}"></i>`;
let data = null, started = 0, asked = 0;

// ---------- the countdown ----------
function tick() {
  if (!started) return;
  const now = Date.now(), {due, is} = Training.state(started, now), left = Math.max(0, Math.ceil((due - now) / 1000)), box = $('next');
  const mode = box.dataset.is, clockText = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  if (mode !== is + due) {
    box.dataset.is = is + due;
    box.innerHTML = is === 'before' ? `<p>${L('Next training in', '距离下次训练')}</p><b aria-live="off"></b><p>${L(`At about ${clock(due)}, Singapore time. It trains every hour.`, `约新加坡时间 ${clock(due)} 开始，每小时训练一次。`)}</p><i></i><p class="small"></p>`
      : is === 'running' ? `<p>${L('Next training', '下次训练')}</p><b class="word">${L('Should be running now', '应该正在进行')}</b><p>${L('Its results appear here by themselves, usually within 10 minutes.', '结果会自动显示在这里，通常在 10 分钟内。')}</p><i></i><p class="small"></p>`
      : `<p>${L('Next training', '下次训练')}</p><b class="word">${L('Running late', '有所延迟')}</b><p>${L(`It was due at about ${clock(due)}. This page keeps checking.`, `原定约 ${clock(due)} 开始。本页会继续查看。`)}</p><i></i><p class="small"></p>`;
    box.querySelector('.small').textContent = L(`Last trained ${day(data.updated)}, ${clock(data.updated)}`, `上次训练：${day(data.updated)} ${clock(data.updated)}`);
  }
  if (is === 'before') box.querySelector('b').textContent = clockText;
  box.style.setProperty('--done', Math.min(100, (now - started) / (due - started) * 100) + '%');
  if (is !== 'before' && !document.hidden && now - asked > 6e4) load();
}

// ---------- the last run ----------
const RUN = 'run' in main.dataset ? new URLSearchParams(location.search).get('run') || '-' : null, page = () => `${game.digits ? '4d-' : ''}training`;      // the page of one past run
const BACK = !RUN && (new URLSearchParams(location.search).get('at') || location.hash === '#hours' && '-'); if (BACK) history.scrollRestoration = 'manual';      // the run a visitor comes back from
function last(d) {
  const r = d.last, R = Training.mean(r.real.scores), F = Training.mean(r.fake.scores), gap = R - F, n = r.real.scores.length, mins = Math.max(1, Math.round((new Date(r.ended) - new Date(r.started)) / 6e4));
  if (!RUN) $('last-title').innerHTML = Math.abs(gap) < .002 * fine() ? L('Last training: real and <span class="whole">made-up</span> draws finished level', '上次训练：真实与虚构开彩不分上下') : gap > 0 ? L('Last training: real draws finished slightly ahead', '上次训练：真实开彩略为领先') : L('Last training: <span class="whole">made-up</span> draws finished slightly ahead', '上次训练：虚构开彩略为领先');
  if (!RUN) $('last-text').textContent = L(`It ended on ${day(r.ended)} at ${clock(r.ended)} and took ${mins} ${mins === 1 ? 'minute' : 'minutes'}. If ${title()} held a pattern the agent could use, real draws would stay ahead hour after hour. One hour proves nothing, because luck moves both sides too.`, `训练于 ${day(r.ended)} ${clock(r.ended)} 结束，用时 ${mins} 分钟。如果 ${title()} 有智能体能利用的规律，真实开彩会一小时接一小时地保持领先。单单一小时不能证明什么，因为运气也会让两边有高有低。`);
  $('last-numbers').innerHTML = [[many(r.formulas), L('formulas tried on real past draws', '个公式在真实过往开彩上试过')], [avg(R), tag('real') + say('matches a draw on real draws', '真实开彩每期平均对中')], [avg(F), tag('fake') + say('matches a draw on made-up draws', '虚构开彩每期平均对中')], [avg(chance), say('matches a draw by pure chance', '纯凭运气每期平均对中')]].map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');
  $('last').hidden = false; race(r, true); read(r);
  $('best-text').textContent = L(`Each side ran ${n} replays, and these scored highest. Three always come out on top, even on made-up draws where there is nothing to find. So a place here isn't a prediction.`, `每边各进行 ${n} 次重演，以下得分最高。即使在毫无规律的虚构开彩上，也总有三个名列前茅，所以上榜并不是预测。`);
  $('duel').innerHTML = SIDES.map(([k, t]) => `<h3>${tag(k)}${t}</h3>`).join('') + [0, 1, 2].flatMap(i => SIDES.map(([k, t]) => r[k].top[i] ? entry(r[k].top[i], i, k, t) : '<div></div>')).join('');
  $('best').hidden = false; lights();
}
// A Malaysian draw is named by its date, 20261230.
const drawn = k => when(String(k).replace(/(....)(..)(..)/, '$1-$2-$3T12:00:00+08:00'), {day: 'numeric', month: 'short', year: 'numeric'});
// 4D: the number it picked on its best day, and the winning number that came closest.
function moment4d(m) {
  const hits = [...m.ticket].filter((x, i) => x === m.win[i]).length, at = m.draw && (game.my ? drawn(m.draw) : L(`draw ${+m.draw}`, `第 ${+m.draw} 期`));
  return `<p>${L(`Its best moment: ${hits} of 4 digits in place against ${esc(m.win)}, ${at ? `${game.my ? 'on' : 'in'} ${at}` : 'in a made-up draw'}.`, `最佳一刻：${at || '一期虚构开彩'}，与 ${esc(m.win)} 有 ${hits} 位相同。`)}</p><span class="mini">${[...m.ticket].map((x, i) => `<b class="${x === m.win[i] ? 'hit' : ''}">${+x}</b>`).join('')}</span>`;
}
function entry(e, i, k, side) {
  const p = Training.parts(e.formula), m = e.moment, hits = game.digits ? 0 : m.ticket.filter(x => m.win.includes(x)).length, luck = Math.round(e.luck ?? e.draws * Games.chance(game));
  return `<article class="entry is-${k}"><header><i>${i + 1}</i><div><span class="versus">${side}</span><b>${avg(e.average)}</b><span>${say('matches a draw, on average', '每期平均对中')}</span></div></header>
    <canvas data-hits="${esc(e.hits)}" data-side="${k}" role="img" aria-label="${L(`${+e.wins} wins in ${+e.draws} past draws`, `${+e.draws} 期中赢 ${+e.wins} 次`)}"></canvas>
    <p>${L(`<strong>${+e.wins} ${game.digits ? 'any-order wins' : 'wins'}</strong> in ${many(e.draws)} draws. Luck gives about ${luck}. Simulated money${game.digits ? ' on Big' : ''}: ${cash(e.money)}.`, `${many(e.draws)} 期中<strong>${game.digits ? '不计顺序' : ''}赢 ${+e.wins} 次</strong>，单凭运气约 ${luck} 次。模拟金额${game.digits ? '（大）' : ''}：${cash(e.money)}。`)}</p>
    ${e.path ? played(e) : `<p>${L(p.length === 1 ? 'Its latest formula looks at one thing:' : `Its latest formula looks at ${p.length} things:`, `它最新的公式参考 ${p.length} 项：`)}</p>
    <ul class="uses">${p.map(x => `<li><b>${esc(name(x))}</b>${INFO[x] ? `<span>${L(', ', '，')}${esc(INFO[x][1])}</span>` : ''}</li>`).join('')}</ul>
    <details><summary>${L('See the exact formula', '查看完整公式')}</summary><code>${esc(Training.words(e.formula, name, STEPS))}</code></details>`}
    <div class="luck">${game.digits ? moment4d(m) : `<p>${m.draw && game.my ? L(`Its best moment: ${hits} matches on ${drawn(m.draw)}.`, `最佳一刻：${drawn(m.draw)}对中 ${hits} 个。`) : m.draw ? L(`Its best moment: ${hits} matches in draw ${+m.draw}.`, `最佳一刻：第 ${+m.draw} 期对中 ${hits} 个。`) : L(`Its best moment: ${hits} matches in a made-up draw.`, `最佳一刻：在一期虚构开彩中对中 ${hits} 个。`)}</p><span class="mini">${m.ticket.map(x => `<b class="${m.win.includes(x) ? 'hit' : ''}">${+x}</b>`).join('')}</span>`}</div></article>`;
}

const uses = f => `<ul class="uses">${Training.parts(f).map(x => `<li><b>${esc(name(x))}</b>${INFO[x] ? `<span>${L(', ', '，')}${esc(INFO[x][1])}</span>` : ''}</li>`).join('')}</ul>`;
// On the page of one run: which of the replay's formulas earned its score. A replay changes its formula as it goes.
function played(e) {
  const all = Training.earned(e.path, chance), [f] = all;
  return `<p>${all.length === 1 ? L('It played one formula all the way, built from:', '它从头到尾只用一个公式，由以下材料组成：') : L(`It played ${all.length} formulas, one after another. The one that earned the most averaged <strong>${avg(f.average)}</strong> over ${many(f.draws)} draws and was built from:`, `它先后用了 ${all.length} 个公式。贡献最大的一个在 ${many(f.draws)} 期中平均 <strong>${avg(f.average)}</strong>，由以下材料组成：`)}</p>${uses(f.formula)}
    <details><summary>${L('See the exact formula', '查看完整公式')}</summary><code>${esc(Training.words(f.formula, name, STEPS))}</code></details>
    ${all.length > 1 ? `<details><summary>${L(`See all ${all.length} formulas`, `查看全部 ${all.length} 个公式`)}</summary><ol class="played">${all.map(x => `<li><b>${avg(x.average)}</b> <span>${L(`over ${many(x.draws)} draws`, `（${many(x.draws)} 期）`)}</span><code>${esc(Training.words(x.formula, name, STEPS))}</code></li>`).join('')}</ol></details>` : ''}`;
}

// One light for each draw the replay played, in order. Wins glow.
function lights() {
  const paint = (cv, upto) => {
    const hits = cv.dataset.hits, w = cv.clientWidth, cols = Math.max(30, Math.floor(w / (hits.length > 1500 ? 7 : 11))), s = w / cols, h = Math.ceil(hits.length / cols) * s, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!w) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + 'px'; }
    const c = cv.getContext('2d'), col = getComputedStyle(cv).getPropertyValue('--c').trim(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    for (let i = 0; i < hits.length; i++) {
      const x = (i % cols + .5) * s, y = (Math.floor(i / cols) + .5) * s, n = +hits[i], on = i < upto, win = n >= 3 && on;
      c.globalAlpha = on ? [.13, .26, .46, 1][Math.min(3, n)] : .07; c.fillStyle = win ? col : '#c9d0ea'; c.shadowColor = col; c.shadowBlur = win ? 9 * dpr : 0;
      c.beginPath(); c.arc(x, y, s * (win ? .42 : .24), 0, 7); c.fill();
    }
  };
  const seen = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; seen.unobserve(e.target);
    const cv = e.target, n = cv.dataset.hits.length; if (still) return; const t0 = performance.now();
    (function run(t) { const u = Math.min(1, (t - t0) / 1800); cv.dataset.done = u; paint(cv, u * n); if (u < 1 && cv.isConnected) requestAnimationFrame(run); })(t0); }), {threshold: .4});
  const sized = new ResizeObserver(es => es.forEach(e => paint(e.target, (still ? 1 : +e.target.dataset.done || 0) * e.target.dataset.hits.length)));
  document.querySelectorAll('#duel canvas').forEach(cv => { sized.observe(cv); seen.observe(cv); });
}

// ---------- the race ----------
function hint(box, x, y, html) {
  let t = box.querySelector('.tip'); if (!html) return void t?.remove();
  if (!t) { t = document.createElement('div'); t.className = 'tip'; box.append(t); }
  t.innerHTML = html; const half = t.offsetWidth / 2; t.style.left = Math.max(half, Math.min(box.clientWidth - half, x)) + 'px'; t.style.top = y + 'px';
}
// The chart in plain words, with what this run shows.
function read(r) {
  const s = r.real.scores, n = s.length, R = Training.mean(s), F = Training.mean(r.fake.scores), past = s.filter(x => x > chance).length, c = avg(chance), b = game.balls;
  const usual = 2 * (game.digits ? Training.SPREAD_4D(draws) : Training.spread(b, draws)), far = R - chance;       // every real replay plays the same draws, so many of them are no surer than one
  const rows = [
    [L('One dot', '一个圆点'), L('One replay. The agent goes through past draws without seeing the results, picks with formulas it writes itself, and gets a score.', '一次重演。智能体在看不到结果的情况下走过往期开彩，用自己写的公式选号，然后得到一个分数。')],
    [L('Left to right', '左右位置'), game.digits ? L("The score: how many of a winning number's 4 digits it had in the right place, on average. Only left and right count. Dots sit higher or lower just so they don't overlap.", '得分：中奖号码的 4 位数字中，平均有几位对位。只看左右；上下错开只是为了不重叠。')
      : L("The score: how many of the 6 winning numbers it matched, on average. Only left and right count. Dots sit higher or lower just so they don't overlap.", '得分：6 个中奖号码中，平均对中几个。只看左右；上下错开只是为了不重叠。')],
    [L(`Dashed line, ${c}`, `虚线 ${c}`), game.digits ? L('Pure luck. Each digit has a 1 in 10 chance of being right, and there are 4 digits: 4 × 1/10 = 0.4.', '纯凭运气。每位数字有十分之一的机会猜对，共 4 位：4 × 1/10 = 0.4。')
      : L(`Pure luck. Each of the 6 numbers it picks has a 6 in ${b} chance of being drawn: 6 × 6/${b} = about ${c}.`, `纯凭运气。所选 6 个号码各有 6/${b} 的机会开出：6 × 6/${b}，约 ${c}。`)],
    [tag('real') + L('Orange row', '橙色一行'), L('Real past draws.', '真实的过往开彩。')],
    [tag('fake') + L('Blue row', '蓝色一行'), L('Made-up random draws with no pattern in them. They show what luck alone looks like.', '随机虚构的开彩，其中没有规律，用来显示单凭运气会是什么样子。')],
    ['1, 2, 3', L('The best three replays in each row.', '每行得分最高的三次重演。')],
    [L('A real pattern', '若真有规律'), L('The orange dots would sit clearly to the right of both the line and the blue dots, run after run. One orange dot past the line can just be luck.', '橙点会一次又一次明显落在虚线和蓝点的右边。单单一个橙点越过虚线，可能只是运气。')]];
  $('read').innerHTML = `<h4>${L('How to read this', '怎样看这张图')}</h4><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><p><strong>${L('This run:', '本次训练：')}</strong> ${L(`${past} of ${n} orange dots ${past === 1 ? 'is' : 'are'} to the right of the line. Real draws averaged ${avg(R)}, made-up draws ${avg(F)}, and luck gives ${c}.`, `${n} 个橙点中有 ${past} 个在虚线右边。真实开彩平均 ${avg(R)}，虚构开彩平均 ${avg(F)}，运气为 ${c}。`)} ${
    RUN ? L('The chart is zoomed in, so small gaps look big.', '图表经过放大，小差距看起来会很大。')          // the top of the page has said the rest
    : Math.abs(far) <= usual ? L('Real draws are as close to the line as luck usually lands. The chart is zoomed in, so small gaps look big.', '真实开彩与虚线的距离在运气的正常范围内。图表经过放大，小差距看起来会很大。')
    : far > 0 ? L('Real draws are further right than luck usually lands. That only means something if it lasts, run after run.', '真实开彩比运气通常的范围更靠右。只有一次又一次保持，才有意义。') : L('Real draws did worse than luck usually does, so there is nothing here to use.', '真实开彩比运气通常的范围更差，所以没有可利用的规律。')}</p>`;
}
let raceSeen = false;
function race(r, fresh) {
  const box = $('race'), w = box.clientWidth; if (!w) return;
  const all = [...r.real.scores, ...r.fake.scores], off = Math.max(.035 * fine(), ...all.map(x => Math.abs(x - chance))) * 1.12, small = w < 560, left = small ? 6 : 140, right = 14, X = v => left + (v - chance + off) / (2 * off) * (w - left - right);
  const rad = Math.min(small ? 6.5 : 9, Math.max(3, 60 / Math.sqrt(r.real.scores.length))), top = 34, put = SIDES.map(([k]) => Training.swarm(r[k].scores.map(X), rad + .8)), H = Math.min(200, Math.max(small ? 100 : 96, 2 * (Math.max(...put.flat().map(p => Math.abs(p.y))) + Math.max(rad, 10)) + (small ? 48 : 24))), laneY = i => top + i * (H + 12) + (small ? 22 : 0) / 2, C = X(chance);
  let svg = '';
  SIDES.forEach(([k, t], lane) => {
    const s = r[k].scores, y0 = laneY(lane), mid = y0 + H / 2, order = s.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    svg += `<rect class="lane" x="0" y="${y0}" width="${w}" height="${H}" rx="14"/><text class="strong" x="${small ? 12 : 16}" y="${small ? y0 + 20 : mid - 4}">${t}</text><text x="${small ? w - 12 : 16}" y="${small ? y0 + 20 : mid + 16}" ${small ? 'text-anchor="end"' : ''}>${L('average ', '平均 ')}${avg(Training.mean(s))}</text>`;
    svg += `<g class="dots start is-${k}">` + put[lane].sort((a, b) => order.indexOf(b.i) - order.indexOf(a.i)).map(p => { const place = order.indexOf(p.i), first = place < 3, y = mid + (small ? 8 : 0) + Math.max(-H / 2 + rad, Math.min(H / 2 - rad - 8, p.y));
      return `<g class="${first ? 'top' : ''}" data-v="${s[p.i]}" data-p="${place + 1}" data-x="${p.x}" data-y="${y}" style="transform:translate(${p.x}px,${y}px);--home:translate(${C}px,${mid}px);--w:${(p.i % 26) * 28}ms"><circle r="${first ? Math.max(rad, 10) : rad}"/>${first ? `<text y="4.5">${place + 1}</text>` : ''}</g>`; }).join('') + '</g>';
  });
  const end = laneY(1) + H, marks = [-1, 1].map(s => chance + s * off * .8);
  svg += `<line class="chance" x1="${C}" x2="${C}" y1="${top - 8}" y2="${end + 6}"/><text class="strong" x="${C}" y="${top - 15}" text-anchor="middle">${L('chance', '运气')} ${avg(chance)}</text>` + marks.map(v => `<text x="${X(v)}" y="${end + 22}" text-anchor="middle">${avg(v)}</text>`).join('') + `<text x="${C}" y="${end + 22}" text-anchor="middle">${small ? say('matches a draw', '每期对中') : say('average matches a draw', '每期平均对中')}</text>`;
  box.innerHTML = `<svg height="${end + 30}" viewBox="0 0 ${w} ${end + 30}" role="img" aria-label="${esc(say(`${r.real.scores.length} replays on real draws averaged ${avg(Training.mean(r.real.scores))} matches, and ${r.fake.scores.length} on made-up draws averaged ${avg(Training.mean(r.fake.scores))}. Chance is ${avg(chance)}.`, `真实开彩 ${r.real.scores.length} 次重演平均对中 ${avg(Training.mean(r.real.scores))} 个，虚构开彩 ${r.fake.scores.length} 次平均 ${avg(Training.mean(r.fake.scores))} 个。运气为 ${avg(chance)}。`))}">${svg}</svg>`;
  const go = () => { box.getBoundingClientRect(); requestAnimationFrame(() => box.querySelectorAll('.dots').forEach(g => g.classList.remove('start'))); };
  if (still || (raceSeen && !fresh)) return void box.querySelectorAll('.dots').forEach(g => g.classList.remove('start'));
  if (raceSeen) return go();
  new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); raceSeen = true; go(); } }, {threshold: .35}).observe(box);
}
$('again').addEventListener('click', () => { raceSeen = true; race(data.last, true); });
if (still) $('again').hidden = true;
$('race').addEventListener('pointermove', e => {
  const box = $('race'), b = box.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, far = 26 ** 2;
  box.querySelectorAll('.dots g').forEach(g => { const d = (g.dataset.x - x) ** 2 + (g.dataset.y - y) ** 2; if (d < far) { far = d; best = g; } });
  hint(box, best && +best.dataset.x, best && +best.dataset.y, best && `<b>${avg(best.dataset.v)}</b> ${say('matches a draw', '每期对中')}<br>${L(`place ${+best.dataset.p} on this side`, `本边第 ${+best.dataset.p} 名`)}`);
});
$('race').addEventListener('pointerleave', () => hint($('race')));

// ---------- hour by hour ----------
function hours(d) {
  const u = d.runs || []; if (!u.length) return;
  $('hours').hidden = false;
  const tot = k => d[k].total / d[k].replays;
  $('hours-text').textContent = say(`Over all ${many(d.real.replays)} replays since these ingredients were set: ${avg(tot('real'))} matches a draw on real draws, ${avg(tot('fake'))} on made-up draws and ${avg(chance)} by chance. Every real replay goes through the same past draws, so their scores move together and a small lead there isn't evidence.`,
    `自采用现有材料以来共 ${many(d.real.replays)} 次重演：真实开彩每期平均对中 ${avg(tot('real'))} 个，虚构开彩 ${avg(tot('fake'))} 个，运气为 ${avg(chance)} 个。真实开彩的每次重演都经过同样的过往开彩，得分会一同变动，所以小幅领先不算证据。`);
  $('hours-key').innerHTML = SIDES.map(([k, t]) => `<span class="is-${k}">${tag(k)}${t}</span>`).join('') + `<span><i class="dash"></i>${L('chance', '运气')}</span><span><i class="zone"></i>${L('where luck usually lands', '运气通常的范围')}</span>`;
  $('hours-table').innerHTML = `<table><thead><tr>${[L('Run ended', '结束时间'), L('Formulas', '公式'), SIDES[0][1], SIDES[1][1], L('Details', '详情')].map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${[...u].reverse().map(x => `<tr><td>${day(x.ended)}, ${clock(x.ended)}</td><td>${many(x.formulas)}</td><td>${avg(x.real[1])}</td><td>${avg(x.fake[1])}</td><td><a href="${page()}-run.html?game=${game.id}&run=${Training.code(x.ended)}">${L('Open', '打开')}<span class="sr"> ${day(x.ended)}, ${clock(x.ended)}</span></a></td></tr>`).join('')}</tbody></table>`;
  chart(u);
  if (BACK && !hours.went) { hours.went = true; pick(BACK); rest($('hours-plot')); }
}
// Back from the page of one run, by its link or the browser's own button: the chart is in view again with that run picked.
// The chart is only here once the numbers are, and the parts above it can still grow, so it stays put for 3 seconds or until the visitor does something.
function rest(el) {
  const go = () => el.scrollIntoView({block: 'center', behavior: 'instant'}), watch = new ResizeObserver(go), does = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const stop = () => { watch.disconnect(); does.forEach(k => removeEventListener(k, stop)); };
  go(); watch.observe(document.body); does.forEach(k => addEventListener(k, stop, {passive: true})); setTimeout(stop, 3000);
}
const back = code => `?game=${game.id}&at=${code}#hours`, leave = code => { try { history.replaceState(history.state, '', back(code)); } catch {} };
const open = x => { const code = Training.code(x.ended); leave(code); location.href = `${page()}-run.html?game=${game.id}&run=${code}`; };
$('hours-table')?.addEventListener('click', e => { const a = e.target.closest('a'); if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) leave(new URL(a.href).searchParams.get('run')); });
let pick = () => {};                                              // picks a run on the chart by its code
let draws = 749;                                                  // blind draws in one replay
function chart(u) {
  const box = $('hours-plot'), w = box.clientWidth, H = 280, l = 48, r = 14, t = 14, b = 34; if (!w) return;
  const T = u.map(x => +new Date(x.ended)), luck = x => 1.96 * (game.digits ? Training.SPREAD_4D(draws) : Training.spread(game.balls, draws)) / Math.sqrt(x.real[0]), span = Math.max(T[T.length - 1] - T[0], 36e5), off = Math.max(.012 * fine(), ...u.flatMap(x => [Math.abs(x.real[1] - chance), Math.abs(x.fake[1] - chance), luck(x)])) * 1.1;
  const X = v => u.length === 1 ? (l + w - r) / 2 : l + 8 + (v - T[0]) / span * (w - l - r - 16), Y = v => t + (chance + off - v) / (2 * off) * (H - t - b);
  const band = u.map((x, i) => `${X(T[i])},${Y(chance + luck(x))}`).concat(u.map((x, i) => `${X(T[i])},${Y(chance - luck(x))}`).reverse()).join(' ');
  let s = [-.8, .8].map(k => chance + k * off).map(v => `<line class="grid" x1="${l}" x2="${w - r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="0" y="${Y(v) + 5}">${avg(v)}</text>`).join('') + `<polygon class="luckband" points="${band}"/><line class="chance" x1="${l}" x2="${w - r}" y1="${Y(chance)}" y2="${Y(chance)}"/><text x="0" y="${Y(chance) + 5}">${avg(chance)}</text>`;
  // A line joins runs that followed each other. A long gap means the timer missed some hours, so the line stops there.
  for (const [k] of [...SIDES].reverse()) s += `<path class="line is-${k}" d="${u.map((x, i) => `${i && T[i] - T[i - 1] < 2.5 * 36e5 ? 'L' : 'M'}${X(T[i])} ${Y(x[k][1])}`).join('')}"/>` + u.map((x, i) => `<circle class="spot is-${k}" cx="${X(T[i])}" cy="${Y(x[k][1])}" r="${u.length > 40 ? 3 : 5}"/>`).join('');
  let edge = -Infinity; u.forEach((x, i) => { const p = X(T[i]), lastOne = i === u.length - 1; if ((p - edge > 84 && (lastOne || X(T[u.length - 1]) - p > 84)) || lastOne) { s += `<text x="${p}" y="${H - 8}" text-anchor="${lastOne && u.length > 1 ? 'end' : i || u.length === 1 ? 'middle' : 'start'}">${clock(x.ended)}</text>`; edge = p; } });
  box.innerHTML = `<svg height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${say('Average matches a draw in each run, on real and made-up draws. The table below has the numbers.', '每次训练在真实与虚构开彩上的每期平均对中数，数字见下方表格。')}">${s}<line class="grid cross" y1="${t}" y2="${H - b}" visibility="hidden"/></svg>`;
  // A mouse sees the numbers first, and a click opens the run. On a phone the points are only a few pixels apart, so a tap picks the
  // nearest one and the bar under the chart opens it or steps to the run beside it. The device's own word for what it is can be wrong, so any touch counts.
  const svg = box.querySelector('svg'), cross = box.querySelector('.cross'); let touch = matchMedia('(any-pointer: coarse)').matches && !matchMedia('(any-hover: hover)').matches, shown = -1, bar = null;
  const at = e => { const b = box.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, close = far => u.reduce((a, x, i) => far(i) < far(a) ? i : a, 0);
  const over = e => { const [x] = at(e); return close(i => Math.abs(X(T[i]) - x)); }, tapped = e => { const [x, y] = at(e); return close(i => Math.min(...SIDES.map(([k]) => Math.hypot(X(T[i]) - x, Y(u[i][k][1]) - y)))); };
  const look = i => { const g = u[i]; shown = i; cross.setAttribute('x1', X(T[i])); cross.setAttribute('x2', X(T[i])); cross.setAttribute('visibility', 'visible');
    hint(box, X(T[i]), Math.min(Y(g.real[1]), Y(g.fake[1])), `${day(g.ended)}, ${clock(g.ended)}<br>${SIDES.map(([k, n]) => `${tag(k)}<b>${avg(g[k][1])}</b> ${n}`).join('<br>')}${touch ? '' : `<br><em>${L('Click to see its formulas', '点击查看公式')}</em>`}`);
    if (bar) tell(); };
  const tell = () => { const some = shown >= 0; bar.innerHTML = `<button type="button" class="btn quiet" data-step="-1" aria-label="${L('Training before', '上一次训练')}"${some && shown ? '' : ' disabled'}>‹</button>`
    + (some ? `<button type="button" class="btn" data-open>${L('See the formulas', '查看公式')}</button>` : `<p>${L('Tap a point to see its formulas', '点一下图上的点，查看公式')}</p>`)
    + `<button type="button" class="btn quiet" data-step="1" aria-label="${L('Training after', '下一次训练')}"${some && shown < u.length - 1 ? '' : ' disabled'}>›</button>`; };
  const fingers = () => { touch = true; if (bar) return; bar = document.createElement('div'); bar.className = 'pickbar'; box.append(bar); tell();
    bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('open' in b.dataset) return open(u[shown]); const step = b.dataset.step; look(shown + +step); (bar.querySelector(`[data-step="${step}"]:enabled`) || bar.querySelector('[data-open]')).focus({preventScroll: true}); }; };
  if (touch) fingers();
  box.ontouchstart = fingers;
  pick = code => { const i = u.findIndex(x => Training.code(x.ended) === code); if (i >= 0) look(i); };
  svg.onclick = e => touch ? look(tapped(e)) : open(u[over(e)]);
  svg.onpointermove = e => { if (!touch) look(over(e)); };
  svg.onpointerleave = () => { if (!touch) { hint(box); cross.setAttribute('visibility', 'hidden'); } };
}

// ---------- the loop: a light goes round the five steps, and the list beside it follows ----------
if (!RUN) {
  const C = 190, Rr = 142, at = u => [C + Rr * Math.sin(u * 2 * Math.PI), C - Rr * Math.cos(u * 2 * Math.PI)], len = 2 * Math.PI * Rr, steps = [...$('steps').children];
  $('ring').innerHTML = `<svg viewBox="0 0 380 380"><circle class="orbit" cx="${C}" cy="${C}" r="${Rr}"/><circle class="trail" cx="${C}" cy="${C}" r="${Rr}" stroke-dasharray="${len * .16} ${len}" transform="rotate(-90 ${C} ${C})"/><circle class="light" r="7"/>${steps.map((_, i) => { const [x, y] = at(i / 5); return `<g class="node"><circle cx="${x}" cy="${y}" r="27"/><text x="${x}" y="${y + 7}">${i + 1}</text></g>`; }).join('')}<text class="core" x="${C}" y="${C + 4}" id="ring-draws"></text><text class="core sub" x="${C}" y="${C + 28}">${L('past draws, replayed', '期过往开彩重演')}</text></svg>`;
  const nodes = [...document.querySelectorAll('#ring .node')], light = document.querySelector('#ring .light'), trail = document.querySelector('#ring .trail'); let on = -1, t0 = 0, seen = false;
  const show = u => { const [x, y] = at(u), i = Math.floor(u * 5 + .12) % 5; light.setAttribute('cx', x); light.setAttribute('cy', y); trail.setAttribute('transform', `rotate(${u * 360 - 90 - 57.6} ${C} ${C})`); if (i !== on) { on = i; [nodes, steps].forEach(a => a.forEach((n, j) => n.classList.toggle('on', j === i))); } };
  // It rests a while at each step, so there is time to read.
  const frame = t => { if (!seen) return; t0 ||= t; const p = (t - t0) / 3400 % 5, i = Math.floor(p), k = Math.max(0, (p - i - .68) / .32); show(((i + k * k * (3 - 2 * k)) / 5) % 1); requestAnimationFrame(frame); };
  show(0); if (!still) new IntersectionObserver(es => { const now = es[es.length - 1].isIntersecting; if (now && !seen) { seen = true; requestAnimationFrame(frame); } seen = now; }).observe($('ring'));
}

// ---------- how the search itself gets better ----------
let debate = null;
function ways(d) {
  const T = d && d.twins && Training.place(d.twins), n = d?.drills?.replays, pct = ([k, sum]) => Math.round(sum / k * 100), by = d?.learned?.debate, both = by && by[0]?.[0] >= 30 && by[1]?.[0] >= 30;
  const card = (title, text, now) => `<article class="entry"><h3>${title}</h3><p>${text}</p>${now ? `<p class="luck">${now}</p>` : ''}</article>`;
  const list = debate ? `<details><summary>${L('See the formulas they kept', '查看保留的公式')}</summary><ul class="uses">${debate[game.digits ? '4d' : 'toto'].map(x => `<li><b>${esc(x.by)}</b><span>${L(', ', '，')}${esc(Training.words(x.formula, name, STEPS))}</span></li>`).join('')}</ul></details>` : '';
  $('ways').innerHTML = `<h2>${L('How it learns to search better', '它如何学会更好地搜索')}</h2><p>${L('Recursive self-improvement means the agent also improves the way it looks for formulas. These methods were added on 30 December 2026.', '递归自我改进，是指智能体连寻找公式的方式也一并改进。以下方法于 2026 年 12 月 30 日加入。')}</p><div class="ways">` + [
    card(L('Practice drills', '练习题'), L('We hide a faint pattern in random draws and let the agent search for it blind. Because we know the pattern is there, we can see which search settings really find it. The agent learns its settings only from these drills, not from lucky scores on real draws.', '我们在随机开彩中藏入一个微弱的规律，让智能体在看不到结果的情况下寻找。因为确知规律存在，就能看出哪些搜索设定真正有效。智能体只从练习题学习设定，不受真实开彩上的侥幸得分影响。'),
      n ? L(`So far it has found <strong>${pct([n, d.drills.total])}%</strong> of what was hidden, over ${many(n)} ${n === 1 ? 'drill' : 'drills'}.`, `至今做了 ${many(n)} 道练习题，找出了所藏规律的 <strong>${pct([n, d.drills.total])}%</strong>。`) : L('The first drills are still to come.', '首批练习题尚未进行。')),
    card(L('Twenty made-up rivals', '二十段虚构历史'), L('There is only one real history, and it is replayed again and again. So the agent also replays 20 made-up histories again and again, then ranks the real one among them. A real pattern should hold first place. Luck alone puts it first about once in 21 times.', '真实历史只有一段，而且反复重演。所以智能体也反复重演 20 段虚构历史，再看真实历史排第几。若真有规律，它应稳居第一；单凭运气，约 21 次中也有 1 次排第一。'),
      T ? L(`Right now the real history is in place <strong>${T} of 21</strong>.`, `目前真实历史在 21 段中排<strong>第 ${T}</strong>。`) : L('The ranking appears once every made-up history has been replayed 3 times.', '每段虚构历史各重演 3 次后，排名就会显示。')),
    card(L('A debate between AI models', 'AI 模型辩论'), L("Models from OpenAI and Alibaba (Qwen) debated with Claude, without seeing any results. They proposed formulas, attacked each other's and voted. In the first round, with a Google model too, they criticised the training itself. That led to the drills and the rivals. Some replays start from the debate's formulas and some from nothing, and the drills show which works better.", 'OpenAI 与阿里巴巴（Qwen）的模型和 Claude 在看不到任何开彩结果的情况下辩论：各自提出公式、互相质疑，再投票。第一轮还有 Google 的模型参与，专门批评训练方法本身，练习题与虚构历史由此而来。部分重演从辩论所得的公式开始，部分从零开始，由练习题判断哪种更好。') + ` <a href="https://github.com/shen0080/toto-agent/blob/main/docs/debates/2026-12-30.md">${L('Read the debate', '阅读辩论')}</a>`,
      (both ? L(`In the drills, replays that start from the debate find ${pct(by[1])}% of the pattern. Those that start from nothing find ${pct(by[0])}%.`, `在练习题中，从辩论公式开始的重演找出 ${pct(by[1])}% 的规律，从零开始的找出 ${pct(by[0])}%。`) : L('It is too early to say if the debate helps.', '辩论是否有帮助，目前言之尚早。')) + list),
    card(L('Tried and dropped', '试过后放弃'), L('Two more ideas found no more of the hidden patterns, so the agent does not use them. One let the best 5, 20 or 60 formulas vote together. The other kept only formulas that did well in every quarter of the past.', '另有两个想法没能找出更多所藏的规律，因此不采用：一是让最好的 5、20 或 60 个公式一起投票；二是只保留在过往每个四分之一时段都表现良好的公式。'))].join('') + '</div>';
}
if (!RUN) fetch(main.dataset.from.replace(/training\/$/, 'main/agent/debate.json')).then(r => r.ok ? r.json() : null).then(x => { debate = x; ways(data); }).catch(() => {});

// ---------- the ingredients ----------
function shelf(used) {
  $('ingredients-text').textContent = L(`A formula mixes some of ${Object.keys(INFO).length} ingredients. ${game.digits ? 'Before a draw, each one gives every digit from 0 to 9 a value in each of the four places. The highest total in each place becomes the pick.' : `Each one gives every number from 1 to ${game.balls} a value before a draw, and the six highest totals become the pick.`}${used.size ? ' An orange dot marks what the best 3 on real draws used.' : ''}`, `公式由 ${Object.keys(INFO).length} 种材料中的几种混合而成。${game.digits ? '每种材料在开彩前为四个位的每个数字 0 至 9 给出一个数值，每一位总值最高的数字就是选号。' : `每种材料在开彩前为 1 至 ${game.balls} 的每个号码给出一个数值，总值最高的六个就是选号。`}${used.size ? '橙色圆点标示真实开彩前三名所用的材料。' : ''}`);
  $('shelf').innerHTML = shelves.map(([t, x]) => `<details class="group-of"${innerWidth > 620 ? ' open' : ''}><summary>${t}</summary><ul class="uses">${Object.entries(x).map(([k, [n, why]]) => `<li class="${used.has(k) ? 'used' : ''}"><b>${n}</b><span>${L(', ', '，')}${why}</span></li>`).join('')}</ul></details>`).join('');
}

async function load() {
  asked = Date.now(); const g = game;
  try {
    const r = await fetch(main.dataset.from + file(), {cache: 'no-cache'}); if (!r.ok) throw Error(r.status);
    const d = await r.json(); if (g !== game || data && data.updated === d.updated) return;
    data = d; started = +new Date(d.last ? d.last.started : d.updated); $('next').dataset.is = ''; tick();
    if (d.last) { draws = d.last.real.top[0].draws; $('ring-draws').textContent = many(draws); last(d); }
    hours(d); ways(d); shelf(new Set(d.last ? d.last.real.top.flatMap(e => Training.parts(e.formula)) : []));
  } catch (e) { console.error(e); if (g === game && !data) $('next').innerHTML = `<p>${L("The latest training didn't load. This page tries again every minute.", '最新的训练未能载入，本页每分钟会再试一次。')}</p>`; }
}
// ---------- one past run, opened from a point on the chart ----------
function story(r, runs) {
  const R = Training.mean(r.real.scores), n = r.real.scores.length, one = game.digits ? Training.SPREAD_4D(draws) : Training.spread(game.balls, draws), luck = 1.96 * one / Math.sqrt(n), far = R - chance, out = Math.abs(far) > luck, text = [];
  text.push(out ? L(`Real draws averaged <strong>${avg(R)}</strong>, ${far > 0 ? 'above' : 'below'} where luck usually lands (${avg(chance - luck)} to ${avg(chance + luck)}).`, `真实开彩平均 <strong>${avg(R)}</strong>，${far > 0 ? '高于' : '低于'}运气通常的范围（${avg(chance - luck)} 至 ${avg(chance + luck)}）。`)
    : L(`Real draws averaged <strong>${avg(R)}</strong>, inside the range where luck usually lands (${avg(chance - luck)} to ${avg(chance + luck)}).`, `真实开彩平均 <strong>${avg(R)}</strong>，在运气通常的范围内（${avg(chance - luck)} 至 ${avg(chance + luck)}）。`));
  // ingredients that every one of the best replays had in the formula that earned it the most
  const top = r.real.top.map(e => Training.parts(e.path ? Training.earned(e.path, chance)[0].formula : e.formula)), same = top.length > 1 ? top[0].filter(x => top.every(p => p.includes(x))) : [];
  if (same.length) text.push(L(`Its best ${top.length} replays had ${same.length === 1 ? 'one ingredient' : `${same.length} ingredients`} in common: ${same.map(x => `<strong>${esc(name(x))}</strong>${INFO[x] ? ` (${esc(INFO[x][1])})` : ''}`).join(', ')}.`, `得分最高的 ${top.length} 次重演有 ${same.length} 种共同材料：${same.map(x => `<strong>${esc(name(x))}</strong>${INFO[x] ? `（${esc(INFO[x][1])}）` : ''}`).join('、')}。`));
  const lead = text.length;
  if (out) text.push(L(`${n <= 8 ? `Only ${n} replays ran on real draws, so a few lucky ones move the average a lot. ` : ''}Every real replay plays the same past draws, so when an ingredient happens to suit them, several scores rise or fall together.`, `${n <= 8 ? `这次真实开彩只有 ${n} 次重演，几次好运就会大幅拉动平均。` : ''}每次真实重演都经过同样的过往开彩，某种材料碰巧合适时，几个得分会一起升降。`));
  const later = runs.filter(x => +new Date(x.ended) > +new Date(r.ended)), k = later.reduce((s, x) => s + x.real[0], 0);
  if (out && k) text.push(L(`The ${later.length === 1 ? 'training' : `${later.length} trainings`} after it averaged ${avg(later.reduce((s, x) => s + x.real[0] * x.real[1], 0) / k)}. Chance is ${avg(chance)}.`, `其后 ${later.length} 次训练平均 ${avg(later.reduce((s, x) => s + x.real[0] * x.real[1], 0) / k)}，运气为 ${avg(chance)}。`));
  text.push(L('A formula counts as better only if it wins on future draws.', '公式要在未来开彩中胜出，才算真正更好。'));
  $('story').innerHTML = text.slice(0, lead).join(' '); $('why').innerHTML = text.slice(lead).join(' ');
}
async function past() {
  const titled = r => { $('run-title').innerHTML = L(`The training of <span class="whole">${day(r.ended)}</span>, <span class="whole">${clock(r.ended)}</span>`, `${day(r.ended)} ${clock(r.ended)} 的训练`); document.title = `${$('run-title').textContent}, ${game.name}`; $('run-game').textContent = game.name; };
  const base = main.dataset.from, link = (x, t) => `<a href="${page()}-run.html?game=${game.id}&run=${Training.code(x.ended)}">${t}<small>${day(x.ended)}, ${clock(x.ended)}</small></a>`;
  $('back').href = page() + '.html' + back(RUN);
  if (game.my) $('note').textContent = Games.country[game.country].note(game.by);
  try {
    const get = async f => { const r = await fetch(base + f, {cache: 'no-cache'}); if (!r.ok) throw Error(r.status); return r.json(); };
    const [r, d] = await Promise.all([get(`runs/${file().slice(0, -5)}/${/^\d{14}$/.test(RUN) ? RUN : '-'}.json`).catch(e => { console.error(e); }), get(file()).catch(() => ({}))]), runs = d.runs || [], at = runs.findIndex(x => Training.code(x.ended) === RUN);
    $('beside').innerHTML = (at > 0 ? link(runs[at - 1], L('Training before', '上一次训练')) : '') + (at >= 0 && at < runs.length - 1 ? link(runs[at + 1], L('Training after', '下一次训练')) : '');
    if (!r && at >= 0) { const x = runs[at], n = Date.now() - new Date(x.ended) < 6e5; titled(x); $('story').textContent = n ? L('Its details are still being saved. Try again in a few minutes.', '详情仍在保存，请过几分钟再试。') : L(`Real draws averaged ${avg(x.real[1])} and made-up draws ${avg(x.fake[1])}, but this training ran before we kept the formulas, so we can't show them.`, `真实开彩平均 ${avg(x.real[1])}，虚构开彩平均 ${avg(x.fake[1])}。这次训练时尚未保存公式，因此无法显示。`); return; }
    if (!r) throw Error('no such training');
    data = {last: r}; draws = r.real.top[0].draws;
    titled(r);
    story(r, runs); last(data);
    if (!r.real.top[0].path) $('best-text').textContent += L(' This training ran before we kept every formula a replay plays, so only its latest one is shown. That may not be the one that earned the score.', ' 这次训练时尚未保存每次重演所用的全部公式，因此只显示最新的一个，它未必是得分的主要来源。');
  } catch (e) { console.error(e); $('run-title').textContent = L("We can't show this training", '无法显示这次训练'); $('story').textContent = L('The chart keeps the last 72 trainings, so an older one is gone. Otherwise, try again in a minute.', '图表只保留最近 72 次训练，更早的已移除。若非如此，请稍后再试。'); }
}

// Each game has its own training. The last game's numbers go before the next one's are loaded.
if (RUN && !new URLSearchParams(location.search).get('game')) location.replace(location.pathname.replace('-run', ''));       // no game named, so nothing to open
else Games.follow(g => {
  game = g; chance = g.digits ? .4 : 36 / g.balls; shelves = shelfFor(g); INFO = Object.assign({}, ...shelves.map(s => s[1])); data = null; started = 0;
  if (RUN) return void past();
  ['last', 'best', 'hours'].forEach(i => { $(i).hidden = true; }); $('ring-draws').textContent = ''; $('next').dataset.is = ''; $('next').innerHTML = `<p>${L('Loading the latest training…', '正在载入最新训练…')}</p>`;
  ways(null); shelf(new Set()); load();
});
if (!RUN) setInterval(() => data ? tick() : Date.now() - asked > 6e4 && load(), 1000);
if (!RUN) document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
let width = innerWidth; addEventListener('resize', () => { if (innerWidth === width || !data) return; width = innerWidth; if (data.last) race(data.last); if (data.runs?.length) chart(data.runs); });
}
