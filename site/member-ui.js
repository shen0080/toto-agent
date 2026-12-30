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
  try { keep('toto-member', name); keep(window.SITE_SIDE === '4d' ? 'toto-member-info-4d' : 'toto-member-info', name && JSON.stringify({email: me.email, methods: me.methods.length, net: score(me), staff: me.staff || undefined})); } catch {}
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
// What a member can let an agent use beyond the basics, as tick boxes. For the Allow page and the list of connected agents.
const EXTRAS = [['manage', L('Rename and retire my methods, and take the gut feeling test for me', '为我的方法改名或停用方法，并替我参加直觉测试')], ['bets', L('See, add and remove the bets I record', '查看、添加和删除我记录的投注')], ['bazi', L('See and change my 八字, and use it in methods', '查看和更改我的八字，并用于选号方法')]];
function extras(at) {
  const box = document.createElement('fieldset'), head = document.createElement('legend'); box.className = 'extras'; head.textContent = L('I also let it:', '我还允许它：');
  box.append(head, ...EXTRAS.map(([k, words]) => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'checkbox'; i.name = k; i.checked = !!at?.[k]; l.append(i, ' ' + words); return l; }));
  return box;
}
const chosen = box => Object.fromEntries(EXTRAS.map(([k]) => [k, box.querySelector(`[name=${k}]`).checked]));
// Lists the agents this member has allowed, each with a Disconnect button and what it may use, and gives back how many there are. For the account page and connect.html.
async function drawAgents() {
  const [list, choices] = await Promise.all([Members.agents.list(), Members.agents.choices()]); if ($('agent-none')) $('agent-none').hidden = !!list.length;
  $('agent-list').replaceChildren(...list.map(g => {
    const li = document.createElement('li'), words = document.createElement('span'), b = document.createElement('button'), name = g.client.name || L('An agent', '某个智能体');
    words.textContent = name + L(`, since ${g.granted_at.slice(0, 10)}`, `，连接于 ${g.granted_at.slice(0, 10)}`);
    b.className = 'btn quiet'; b.textContent = L('Disconnect', '断开'); b.setAttribute('aria-label', L('Disconnect ', '断开 ') + name);
    b.addEventListener('click', act('agent-msg', async () => { await Members.agents.disconnect(g.client.id); await drawAgents(); tell('agent-msg', L(`${name} is disconnected.`, `已断开 ${name}。`)); }));
    const box = extras(choices[g.client.id]);
    box.addEventListener('change', async e => {
      const i = e.target, want = i.checked; box.disabled = true; tell('agent-msg', '');
      try { await Members.agents.choose(g.client.id, chosen(box)); tell('agent-msg', want ? L(`Saved. ${name} can now do this.`, `已保存，${name}现在可以这样做。`) : L(`Saved. ${name} can no longer do this.`, `已保存，${name}不能再这样做。`)); }
      catch (x) { i.checked = !want; tell('agent-msg', Lang.tr(x.message), true); }
      box.disabled = false; i.focus();
    });
    li.append(words, b, box); return li;
  }));
  return list.length;
}
return {$, cash, tell, act, score, remember, watchName, drawAgents, extras, chosen};
})();
