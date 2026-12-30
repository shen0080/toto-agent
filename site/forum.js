/* The forum: anyone can read it, members can post. The address says what shows: nothing for the list, #new, #t12 for topic 12, #rules, #reported for moderators.
   The database decides who may read, post, remove and moderate; this page only shows the buttons. */
{
const $ = i => document.getElementById(i), M = window.Members, F = M?.forum, esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const tell = (id, text, bad) => { $(id).textContent = text; $(id).classList.toggle('bad', !!bad); };
const wrong = x => Lang.tr(x.message) || L('Something went wrong. Please try again.', '出了点问题，请再试一次。');
const SECTIONS = {ideas: L('Ideas for the agent', '给智能体的建议'), methods: L('Methods', '选号方法'), dreams: L('Dreams', '解梦'), metaphysics: L('八字 and metaphysics', '八字与玄学'), general: L('TOTO, 4D and this site', 'TOTO、4D 与本站')};
const LOCALE = L('en-SG', 'zh-CN'), time = s => new Intl.DateTimeFormat(LOCALE, {day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Singapore'}).format(new Date(s));
const GONE = L('Removed by its author.', '作者已移除。'), HIDDEN = L('Hidden by a moderator, or waiting for one to check.', '已由版主隐藏，或等待版主查看。'), nobody = L('Former member', '已离开的会员');
// The agent's own posts have no member behind them, and always say so.
const AGENT = L('TOTO Prediction agent', 'TOTO Prediction 智能体'), AUTO = L('Posted automatically', '自动发布');
const WHY = {advertising: L('advertising', '广告'), off_topic: L('off-topic', '离题'), abusive: L('abusive', '辱骂或骚扰'), moderator: L("a moderator's decision", '版主的决定')};
const BOT = {...WHY, unsure: L('not sure', '不确定'), care: L('may need help', '可能需要帮助')};
const HELP = L('If you or someone you know is struggling, please talk to someone now. In Singapore, call the Samaritans of Singapore on 1767 or the national mindline on 1771, any time of day. In danger, call 995 or 999.', '如果您或身边的人正感到难受，请现在就找人谈谈。新加坡援人协会 1767，全国心理热线 1771，全天开放。如有危险，请拨 995 或 999。');
const CARE = /\b(suicid\w*|kill(ed|ing)? my ?self|end(ed|ing)? my life|hang(ed|ing)? my ?self|want(ed)? to die|hurt(ing)? my ?self)\b|自杀|自殺|轻生|輕生|不想活|想死/i;     // the same list as in supabase/functions
// b is null, or until when and why this member can't post.
const banned = b => !b ? '' : (b.until === 'infinity' ? L("You can't post here any more.", '您已不能在此发帖。') : L(`You can't post until ${time(b.until)}, Singapore time.`, `您在新加坡时间 ${time(b.until)}之前不能发帖。`)) + L(` Reason: ${WHY[b.why] || WHY.moderator}. If this is a mistake, write to support@tiobehpio.com.`, `原因：${WHY[b.why] || WHY.moderator}。如有误判，请电邮至 support@tiobehpio.com。`);
const count = n => L(`${n} ${n === 1 ? 'reply' : 'replies'}`, `${n} 则回复`);

let member = false, section = '', oldest = null, topic = 0, last = 0, turn = 0;         // turn: drops an answer that arrives after the reader has moved on
function show(id) { for (const s of ['closed', 'guest', 'list', 'write', 'topic', 'reported', 'rules']) $(s).hidden = s !== id; }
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

const row = t => `<a class="entry" href="#t${+t.id}"><b>${t.gone ? L('Removed topic', '已移除的话题') : esc(t.title)}</b><small>${esc(SECTIONS[t.category])}${L(', by ', '，作者：')}${esc(t.agent ? AGENT : t.author || nobody)}${t.hidden ? ` (${L('hidden', '已隐藏')})` : ''}</small><span>${count(+t.replies)}<small>${esc(time(t.last_at))}</small></span></a>`;
async function list(more) {
  const mine = ++turn; tell('list-msg', more ? '' : L('Loading…', '正在载入…'));
  if (!more) { oldest = null; $('topics').replaceChildren(); $('more').hidden = true; }
  try {
    const d = await F.topics(section, oldest); if (mine !== turn) return;
    $('topics').insertAdjacentHTML('beforeend', d.topics.map(row).join('')); oldest = d.topics.at(-1)?.last_at; $('more').hidden = d.topics.length < 20;
    $('reported-link').hidden = !d.moderator; $('reported-link').textContent = L('To check', '待查看') + (d.reported ? ` (${+d.reported})` : ''); $('start').hidden = !!d.banned;
    tell('list-msg', d.banned ? banned(d.banned) : $('topics').children.length ? '' : L('No topics here yet. Start the first one.', '这里还没有话题，来发起第一个吧。'));
  } catch (x) { if (mine === turn) tell('list-msg', wrong(x), true); }
}
$('more').addEventListener('click', () => list(true));

const button = (what, text) => `<button type="button" data-do="${what}">${text}</button>`;
function post(p, mod) {
  const acts = [];
  if (!p.gone) {
    if (p.mine) acts.push(button('remove', L('Remove', '移除')));
    else if (member && !p.hidden && !p.agent) acts.push(p.reported ? `<span>${L('Reported', '已举报')}</span>` : button('report', L('Report', '举报')));
    if (mod) { acts.push(...(p.hidden ? [button('show', L('Show again', '恢复显示')), ...(p.todo ? [button('hide', L('Keep hidden', '保持隐藏'))] : [])] : [...(p.todo ? [button('show', L('Keep it', '保留'))] : []), button('hide', L('Hide', '隐藏'))]));
      if (!p.mine && p.author) acts.push(...(p.author_banned ? [button('unban', L('Lift ban', '解除禁言'))] : [button('ban', L('Ban', '禁言'))]), button('forever', L('Ban for good', '永久禁言'))); }
  }
  const text = p.gone ? `<p class="lost">${GONE}</p>` : (p.hidden ? `<p class="lost">${p.why ? L(`Hidden: ${WHY[p.why]}.`, `已隐藏：${WHY[p.why]}。`) : HIDDEN}</p>` : '') + (p.body ? `<p class="said">${esc(p.body)}</p>` : '') + (!p.hidden && (p.care || CARE.test(p.body)) ? `<p class="small">${HELP}</p>` : '');
  return `<article class="post" data-id="${+p.id}"><p class="meta"><b>${esc(p.agent ? AGENT : p.author || (p.hidden ? L('Hidden', '已隐藏') : nobody))}</b> ${p.agent ? `<span class="auto">${AUTO}</span> ` : ''}<span>${esc(time(p.created_at))}</span>${mod && +p.reports ? ` <span>${L(`Reports: ${+p.reports}`, `举报：${+p.reports}`)}</span>` : ''}</p>${mod && BOT[p.bot] ? `<p class="small">${L('Bot', '机器人')}: ${BOT[p.bot]}</p>` : ''}${text}${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}<div class="ask"></div></article>`;
}
async function read(more) {
  const mine = ++turn, id = topic; tell('reply-msg', '');
  if (!more) { last = 0; $('posts').innerHTML = `<p>${L('Loading…', '正在载入…')}</p>`; $('topic-title').textContent = $('topic-meta').textContent = ''; $('reply-form').hidden = $('join').hidden = $('more-replies').hidden = true; }
  try {
    const d = await F.read(id, last); if (mine !== turn) return;
    const all = d.posts || [], some = all.slice(0, 50), first = some[0];
    if (!more) {
      $('posts').replaceChildren(); $('topic-title').textContent = first.gone ? L('Removed topic', '已移除的话题') : first.title; $('topic-meta').textContent = SECTIONS[first.category];
      const shut = first.gone || first.hidden; $('reply-form').hidden = shut || !member || !!d.banned; $('join').hidden = shut || member; if (d.banned) tell('reply-msg', '');
      $('ban-note').textContent = banned(d.banned);
    }
    $('posts').insertAdjacentHTML('beforeend', some.map(p => post(p, d.moderator)).join('')); last = some.at(-1)?.id || last; $('more-replies').hidden = all.length < 51;
  } catch (x) { if (mine === turn) { if (more) tell('reply-msg', wrong(x), true); else $('posts').innerHTML = `<p>${esc(wrong(x))}</p>`; } }
}
$('more-replies').addEventListener('click', () => read(true));

const SURE = {
  remove: [L("Remove this post? It can't be brought back.", '确定移除？移除后无法恢复。'), L('Remove it', '确定移除')], report: [L('Report this post to the moderators?', '向版主举报这则帖子？'), L('Report it', '确定举报')],
  hide: [L('Hide this post from members?', '对会员隐藏这则帖子？'), L('Hide it', '确定隐藏')], ban: [L('Ban this member from posting? The first ban lasts 1 day, the second 7 days, later ones 30 days.', '禁止这位会员发帖？首次 1 天，第二次 7 天，之后每次 30 天。'), L('Ban them', '确定禁言')],
  forever: [L('Ban this member from posting for good? You can lift it later.', '永久禁止这位会员发帖？日后可以解除。'), L('Ban for good', '永久禁言')]};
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
    $('reports').innerHTML = d.map(p => `<a class="entry" href="#t${+p.topic}"><b>${esc((p.title ? p.title + ': ' : '') + p.body.slice(0, 140))}</b><small>${esc(p.author || nobody)}${p.hidden ? ` (${L('hidden', '已隐藏')})` : ''}</small><span>${BOT[p.bot] ? L('Bot: ', '机器人：') + BOT[p.bot] : p.bot ? '' : L('Not checked by the bot', '机器人未检查')}<small>${L(`Reports: ${+p.reports}`, `举报：${+p.reports}`)}</small></span></a>`).join('');
    tell('reported-msg', d.length ? L('Open a post, then choose Show again or Keep it if it is fine, or Hide or Keep hidden if not. That takes it off this list. Showing a post again also lifts the ban it led to.', '打开帖子后，若没有问题请选“恢复显示”或“保留”，否则选“隐藏”或“保持隐藏”，它便会从此列表移除。恢复显示也会解除因它而起的禁言。') : L('Nothing to check.', '没有待查看的帖子。'));
  } catch (x) { if (mine === turn) tell('reported-msg', wrong(x), true); }
}

function go(moved) {
  const h = location.hash.slice(1), t = h.match(/^t(\d+)$/), id = t ? 'topic' : h === 'new' ? (member ? 'write' : 'guest') : ['reported', 'rules'].includes(h) ? h : 'list';
  show(id);
  if (t) { topic = +t[1]; $('reply').value = ''; read(); } else if (id === 'list') list(); else if (id === 'reported') reports(); else if (id === 'rules' || id === 'guest') turn++; else { tell('write-msg', ''); if (section) $('section').value = section; }
  if (moved || id !== 'list') { $(id).scrollIntoView({behavior: 'instant'}); const f = $(id).querySelector('h2'); f.tabIndex = -1; f.focus({preventScroll: true}); }
}
document.querySelectorAll('.enter').forEach(a => a.addEventListener('click', () => { try { sessionStorage.setItem('toto-back', 'forum' + location.hash); } catch {} }));     // methods.js brings them back
let open = false;
async function start() {
  try {
    const was = member; member = await M.ready() && !!(await M.me()).name;
    if (!open || was !== member) { open = true; go(false); }
  } catch (x) { console.error(x); show('list'); tell('list-msg', L("The forum didn't load. Please refresh the page.", '论坛未能载入，请刷新页面。'), true); }
}
if (!F) show('closed'); else { addEventListener('hashchange', () => { if (open) go(true); }); M.onChange?.(start); start(); }
}
