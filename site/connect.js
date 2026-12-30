/* The agent tabs and the Copy buttons on connect.html. Without this script every agent's steps show, one after the other. */
(() => {
  const box = document.getElementById('which'), panels = [...document.querySelectorAll('.steps')];
  const show = id => {
    panels.forEach(p => { p.hidden = p.id !== id; });
    box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.for === id));
  };
  for (const p of panels) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.for = p.id; b.textContent = p.querySelector('h3').textContent; b.onclick = () => show(p.id); box.append(b);
  }
  box.hidden = false;
  const asked = () => panels.find(p => '#' + p.id === location.hash);          // connect.html#for-openclaw opens that agent's steps
  show((asked() || panels[0]).id); addEventListener('hashchange', () => asked() && show(asked().id));
  for (const b of document.querySelectorAll('[data-copy]')) {
    const name = b.textContent, code = b.previousElementSibling; let timer;
    b.setAttribute('aria-live', 'polite');
    b.onclick = async () => {
      try { await navigator.clipboard.writeText(code.textContent); b.textContent = L('Copied', '已复制'); }
      catch { getSelection().selectAllChildren(code); b.textContent = L('Selected', '已选中'); }   // then the visitor can copy it by hand
      clearTimeout(timer); timer = setTimeout(() => { b.textContent = name; }, 2000);
    };
  }
})();
/* Which agents this member has connected, each with a Disconnect button. The section stays hidden while accounts are switched off. */
if (window.Members?.agents) {
  const {$, tell, drawAgents} = MemberUI, M = window.Members;
  $('enter').addEventListener('click', () => { try { sessionStorage.setItem('toto-back', 'connect'); } catch {} });     // methods.js brings them back
  const load = async () => {
    const member = await M.ready(); $('agents-guest').hidden = member; $('agents-mine').hidden = !member; $('connected').hidden = false;
    if (member) await drawAgents();
  };
  const start = () => load().catch(e => { console.error(e); tell('agent-msg', L("Your agents didn't load. Please refresh the page.", '您的智能体未能载入，请刷新页面。'), true); });
  M.onChange(start); start();
}
