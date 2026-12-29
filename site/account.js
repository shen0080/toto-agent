/* The account page: who you are, change your username, log out, delete the account. */
{
const {$, cash, tell, act, score, remember, watchName} = MemberUI, M = window.Members;
let me = null;
function show(id) { for (const s of ['closed', 'guest', 'member']) $(s).hidden = s !== id; }
async function load() {
  if (!await M.ready()) { me = null; remember(''); return show('guest'); }
  me = await M.me();
  if (!me.name) return location.replace(window.SITE_SIDE === '4d' ? '4d-methods.html' : 'methods.html');            // a new member chooses a username there first
  remember(me.name, me); $('display').value = me.name; $('email').textContent = me.email || ''; $('count').textContent = L(`${me.methods.length} of 3`, `${me.methods.length} / 3`); $('net').textContent = cash(score(me));
  show('member'); drawAgents().catch(() => {});                       // the rest of the page works without the list
}
// The agents this member has allowed. The box stays hidden while there are none.
async function drawAgents() {
  const list = await M.agents.list(); $('agents').hidden = !list.length;
  $('agent-list').replaceChildren(...list.map(g => {
    const li = document.createElement('li'), words = document.createElement('span'), b = document.createElement('button'), name = g.client.name || L('An agent', '某个智能体');
    words.textContent = name + L(`, since ${g.granted_at.slice(0, 10)}`, `，连接于 ${g.granted_at.slice(0, 10)}`);
    b.className = 'btn quiet'; b.textContent = L('Disconnect', '断开'); b.setAttribute('aria-label', L('Disconnect ', '断开 ') + name);
    b.addEventListener('click', act('agent-msg', async () => { await M.agents.disconnect(g.client.id); await drawAgents(); $('agents').hidden = false; tell('agent-msg', L(`${name} is disconnected.`, `已断开 ${name}。`)); }));
    li.append(words, b); return li;
  }));
}
if (!M) show('closed');
else {
  $('enter').addEventListener('click', () => { try { sessionStorage.setItem('toto-back', 'account'); } catch {} });     // methods.js brings them back
  watchName(() => me?.name);
  $('name-form').addEventListener('submit', act('name-msg', async () => {
    const n = $('display').value.trim(); if (n === me.name) return tell('name-msg', L("That's already your username.", '这已是您的用户名。'));
    await M.setName(n, true); await load(); tell('name-free', ''); tell('name-msg', L('Saved.', '已保存。'));            // they confirmed their age when they joined
  }));
  $('signout').addEventListener('click', act('account-msg', async () => { await M.signOut(); await load(); }));
  $('delete').addEventListener('click', () => { $('delete-ask').hidden = false; $('delete-no').focus(); });
  $('delete-no').addEventListener('click', () => { $('delete-ask').hidden = true; $('delete').focus(); });
  $('delete-yes').addEventListener('click', act('account-msg', async () => { await M.deleteMe(); await load(); tell('guest-msg', L('Your account and everything in it has been deleted.', '您的账户及其中所有内容已删除。')); }));
  const start = () => load().catch(e => { console.error(e); show('guest'); tell('guest-msg', L("Your account didn't load. Please refresh the page.", '您的账户未能载入，请刷新页面。'), true); });
  M.onChange?.(start); start();
}
}
