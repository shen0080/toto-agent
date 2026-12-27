/* The members' forum. The address says what shows: nothing for the list, #new, #t12 for topic 12, #reported for moderators.
   The database decides who may read, post, remove and moderate; this page only shows the buttons. */
{
const $ = i => document.getElementById(i), M = window.Members, F = M?.forum, esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const tell = (id, text, bad) => { $(id).textContent = text; $(id).classList.toggle('bad', !!bad); };
const wrong = x => Lang.tr(x.message) || L('Something went wrong. Please try again.', '出了点问题，请再试一次。');
const SECTIONS = {ideas: L('Ideas for the agent', '给智能体的建议'), methods: L('Methods', '选号方法'), dreams: L('Dreams', '解梦'), metaphysics: L('八字 and metaphysics', '八字与玄学'), general: L('General', '综合')};
const LOCALE = L('en-SG', 'zh-CN'), time = s => new Intl.DateTimeFormat(LOCALE, {day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Singapore'}).format(new Date(s));
const GONE = L('Removed by its author.', '作者已移除。'), HIDDEN = L('Hidden, for a moderator to check.', '已隐藏，等版主查看。'), nobody = L('Former member', '已离开的会员');
const count = n => L(`${n} ${n === 1 ? 'reply' : 'replies'}`, `${n} 则回复`);

let section = '', oldest = null, topic = 0, last = 0, turn = 0;         // turn: drops an answer that arrives after the reader has moved on
function show(id) { for (const s of ['closed', 'guest', 'list', 'write', 'topic', 'reported']) $(s).hidden = s !== id; $('rules').hidden = !['list', 'write'].includes(id); }
// Runs a button or form once at a time and shows what went wrong next to it.
const act = (msg, f) => async e => {
  e.preventDefault(); const b = e.submitter || e.target; if (b.disabled) return; b.disabled = true; tell(msg, '');
  try { await f(e); } catch (x) { tell(msg, wrong(x), true); } finally { b.disabled = false; }
};

$('sections').setAttribute('aria-label', L('Section', '分区'));
$('sections').innerHTML = [['', L('All', '全部')], ...Object.entries(SECTIONS)].map(([k, t]) => `<button type="button" data-s="${k}" aria-pressed="${!k}">${t}</button>`).join('');
$('section').innerHTML = `<option value="">${L('Choose', '请选择')}</option>` + Object.entries(SECTIONS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('');
$('sections').addEventListener('click', e => {
  const b = e.target.closest('[data-s]'); if (!b) return; section = b.dataset.s;
  $('sections').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); list();
});

const row = t => `<a class="entry" href="#t${+t.id}"><b>${t.gone ? L('Removed topic', '已移除的话题') : esc(t.title)}</b><small>${esc(SECTIONS[t.category])}${L(', by ', '，作者：')}${esc(t.author || nobody)}${t.hidden ? ` (${L('hidden', '已隐藏')})` : ''}</small><span>${count(+t.replies)}<small>${esc(time(t.last_at))}</small></span></a>`;
async function list(more) {
  const mine = ++turn; tell('list-msg', more ? '' : L('Loading…', '正在载入…'));
  if (!more) { oldest = null; $('topics').replaceChildren(); $('more').hidden = true; }
  try {
    const d = await F.topics(section, oldest); if (mine !== turn) return;
    $('topics').insertAdjacentHTML('beforeend', d.topics.map(row).join('')); oldest = d.topics.at(-1)?.last_at; $('more').hidden = d.topics.length < 20;
    $('reported-link').hidden = !d.moderator; $('reported-link').textContent = L('Reported posts', '被举报的帖子') + (d.reported ? ` (${+d.reported})` : ''); $('start').hidden = d.blocked;
    tell('list-msg', d.blocked ? Lang.tr('A moderator has stopped this account from posting.') : $('topics').children.length ? '' : L('No topics here yet. Start the first one.', '这里还没有话题，来发起第一个吧。'));
  } catch (x) { if (mine === turn) tell('list-msg', wrong(x), true); }
}
$('more').addEventListener('click', () => list(true));

const button = (what, text) => `<button type="button" data-do="${what}">${text}</button>`;
function post(p, mod) {
  const acts = [];
  if (!p.gone) {
    if (p.mine) acts.push(button('remove', L('Remove', '移除')));
    else if (!p.hidden) acts.push(p.reported ? `<span>${L('Reported', '已举报')}</span>` : button('report', L('Report', '举报')));
    if (mod) { acts.push(p.hidden ? button('show', L('Show again', '恢复显示')) : button('hide', L('Hide', '隐藏')));
      if (!p.mine && p.author) acts.push(p.author_blocked ? button('unblock', L('Let them post', '允许发帖')) : button('block', L('Block member', '停止其发帖'))); }
  }
  const text = p.gone ? `<p class="lost">${GONE}</p>` : (p.hidden ? `<p class="lost">${HIDDEN}</p>` : '') + (p.body ? `<p class="said">${esc(p.body)}</p>` : '');
  return `<article class="post" data-id="${+p.id}"><p class="meta"><b>${esc(p.author || (p.hidden ? L('Hidden', '已隐藏') : nobody))}</b> <span>${esc(time(p.created_at))}</span>${mod && +p.reports ? ` <span>${L(`Reports: ${+p.reports}`, `举报：${+p.reports}`)}</span>` : ''}</p>${text}${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}<div class="ask"></div></article>`;
}
async function read(more) {
  const mine = ++turn, id = topic; tell('reply-msg', '');
  if (!more) { last = 0; $('posts').innerHTML = `<p>${L('Loading…', '正在载入…')}</p>`; $('topic-title').textContent = $('topic-meta').textContent = ''; $('reply-form').hidden = $('more-replies').hidden = true; }
  try {
    const d = await F.read(id, last); if (mine !== turn) return;
    const all = d.posts || [], some = all.slice(0, 50), first = some[0];
    if (!more) {
      $('posts').replaceChildren(); $('topic-title').textContent = first.gone ? L('Removed topic', '已移除的话题') : first.title; $('topic-meta').textContent = SECTIONS[first.category];
      $('reply-form').hidden = first.gone || first.hidden || d.blocked;
    }
    $('posts').insertAdjacentHTML('beforeend', some.map(p => post(p, d.moderator)).join('')); last = some.at(-1)?.id || last; $('more-replies').hidden = all.length < 51;
  } catch (x) { if (mine === turn) { if (more) tell('reply-msg', wrong(x), true); else $('posts').innerHTML = `<p>${esc(wrong(x))}</p>`; } }
}
$('more-replies').addEventListener('click', () => read(true));

const SURE = {
  remove: [L("Remove this post? It can't be brought back.", '确定移除？移除后无法恢复。'), L('Remove it', '确定移除')], report: [L('Report this post to the moderators?', '向版主举报这则帖子？'), L('Report it', '确定举报')],
  hide: [L('Hide this post from members?', '对会员隐藏这则帖子？'), L('Hide it', '确定隐藏')], block: [L('Stop this member from posting? They can still read.', '停止这位会员发帖？对方仍可阅读。'), L('Block them', '确定停止')]};
$('posts').addEventListener('click', async e => {
  const b = e.target.closest('[data-do]'); if (!b) return;
  const a = b.closest('article'), ask = a.querySelector('.ask'), id = +a.dataset.id, go = b.dataset.do;
  if (go === 'cancel') return void ask.replaceChildren();
  if (SURE[go]) { ask.innerHTML = `<p>${SURE[go][0]}</p><div class="inline"><button class="btn" data-do="${go}-yes">${SURE[go][1]}</button><button class="btn quiet" data-do="cancel">${L('Cancel', '取消')}</button></div><p class="msg" role="status"></p>`; return ask.querySelector('button').focus(); }
  const what = go.replace('-yes', ''); b.disabled = true;
  try { await (what === 'remove' ? F.remove(id) : what === 'report' ? F.report(id) : F.moderate(id, what)); await read(); }
  catch (x) { b.disabled = false; if (!ask.firstChild) ask.innerHTML = '<p class="msg" role="status"></p>'; ask.querySelector('.msg').textContent = wrong(x); }
});

$('reply-form').addEventListener('submit', act('reply-msg', async () => {
  const id = await F.post(topic, null, null, $('reply').value); $('reply').value = ''; await read();
  while (!$('more-replies').hidden) await read(true);                               // a long topic: go on to the end, where the new reply is
  document.querySelector(`[data-id="${+id}"]`)?.scrollIntoView({block: 'center'});
}));
$('topic-form').addEventListener('submit', act('write-msg', async () => {
  const id = await F.post(null, $('section').value, $('title').value, $('body').value); $('topic-form').reset(); location.hash = 't' + id;
}));

async function reports() {
  const mine = ++turn; $('reports').replaceChildren(); tell('reported-msg', L('Loading…', '正在载入…'));
  try {
    const d = await F.reported(); if (mine !== turn) return;
    $('reports').innerHTML = d.map(p => `<a class="entry" href="#t${+p.topic}"><b>${esc(p.body.slice(0, 140))}</b><small>${esc(p.author || nobody)}${p.hidden ? ` (${L('hidden', '已隐藏')})` : ''}</small><span>${L(`Reports: ${+p.reports}`, `举报：${+p.reports}`)}</span></a>`).join('');
    tell('reported-msg', d.length ? '' : L('No reported posts.', '没有被举报的帖子。'));
  } catch (x) { if (mine === turn) tell('reported-msg', wrong(x), true); }
}

function go(moved) {
  const h = location.hash.slice(1), t = h.match(/^t(\d+)$/), id = t ? 'topic' : h === 'new' ? 'write' : h === 'reported' ? 'reported' : 'list';
  show(id);
  if (t) { topic = +t[1]; $('reply').value = ''; read(); } else if (id === 'list') list(); else if (id === 'reported') reports(); else { tell('write-msg', ''); if (section) $('section').value = section; }
  if (moved || id !== 'list') { $(id).scrollIntoView({behavior: 'instant'}); const f = $(id).querySelector('h2'); f.tabIndex = -1; f.focus({preventScroll: true}); }
}
$('enter').addEventListener('click', () => { try { sessionStorage.setItem('toto-back', 'forum'); } catch {} });     // methods.js brings them back
let open = false;
async function start() {
  try {
    if (!await M.ready() || !(await M.me()).name) { open = false; turn++; return show('guest'); }
    if (!open) { open = true; go(false); }
  } catch (x) { console.error(x); show('list'); tell('list-msg', L("The forum didn't load. Please refresh the page.", '论坛未能载入，请刷新页面。'), true); }
}
if (!F) show('closed'); else { addEventListener('hashchange', () => { if (open) go(true); }); M.onChange?.(start); start(); }
}
