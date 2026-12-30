/* Where Supabase's login server sends a member whose agent wants to connect. The agent picks its own name, so the page also shows where the
   answer will go. The database, not this page, decides what an allowed agent can do (migration agents). */
{
const {$, act, extras, chosen} = MemberUI, M = window.Members;
const id = new URLSearchParams(location.search).get('authorization_id') || location.hash.slice(1), show = x => { for (const s of ['wait', 'gone', 'guest', 'ask']) $(s).hidden = s !== x; };
// Only a web address or an app's own link, never something that could run on this page.
const go = to => { if (!/^[a-z][a-z0-9+.-]*:/i.test(to) || /^(javascript|data|vbscript|file|blob|about):/i.test(to)) return show('gone'); location.replace(to); };
function place(to) {
  const u = new URL(to), here = L('an app on this device', '此设备上的应用');
  if (!/^https?:$/.test(u.protocol)) return here + L(` (${u.protocol.slice(0, -1)})`, `（${u.protocol.slice(0, -1)}）`);
  return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname) ? here : u.hostname;
}
// methods.js brings them back after the login, whichever Log in button they press and even if the login ends in another tab. Good for ten minutes.
const remember = on => { try { if (on) localStorage.setItem('toto-allow', JSON.stringify({id, until: Date.now() + 6e5})); else localStorage.removeItem('toto-allow'); } catch {} };
let client = '';
async function load() {
  if (!/^[\w-]+$/.test(id)) return show('gone');
  if (!await M.ready()) { remember(true); return show('guest'); }
  if (!(await M.me()).name) { remember(true); return location.replace('methods.html'); }       // a new member chooses a username first
  remember(false); let a; try { a = await M.agents.asks(id); } catch { return show('gone'); }
  if (a.redirect_url) return go(a.redirect_url);                                    // they allowed this agent before
  const name = (a.client.name || L('An agent with no name', '未命名的智能体')).slice(0, 60);
  $('who').textContent = L(`Allow "${name}" to use your methods?`, `允许“${name}”使用您的方法吗？`);
  $('where').textContent = L(`The agent chose that name itself. Your answer goes to ${place(a.redirect_uri)}.`, `这个名称由智能体自行填写。您的答复会发送到${place(a.redirect_uri)}。`);
  $('as').textContent = L(`You're logged in as ${a.user.email}.`, `您登录的账户是 ${a.user.email}。`);
  $('extras').replaceChildren(extras({manage: true})); client = a.client.id;
  show('ask');
}
if (!M?.agents) show('gone');
else {
  for (const [b, yes] of [['yes', true], ['no', false]]) $(b).addEventListener('click', act('msg', async () => {
    if (yes) await M.agents.choose(client, chosen($('extras')));                       // before the answer, so the agent never starts with more than this
    go((await M.agents.answer(id, yes)).redirect_url);
  }));
  load().catch(e => { console.error(e); show('gone'); });
}
}
