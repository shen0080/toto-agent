/* The methods page: sign in, see your methods, design a new one. */
{
const $ = i => document.getElementById(i), M = window.Members, esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const cash = x => (x < 0 ? '−' : x > 0 ? '+' : '') + 'S$' + Math.abs(x).toLocaleString('en-SG', {maximumFractionDigits: 2});
const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
const chance = b => [3, 4, 5, 6].reduce((s, k) => s + C(6, k) * C(43, b - k) / C(49, b), 0);     // of 3 or more matches with b numbers
const betName = b => b > 6 ? `System ${b}` : 'Ordinary bet', price = b => `S$${C(b, 6).toLocaleString('en-SG')} a draw`;
const PROVIDERS = {google: 'Google', facebook: 'Facebook', apple: 'Apple', azure: 'Microsoft', github: 'GitHub'};
const MIX = {odd_even: 'half odd, half even', low_high: 'half 1–24, half 25–49'}, CHECKS = {plum_blossom: 'Plum Blossom check', bazi_element: 'BaZi check'};
const GROUPS = FAMILIES.map(([f, ks]) => [f, ks.filter(k => !k.endsWith('_vote'))]);
const tell = (id, text, bad) => { $(id).textContent = text; $(id).classList.toggle('bad', !!bad); };
// Runs a form's action once at a time and shows what went wrong next to it.
const act = (msg, f) => async e => {
  e.preventDefault(); const b = e.submitter || e.currentTarget; if (b.disabled) return; b.disabled = true; tell(msg, '');
  try { await f(e); } catch (x) { tell(msg, x.message || 'Something went wrong. Please try again.', true); } finally { b.disabled = b.id === 'save' && me?.methods?.length >= 3; }
};

let me = null, talk = [];
function show(id) { for (const s of ['closed', 'signin', 'naming', 'member']) $(s).hidden = s !== id; }
// The title bar on every page shows this name in place of its Log in and Sign up buttons.
function remember(name) { try { name ? localStorage.setItem('toto-member', name) : localStorage.removeItem('toto-member'); } catch {} dispatchEvent(new Event('toto-member')); }
// Signing up and logging in are the same step, because there is no password. Only the words differ.
function words() {
  const login = location.hash === '#login';
  $('signin-title').textContent = login ? 'Log in' : 'Sign up';
  $('signin-lead').textContent = login ? "Welcome back. Use the same way you joined. There's no password." : "It's free, and there's no password to remember.";
  $('signin-swap').innerHTML = login ? 'New here? <a href="#signup">Sign up</a>' : 'Already a member? <a href="#login">Log in</a>';
}
const asked = () => ['#login', '#signup'].includes(location.hash);
addEventListener('hashchange', () => { words(); if (asked() && !$('signin').hidden) $('signin').scrollIntoView(); });
async function load() {
  if (!await M.ready()) { me = null; remember(''); words(); const first = $('signin').hidden; show('signin'); if (first && asked()) $('signin').scrollIntoView(); return; }
  me = await M.me(); remember(me.name || 'Your account');
  if (!me.name) return show('naming');
  const first = $('member').hidden;
  show('member'); if (first && location.hash === '#maker') $('maker').scrollIntoView();
  $('hello').textContent = `${me.name}'s methods`;
  const free = 3 - me.methods.length;
  $('slots').textContent = free === 3 ? "You don't have a method yet. Design your first one below." : free ? `You can add ${free} more.` : 'You have 3 methods, the most you can run at once. Retire one to add another.';
  $('save').disabled = !free; $('mine').innerHTML = me.methods.map(card).join('');
}
function recipe(r) {
  const w = Object.entries(r.weights).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${NAMES[k]?.[0] || k} ${v}`);
  return [w.join(', '), r.own.length && `own numbers ${r.own.join(', ')}`, r.avoid.length && `avoids ${r.avoid.join(', ')}`, MIX[r.mix], CHECKS[r.check]].filter(Boolean).join('; ');
}
function card(m) {
  const done = m.tickets.filter(t => t.prize !== null), last = m.tickets[0], sum = k => done.reduce((s, t) => s + +t[k], 0), b = m.rules.bet;
  return `<article data-id="${+m.id}"><h3>${esc(m.name)}</h3><p class="small">${betName(b)}, ${price(b)}, simulated. ${esc(recipe(m.rules))}.</p>
    ${last ? `<p>Draw ${+last.draw}, ${esc(last.date)}${last.prize === null ? '' : `, ${+last.matches} matched`}</p><span class="mini">${last.numbers.map(n => `<b>${+n}</b>`).join('')}</span>` : '<p>Its first numbers are saved on the next update, before the next draw.</p>'}
    <dl><div><dt>Net score</dt><dd>${cash(sum('prize') - sum('cost')) }</dd></div><div><dt>Draws</dt><dd>${done.length}</dd></div><div><dt>Wins</dt><dd>${done.filter(t => t.prize > 0).length}</dd></div></dl>
    <p class="small">${m.replay_wins === null ? 'A test on past draws is coming with the next update.' : `On 1,048 past draws it would have matched 3 or more ${+m.replay_wins} times. Random picks average ${(1048 * chance(b)).toFixed(1)}. Past draws don't count for the ranking.`}</p>
    <div class="acts"><button class="btn quiet" data-do="rename">Rename</button><button class="btn quiet" data-do="retire">Retire</button></div><div class="ask"></div></article>`;
}
$('mine').addEventListener('click', async e => {
  const b = e.target.closest('[data-do]'); if (!b) return;
  const a = b.closest('article'), m = me.methods.find(x => x.id === +a.dataset.id), ask = a.querySelector('.ask'), go = b.dataset.do;
  if (go === 'cancel') return void (ask.innerHTML = '');
  if (go === 'rename') { ask.innerHTML = `<form><label for="rn${m.id}">New name</label><div class="inline"><input id="rn${m.id}" value="${esc(m.name)}" required minlength="3" maxlength="40"><button class="btn">Save name</button></div></form><p class="msg" role="status"></p>`; return ask.querySelector('input').focus(); }
  if (go === 'retire') { ask.innerHTML = `<p>Its score leaves the ranking and can't be brought back.</p><div class="acts"><button class="btn" data-do="retire-yes">Retire it</button><button class="btn quiet" data-do="cancel">Keep it</button></div><p class="msg" role="status"></p>`; return; }
  b.disabled = true;
  try { await M.retire(m.id); await load(); } catch (x) { b.disabled = false; ask.querySelector('.msg').textContent = x.message; }
});
$('mine').addEventListener('submit', async e => {
  e.preventDefault(); const id = +e.target.closest('article').dataset.id, out = e.target.parentElement.querySelector('.msg');
  try { await M.rename(id, e.target.querySelector('input').value); await load(); } catch (x) { out.textContent = x.message; }
});

// ---------- the settings form ----------
$('bet').innerHTML = [6, 7, 8, 9, 10, 11, 12].map(b => `<option value="${b}">${betName(b)}, S$${C(b, 6)}</option>`).join('');
$('ingredients').insertAdjacentHTML('beforeend', GROUPS.map(([f, ks], i) => `<details ${i ? '' : 'open'}><summary>${f}</summary>${ks.map(k => `<div class="ing"><label for="w-${k}">${esc(NAMES[k][0])}<small>${esc(NAMES[k][1])}</small></label><input type="range" id="w-${k}" data-k="${k}" min="0" max="5" value="0"><output for="w-${k}">off</output></div>`).join('')}</details>`).join(''));
const sliders = [...document.querySelectorAll('[data-k]')], mark = s => { s.nextElementSibling.value = +s.value || 'off'; };
sliders.forEach(s => s.addEventListener('input', () => mark(s)));
function numbers(id, most, what) {
  const t = $(id).value.trim(); if (!t) return [];
  const n = t.split(/[\s,，、]+/).filter(Boolean).map(Number);
  if (n.some(x => !Number.isInteger(x) || x < 1 || x > 49)) throw Error(`${what}: use numbers from 1 to 49, with commas between them.`);
  const u = [...new Set(n)]; if (u.length > most) throw Error(`${what}: use ${most} at most.`); return u;
}
function read() {
  const r = {weights: Object.fromEntries(sliders.filter(s => +s.value).map(s => [s.dataset.k, +s.value])), own: numbers('own', 6, 'Your numbers'), avoid: numbers('avoid', 18, 'Numbers to avoid'), bet: +$('bet').value, mix: $('mix').value, check: $('check').value};
  const both = r.own.filter(n => r.avoid.includes(n));
  if (both.length) throw Error(`${both.join(', ')} can't be both your number and one to avoid.`);
  if (!r.own.length && !Object.keys(r.weights).length) throw Error('Add at least one ingredient or one number of your own.');
  return r;
}
function fill(name, r) {
  $('mname').value = name; $('own').value = r.own.join(', '); $('avoid').value = r.avoid.join(', ');
  for (const k of ['bet', 'mix', 'check']) $(k).value = r[k];
  sliders.forEach(s => { s.value = r.weights[s.dataset.k] || 0; mark(s); });
  $('ingredients').querySelectorAll('details').forEach(d => { d.open = [...d.querySelectorAll('input')].some(s => +s.value); });
}
$('suggest').addEventListener('click', act('build-msg', async () => {
  const r = read(), top = Object.entries(r.weights).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => NAMES[x[0]][0]);
  $('mname').value = ((top.join(' and ') || `Lucky ${r.own[0]}`) + ({odd_even: ' in balance', low_high: ' high and low'}[r.mix] || '')).slice(0, 40).trim();
}));
$('build').addEventListener('submit', act('build-msg', async () => {
  await M.add($('mname').value, read()); await load();
  fill('', {weights: {}, own: [], avoid: [], bet: 6, mix: 'any', check: 'none'}); tell('build-msg', 'Saved. Its first numbers come with the next update.');
}));

// ---------- the chat ----------
const bubble = (t, mine) => { const p = document.createElement('p'); p.textContent = t; if (mine) p.className = 'me'; $('log').append(p); $('log').scrollTop = 1e6; return p; };
bubble('What should your method go by? A lucky number, a sign, the Moon, a pattern in past draws? I can turn it into settings and suggest a name.');
$('chat-form').addEventListener('submit', async e => {
  e.preventDefault(); const t = $('say').value.trim(), b = e.submitter || $('chat-form').querySelector('button'); if (!t || b.disabled) return;
  b.disabled = true; $('say').value = ''; const mine = bubble(t, true), wait = bubble('Thinking…');
  try {
    const a = await M.chat([...talk, {role: 'user', content: t}]);
    talk.push({role: 'user', content: t}, {role: 'assistant', content: a.reply}); wait.textContent = a.reply;
    if (a.method) { fill(a.method.name, a.method.rules); bubble(`I've filled in the settings for "${a.method.name}". Change anything you like, then press Save.`); }
    if (a.left <= 5) bubble(`You have ${a.left} ${a.left === 1 ? 'message' : 'messages'} left today.`);
  } catch (x) { wait.textContent = x.message; mine.remove(); $('say').value = t; } finally { b.disabled = false; }
});

// ---------- account ----------
if (!M) show('closed');
else {
  if (!M.chat) { document.querySelector('.chat').hidden = true; document.querySelector('.make').classList.add('solo'); $('maker-lead').textContent = 'Choose the settings and a name. Nothing is saved until you press Save.'; }
  $('email-form').hidden = !M.providers.includes('email');
  $('providers').innerHTML = M.providers.filter(p => PROVIDERS[p]).map(p => `<button class="btn quiet" data-p="${p}">Continue with ${PROVIDERS[p]}</button>`).join('');
  $('providers').addEventListener('click', e => { const p = e.target.dataset.p; if (p) act('signin-msg', () => M.withProvider(p))({preventDefault() {}, submitter: e.target}); });
  let email = '';
  $('email-form').addEventListener('submit', act('signin-msg', async () => { email = $('email').value.trim(); await M.sendCode(email); $('code-form').hidden = false; $('code').focus(); tell('signin-msg', `We've sent a code to ${email}. It can take a minute.`); }));
  $('code-form').addEventListener('submit', act('signin-msg', async () => { await M.checkCode(email, $('code').value.trim()); await load(); }));
  $('name-form').addEventListener('submit', act('name-msg', async () => { await M.setName($('display').value, $('adult').checked); await load(); }));
  $('rename-me').addEventListener('click', () => { $('display').value = me.name; show('naming'); $('display').focus(); });
  $('signout').addEventListener('click', act('account-msg', async () => { await M.signOut(); talk = []; $('log').replaceChildren(); await load(); }));
  $('delete').addEventListener('click', () => { $('delete-ask').hidden = false; }); $('delete-no').addEventListener('click', () => { $('delete-ask').hidden = true; });
  $('delete-yes').addEventListener('click', act('account-msg', async () => { await M.deleteMe(); await load(); tell('signin-msg', 'Your account and everything in it has been deleted.'); }));
  const start = () => load().catch(e => { console.error(e); show('signin'); tell('signin-msg', "Your account didn't load. Please refresh the page.", true); });
  M.onChange?.(start); start();
}
}
