/* The page for the owner and moderators: who has signed up, and cleaning up the forum. The database decides who may do what; this page just shows the buttons. */
{
const {$, tell, act} = MemberUI, M = window.Members, O = M?.owner, esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const wrong = x => Lang.tr(x.message) || L('Something went wrong. Please try again.', '出了点问题，请再试一次。');
const time = s => new Intl.DateTimeFormat(L('en-SG', 'zh-CN'), {day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Singapore'}).format(new Date(s));
const WAY = {google: 'Google', email: L('Email', '电邮'), facebook: 'Facebook'}, NONE = L('No username yet', '尚未选用户名');
const BOT = {advertising: L('advertising', '广告'), off_topic: L('off-topic', '离题'), abusive: L('abusive', '辱骂或骚扰'), unsure: L('not sure', '不确定'), care: L('may need help', '可能需要帮助')};
const SURE = {
  ban: [L('Ban this member from posting? The first ban lasts 1 day, the second 7 days, later ones 30 days.', '禁止这位会员发帖？首次 1 天，第二次 7 天，之后每次 30 天。'), L('Ban them', '确定禁言')],
  forever: [L('Ban this member from posting for good? You can lift it later.', '永久禁止这位会员发帖？日后可以解除。'), L('Ban for good', '永久禁言')],
  'hide-all': [L("Hide all of this member's posts? They also leave the ranking and can't post. You can undo it later.", '隐藏这位会员的所有帖子？该会员也会退出排行榜，且不能发帖。日后可以恢复。'), L('Hide all', '全部隐藏')],
  moderator: [L('Make this member a moderator? They could open this page, hide posts and ban members. Only you can take the role back.', '让这位会员担任版主？版主可打开此页面、隐藏帖子和禁言会员。只有您能收回此权限。'), L('Make moderator', '确定担任')],
  member: [L('Take back the moderator role?', '收回版主权限？'), L('Take it back', '确定收回')],
  erase: [L("Delete this post for good? It can't be brought back. Replies to a topic stay.", '永久删除这则帖子？删除后无法恢复。话题下的回复会保留。'), L('Delete it', '确定删除')]};
const button = (what, text) => `<button type="button" data-do="${what}">${text}</button>`, tag = (text, bad) => ` <span class="tag${bad ? ' bad' : ''}">${text}</span>`;
let found = '', people = 0, oldest = null, which = '', owner = false;
function show(id) { for (const s of ['closed', 'guest', 'desk']) $(s).hidden = s !== id; }

async function totals() {
  const d = await O.overview(); owner = d.owner;
  const box = (n, text) => `<div><dt>${text}</dt><dd>${+n}</dd></div>`;
  $('totals').innerHTML = box(d.members, L('Signed up in total', '注册会员总数')) + box(d.week, L('New in the last 7 days', '近 7 天新增')) + box(d.month, L('New in the last 30 days', '近 30 天新增')) + box(d.started, L("Asked for a code but didn't finish", '索取验证码但未完成')) + box(d.posts, L('Forum posts and replies', '论坛帖子与回复')) + box(d.todo, L('Posts to check', '待查看的帖子'));
}
function person(p) {
  const banned = p.banned_until && (p.banned_until === 'infinity' ? L('Banned for good', '已永久禁言') : L('Banned until ', '禁言至 ') + time(p.banned_until));
  const tags = (p.owner ? tag(L('Owner', '站长')) : p.moderator ? tag(L('Moderator', '版主')) : '') + (banned ? tag(esc(banned), true) : '') + (p.hidden ? tag(L('All posts hidden', '帖子已全部隐藏'), true) : '');
  const facts = [L('Joined ', '加入于 ') + time(p.joined), L('last seen ', '上次登录 ') + time(p.seen), WAY[p.way] || esc(p.way), L(`${+p.methods} ${+p.methods === 1 ? 'method' : 'methods'}`, `${+p.methods} 个方法`), L(`${+p.posts} forum ${+p.posts === 1 ? 'post' : 'posts'}`, `${+p.posts} 则帖子`)].concat(+p.strikes ? L(`${+p.strikes} ${+p.strikes === 1 ? 'ban' : 'bans'} so far`, `曾禁言 ${+p.strikes} 次`) : []);
  const acts = p.owner || !p.name || (p.moderator && !owner) ? '' : [...(p.moderator ? [] : p.banned_until ? [button('unban', L('Lift ban', '解除禁言'))] : [button('ban', L('Ban', '禁言'))]), ...(p.moderator || p.banned_until === 'infinity' ? [] : [button('forever', L('Ban for good', '永久禁言'))]),
    p.hidden ? button('show-all', L('Show their posts again', '恢复显示其帖子')) : button('hide-all', L('Hide all posts', '隐藏全部帖子')), ...(p.moderator ? [button('member', L('Take back moderator role', '收回版主权限'))] : !owner || p.banned_until || p.hidden ? [] : [button('moderator', L('Make moderator', '设为版主'))])].join('');
  return `<article class="post" data-id="${esc(p.id)}"><p class="meta"><b>${esc(p.name || NONE)}</b>${tags}</p><p class="small">${facts.join(L(', ', '，'))}</p>${acts && `<div class="acts">${acts}</div>`}<div class="ask"></div></article>`;
}
async function members(more) {
  if (!more) people = 0;
  const list = await O.members(found, people); if (!more) $('people').replaceChildren();
  $('people').insertAdjacentHTML('beforeend', list.map(person).join('')); people += list.length; $('more-people').hidden = list.length < 50;
  tell('people-msg', people ? '' : L('Nobody by that name.', '找不到这个用户名。'));
}
function post(p) {
  const author = p.agent ? L('TOTO Prediction agent', 'TOTO Prediction 智能体') : p.author || L('Former member', '已离开的会员');
  const notes = (p.hidden ? tag(L('Hidden', '已隐藏'), true) : '') + (+p.reports ? tag(L(`Reports: ${+p.reports}`, `举报：${+p.reports}`), true) : '') + (BOT[p.bot] ? tag(L('Bot: ', '机器人：') + BOT[p.bot], true) : '');
  const acts = [p.hidden ? button('show', L('Show again', '恢复显示')) : p.todo ? button('show', L('Keep it', '保留')) : '', !p.hidden ? button('hide', L('Hide', '隐藏')) : p.todo ? button('hide', L('Keep hidden', '保持隐藏')) : '', owner ? button('erase', L('Delete for good', '永久删除')) : ''].join('');
  return `<article class="post" data-id="${+p.id}"><p class="meta"><b>${esc(author)}</b> <span>${esc(time(p.created_at))}</span>${notes}</p><p class="small">${p.starts ? L('Topic: ', '话题：') : L('Reply in: ', '回复于：')}${esc(p.title || L('Removed topic', '已移除的话题'))}${p.starts ? L(` (${+p.replies} ${+p.replies === 1 ? 'reply' : 'replies'})`, `（${+p.replies} 则回复）`) : ''}</p><p class="said">${esc(p.body)}</p><div class="acts">${acts}<a href="forum.html#t${+p.topic}">${L('Open in forum', '在论坛打开')}</a></div><div class="ask"></div></article>`;
}
// "To check" can sit anywhere in the list, so that tab reads on until it has them all.
async function posts(more) {
  if (!more) oldest = null;
  let html = '', list;
  do { list = await O.posts(oldest); oldest = list.at(-1)?.id ?? oldest; html += list.filter(p => !which || p.todo).map(post).join(''); } while (which && list.length === 50);
  if (!more) $('posts').replaceChildren();
  $('posts').insertAdjacentHTML('beforeend', html); $('more-posts').hidden = list.length < 50;
  tell('posts-msg', $('posts').children.length ? '' : which ? L('Nothing to check.', '没有待查看的帖子。') : L('No posts yet.', '还没有帖子。'));
}
$('which').innerHTML = [['', L('All', '全部')], ['todo', L('To check', '待查看')]].map(([k, t]) => `<button type="button" data-w="${k}" aria-pressed="${!k}">${t}</button>`).join('');

// Buttons that are hard to take back ask first, in the same card.
const clicks = (box, run) => $(box).addEventListener('click', async e => {
  const b = e.target.closest('[data-do]'); if (!b) return;
  const a = b.closest('article'), ask = a.querySelector('.ask'), go = b.dataset.do;
  if (go === 'cancel') return void ask.replaceChildren();
  if (SURE[go]) { ask.innerHTML = `<p>${SURE[go][0]}</p><div class="inline"><button class="btn" data-do="${go}-yes">${SURE[go][1]}</button><button class="btn quiet" data-do="cancel">${L('Cancel', '取消')}</button></div><p class="msg" role="status"></p>`; return ask.querySelector('button').focus(); }
  b.disabled = true;
  try { await run(a.dataset.id, go.replace('-yes', '')); await Promise.all([totals(), members(), posts()]); }
  catch (x) { b.disabled = false; if (!ask.firstChild) ask.innerHTML = '<p class="msg" role="status"></p>'; ask.querySelector('.msg').textContent = wrong(x); }
});
async function start() {
  try {
    if (!await M.ready()) return show('guest');
    await totals();                                                // refused unless this is the owner or a moderator
    show('desk'); await Promise.all([members(), posts()]);
  } catch (x) { console.error(x); if (/Only a moderator/.test(x.message)) return show('closed'); show('desk'); tell('people-msg', wrong(x), true); }
}
if (!O) show('closed');
else {
  clicks('people', (id, what) => O.member(id, what.replace('-all', '')));
  clicks('posts', (id, what) => what === 'erase' ? O.erase(+id) : M.forum.moderate(+id, what));
  $('search').addEventListener('submit', act('people-msg', async () => { found = $('find').value.trim(); await members(); }));
  $('more-people').addEventListener('click', act('people-msg', () => members(true)));
  $('more-posts').addEventListener('click', act('posts-msg', () => posts(true)));
  $('which').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; which = b.dataset.w; $('which').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); posts().catch(x => tell('posts-msg', wrong(x), true)); });
  $('enter').addEventListener('click', () => { try { sessionStorage.setItem('toto-back', 'owner'); } catch {} });     // methods.js brings them back
  M.onChange?.(start); start();
}
}
