/* What the methods page and the account page share. */
window.MemberUI = (() => {
const $ = i => document.getElementById(i);
const cash = x => (x < 0 ? '−' : x > 0 ? '+' : '') + 'S$' + Math.abs(x).toLocaleString('en-SG', {maximumFractionDigits: 2});
const tell = (id, text, bad) => { $(id).textContent = text; $(id).classList.toggle('bad', !!bad); };
// Runs a form's action once at a time and shows what went wrong next to it. A button marked data-off stays off afterwards.
const act = (msg, f) => async e => {
  e.preventDefault(); const b = e.submitter || e.currentTarget; if (b.disabled) return; b.disabled = true; tell(msg, '');
  try { await f(e); } catch (x) { tell(msg, Lang.tr(x.message) || L('Something went wrong. Please try again.', '出了点问题，请再试一次。'), true); } finally { b.disabled = 'off' in b.dataset; }
};
const score = me => me.methods.flatMap(m => m.tickets).filter(t => t.prize !== null).reduce((s, t) => s + +t.prize - t.cost, 0);
// The title bar on every page shows this name in place of its Log in button.
function remember(name, me) {
  const keep = (k, v) => v ? localStorage.setItem(k, v) : localStorage.removeItem(k);
  try { keep('toto-member', name); keep(window.SITE_SIDE === '4d' ? 'toto-member-info-4d' : 'toto-member-info', name && JSON.stringify({email: me.email, methods: me.methods.length, net: score(me), owner: me.owner || undefined})); } catch {}
  dispatchEvent(new Event('toto-member'));
}
// Says whether the username in #display is free while it is being typed. Saving checks again.
function watchName(current) {
  let typing;
  $('display').addEventListener('input', () => {
    clearTimeout(typing); tell('name-free', ''); tell('name-msg', ''); const n = $('display').value.trim(); if (n.length < 2 || n === current()) return;
    typing = setTimeout(async () => {
      let free, wrong; try { free = await Members.usernameFree(n); } catch (x) { wrong = Lang.tr(x.message); }
      if ($('display').value.trim() === n) tell('name-free', wrong || (free ? L(`${n} is free.`, `${n} 可以使用。`) : L(`${n} is taken.`, `${n} 已有人使用。`)), !free);
    }, 400);
  });
}
return {$, cash, tell, act, score, remember, watchName};
})();
