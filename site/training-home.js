/* The home page's chapter about the hourly training: a countdown, how many formulas the last run tried, and its replays as dots.
   On the 4D home page it is the Singapore 4D training. Same data and timing as training.html. Nothing is loaded until the chapter is near the screen, and it reads well without the numbers. */
{
const from = 'https://raw.githubusercontent.com/shen0080/toto-agent/training/' + (window.SITE_SIDE === '4d' ? 'training-4d-singapore.json' : 'training.json'), part = document.getElementById('trains'), $ = i => document.getElementById(i), FOUR = window.SITE_SIDE === '4d', avg = x => x.toFixed(FOUR ? 4 : 3);      // 4D scores vary about ten times less
let data = null, asked = 0, near = false;
function draw() {
  const r = data.last; if (!r) return;
  const C = FOUR ? .4 : Training.CHANCE, all = [...r.real.scores, ...r.fake.scores], off = Math.max(FOUR ? .0035 : .035, ...all.map(x => Math.abs(x - C))) * 1.06, X = v => (50 + (v - C) / off * 48).toFixed(2) + '%';
  const sides = [['real', L('Real draws', '真实开彩')], ['fake', L('Made-up draws', '虚构开彩')]];
  $('trains-race').innerHTML = sides.map(([k, t]) => `<div class="is-${k}"><p><span>${t}</span><b>${avg(Training.mean(r[k].scores))}</b></p><div class="track" aria-hidden="true">${r[k].scores.map((v, i) => `<i style="--x:${X(v)};--w:${i % 30 * 25}ms"></i>`).join('')}</div></div>`).join('') + `<p class="small">${FOUR ? L(`Each dot is one replay in the last Singapore 4D run. The line is chance, ${avg(C)} digits right per number.`, `每个圆点是上次新加坡 4D 训练的一次重演，竖线是运气：每个号码平均对位 ${avg(C)} 个数字。`) : L(`Each dot is one replay in the last Singapore run. The line is chance, ${avg(C)} matches a draw.`, `每个圆点是上次新加坡 TOTO 训练的一次重演，竖线是运气：每期平均对中 ${avg(C)} 个。`)}</p>`;
  $('trains-tried').textContent = r.formulas.toLocaleString('en-SG');
  $('trains-race').hidden = false; $('trains-tried').parentElement.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => $('trains-race').classList.add('go')));
}
function tick() {
  if (!data || document.hidden || !near) return;
  const now = Date.now(), {due, is} = Training.state(+new Date(data.last ? data.last.started : data.updated), now), left = Math.max(0, Math.ceil((due - now) / 1000));
  $('trains-next').textContent = is === 'before' ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : is === 'running' ? L('now', '进行中') : L('late', '延迟');
  $('trains-facts').hidden = false;
  if (is !== 'before' && now - asked > 6e4) load();
}
async function load() {
  asked = Date.now();
  try { const r = await fetch(from, {cache: 'no-cache'}); if (!r.ok) throw Error(r.status); const d = await r.json(); if (data?.updated === d.updated) return; data = d; $('trains-race').classList.remove('go'); draw(); tick(); }
  catch (e) { console.error(e); }
}
new IntersectionObserver(es => { near = es[es.length - 1].isIntersecting; if (near && !data && Date.now() - asked > 6e4) load(); else if (near) tick(); }, {rootMargin: '30%'}).observe(part);
setInterval(tick, 1000);
}
