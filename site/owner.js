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
// Visits, counted by visit.js since the day it went live.
const PAGE = {index: L('TOTO home and picks', 'TOTO 首页与选号'), '4d': L('4D home and picks', '4D 首页与选号'), gut: L('Gut feeling, TOTO', 'TOTO 直觉测试'), '4d-gut': L('Gut feeling, 4D', '4D 直觉测试'), methods: L('Methods, TOTO', 'TOTO 选号方法'), '4d-methods': L('Methods, 4D', '4D 选号方法'), dream: L('Dreams, TOTO', 'TOTO 解梦'), '4d-dream': L('Dreams, 4D', '4D 解梦'),
  training: L('Training, TOTO', 'TOTO 训练'), '4d-training': L('Training, 4D', '4D 训练'), 'training-run': L('One training run, TOTO', 'TOTO 单次训练'), '4d-training-run': L('One training run, 4D', '4D 单次训练'), forum: L('Forum', '论坛'), tracker: L('Your bets', '投注记录'), account: L('Your account', '我的账户'), connect: L('Connect an AI agent', '连接 AI 智能体'), allow: L('Allow an AI agent', '允许 AI 智能体'), privacy: L('Privacy', '隐私'), 'bet-size': L('How much to bet', '投注多少')};
async function visits() {
  const v = await O.visits(), n = x => (+x).toLocaleString('en-SG'), box = (x, text) => `<div><dt>${text}</dt><dd>${n(x)}</dd></div>`, date = (d, o) => new Intl.DateTimeFormat(L('en-SG', 'zh-CN'), {...o, timeZone: 'UTC'}).format(new Date(d));
  // Up to 8 countries with their share, then the rest together, then visits whose country didn't arrive.
  const names = new Intl.DisplayNames(LANG === 'zh' ? 'zh-Hans' : 'en', {type: 'region'}), land = c => { if (c === 'T1') return L('Tor network', 'Tor 网络'); try { return names.of(c); } catch { return c; } };
  const places = v => { const list = v.countries.filter(c => !['XX', 'ZZ'].includes(c.country)), sum = a => a.reduce((s, c) => s + +c.visits, 0), known = sum(list), all = Math.max(+v.month, known), rest = sum(list.slice(8));
    return bars([...list.slice(0, 8).map(c => [land(c.country), c.visits]), ...(rest ? [[L('Other places', '其他地区'), rest]] : []), ...(all > known ? [[L('Not known', '不详'), all - known]] : [])], all); };
  const bars = (rows, share) => { const top = Math.max(1, ...rows.map(r => +r[1])), pc = x => +x && x / share < .01 ? '<1%' : Math.round(x / share * 100) + '%'; return `<ol${share ? ' class="part"' : ''}>${rows.map(([name, x]) => `<li><span>${esc(name)}</span><i style="width:${+x / top * 100}%"${+x ? '' : ' class="none"'}></i><b>${n(x)}${share ? ` <small>${pc(+x)}</small>` : ''}</b></li>`).join('')}</ol>`; };
  $('visits').innerHTML = box(v.today, L('Today', '今天')) + box(v.week, L('Last 7 days', '近 7 天')) + box(v.month, L('Last 30 days', '近 30 天')) + box(v.total, v.since ? L('Since ', '自 ') + date(v.since, {day: 'numeric', month: 'short', year: 'numeric'}) + L('', ' 起') : L('In total', '总数')) + box(v.views, L('Pages opened in total', '页面打开总次数'));
  $('traffic').innerHTML = v.pages.length ? `<div><h3>${L('Visits by day', '每日访问')}</h3>${bars(v.days.map(d => [date(d.day, {weekday: 'short', day: 'numeric', month: 'short'}), d.visits]))}</div><div><h3>${L('Where visits come from, last 30 days', '近 30 天访问来源')}</h3>${places(v)}<h3>${L('Pages opened most, last 30 days', '近 30 天最常打开的页面')}</h3>${bars(v.pages.map(p => [PAGE[p.page] || p.page, p.views]))}</div>` : `<p>${L('No visits counted yet.', '尚未有访问记录。')}</p>`;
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
// ---------- members' methods, with their settings and results on past draws ----------
const GAME = {toto: 'SG TOTO 6/49', star: 'MY Star 6/50', power: 'MY Power 6/55', supreme: 'MY Supreme 6/58', '4d': 'SG Pools', magnum: 'MY Magnum', sportstoto: 'MY Sports Toto 4D', damacai: 'MY Da Ma Cai'};
const BET4 = {big: L('Big', '大'), small: L('Small', '小'), ibet: 'iBet Big', system: L('System Big', '系统大')}, MIX = {odd_even: L('half odd, half even', '单双各半'), low_high: L('half low, half high', '大小各半')};
function recipe(m) {
  const four = m.side === '4d', r = m.rules, about = k => (four ? Names4D.about(k) : NAMES[k])?.[0] || k, comma = L(', ', '、'), own = k => /^(my_bazi|bazi_)/.test(k) ? about(k).replace(L('Your', '我的'), L('their', '本人')) : about(k);
  return [Object.entries(r.weights).sort((a, b) => b[1] - a[1]).map(([k, w]) => `${own(k)} ${+w}`).join(comma), four ? r.own !== '____' && L('own digits ', '自选数字 ') + r.own.replace(/_/g, '?') : r.own.length && L('own numbers ', '自选号码 ') + r.own.join(comma),
    r.avoid.length && L('avoids ', '避开 ') + [...r.avoid].join(comma), MIX[r.mix], CHECK[r.check], four ? BET4[r.bet] : r.bet > 6 ? L('System ', '系统 ') + r.bet : L('Ordinary bet', '普通投注')].filter(Boolean).join(L('; ', '；'));
}
function method(m) {
  const pc = x => (Math.floor(+x * 10) / 10).toFixed(1) + '%', rows = Object.keys(GAME).filter(g => m.past[g]).map(g => { const x = m.past[g]; return `<li><b>${GAME[g]}</b> ${L(`${+x.wins} wins in ${+x.draws} draws, luck gives ${+x.luck}, beats ${pc(x.beats)} of random pickers`, `${+x.draws} 期中 ${+x.wins} 次，运气平均 ${+x.luck} 次，胜过 ${pc(x.beats)} 的随机选号者`)}${x.ranks ? tag(L('Beats every site method', '胜过本站所有方法')) : ''}</li>`; }).join('');
  return `<article class="post"><p class="meta"><b>${esc(m.name)}</b> <span>${esc(m.author)}${L(', ', '，')}${m.side === '4d' ? '4D' : 'TOTO'}${L(', saved ', '，保存于 ')}${time(m.created_at)}</span></p>${m.rules.code ? `<p class="small">${esc(m.rules.about || L('Its formula was changed by hand.', '公式由会员自行修改。'))}</p><details class="small"><summary>${L('Its formula', '它的公式')}</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(m.rules.code)}</pre></details>` : ''}<p class="small">${esc(recipe(m))}${L('.', '。')}</p>${rows ? `<ul class="small">${rows}</ul>` : `<p class="small">${m.tested_at ? L("Couldn't be tested.", '无法测试。') : L('Its test on past draws is running.', '正在用过往开彩测试。')}</p>`}</article>`;
}
// ---------- private notes ----------
// Every word comes from the database, which gives them to the owner and moderators only. Nothing about them belongs in this public repository.
const day = s => new Intl.DateTimeFormat(L('en-SG', 'zh-CN'), {weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'}).format(new Date(s));
const flat = x => Array.isArray(x) ? x.join('; ') : x && typeof x === 'object' ? Object.entries(x).map(([k, v]) => `${k} ${v}`).join(', ') : x;
const mini = s => s.numbers ? `<span class="mini">${s.numbers.map(n => `<b${s.win?.includes(n) ? ' class="hit"' : ''}>${+n}</b>`).join('')}</span>` : '';
function sitting(s, row) {
  const how = {direct: 'Saw the numbers directly', method: 'Followed a method: ', blend: 'Mixed methods: '}[s.way], from = (s.methods || []).map(k => NAMES[k]?.[0] || k).join(', ');
  const result = s.matches != null ? `${+s.matches} of 6 matched. Winning numbers: ${s.win.join(', ')}` : s.locked_at ? 'Waiting for the draw' : 'Sitting not finished';
  const head = `<b>${esc(time(s.started_at))}</b> <span>draw ${+s.draw}, revision ${+s.rev}${row && s.matches != null ? `, ${+s.matches} of 6` : ''}</span>${tag(s.counts ? 'Counts' : 'Practice')}`;
  const body = `<p class="small">${[how && how + esc(from), esc(s.why || ''), esc(result)].filter(Boolean).map(x => x.replace(/\.$/, '')).join('. ')}.</p>
    ${s.change?.length ? `<h4>Why the numbers changed</h4><ul class="small">${s.change.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <details class="small"><summary>Notes of the sitting (${s.steps.length} of 7 steps)</summary>${s.steps.map((x, i) => `<h4>${i + 1}. ${esc(x.name)} <span>${esc(x.en)}</span></h4><p>${esc(x.text)}</p><p class="from">Step from: ${esc(x.from)}</p>`).join('')}${s.readings ? `<h4>Readings it took in</h4><ul>${Object.entries(s.readings).map(([k, v]) => `<li><b>${esc(k)}</b> ${esc(flat(v))}</li>`).join('')}</ul>` : ''}</details>`;
  return row ? `<details class="fold"><summary><span class="meta">${head}</span>${mini(s)}</summary>${body}</details>` : `<article class="post"><p class="meta">${head}</p>${mini(s)}${body}</article>`;
}
const revision = p => `<details class="fold"><summary><span class="meta"><b>Revision ${+p.rev}</b> <span>level ${+p.level}${p.after_draw ? `, after draw ${+p.after_draw}` : ''}, ${+p.sittings} sitting${+p.sittings === 1 ? '' : 's'}, ${+p.matches} matched in ${+p.draws} draws</span></span></summary><p class="small">${esc(p.changed)}</p><p class="small">${esc(p.guide)}</p></details>`;
// Only the newest is open, older ones are one line each, and a few more come when asked, so the page stays short however long this runs.
async function notes() {
  const d = await O.private(), box = (n, text) => `<div><dt>${text}</dt><dd>${esc(n)}</dd></div>`, t = d.tally, now = d.practice[0], [last, ...past] = d.sittings, old = d.practice.slice(1);
  $('private').innerHTML = `<h2>${esc(d.title)} ${tag('Only the owner and moderators can see this')}</h2>
    <dl class="totals">${box(`${+now.level} of 5`, 'Level of practice')}${box(+now.rev, 'Practice revision')}${box(+t.draws, 'Draws scored')}${box(+t.matches, 'Numbers matched')}${box(t.luck, 'Matches by luck alone')}${box(+t.wins, 'Draws with 3 or more')}</dl>
    <h3>Latest sitting</h3>${last ? sitting(last) : '<p class="small">None yet.</p>'}
    ${past.length ? `<h3>Earlier sittings</h3><div id="past">${past.map(s => sitting(s, true)).join('')}</div><button type="button" class="btn quiet" id="more-past"${past.length < 5 ? ' hidden' : ''}>Show older sittings</button>` : ''}
    <h3>How it practises now</h3><p class="small">${esc(now.guide)}</p>${old.length ? `<h3>Earlier revisions</h3><div id="revs"></div><button type="button" class="btn quiet" id="more-revs">Show older revisions</button>` : ''}
    <details class="small"><summary>How this works, and the five levels</summary>${d.intro.map(x => `<p>${esc(x)}</p>`).join('')}<ol class="levels">${d.levels.map((x, i) => `<li${i + 1 === +now.level ? ' aria-current="step"' : ''}>${esc(x)}</li>`).join('')}</ol><p>${esc(d.levels_note)}</p></details>`;
  let before = past.at(-1)?.started_at;
  const more = $('more-past'), revs = $('more-revs'), next = () => { $('revs').insertAdjacentHTML('beforeend', old.splice(0, 3).map(revision).join('')); revs.hidden = !old.length; };
  if (more) more.onclick = async () => {
    more.disabled = true;
    try { const list = await O.private(before); before = list.at(-1)?.started_at ?? before; $('past').insertAdjacentHTML('beforeend', list.map(s => sitting(s, true)).join('')); more.hidden = list.length < 10; more.textContent = 'Show older sittings'; }
    catch (e) { console.error(e); more.textContent = 'That didn\u2019t load. Try again'; } finally { more.disabled = false; }
  };
  if (revs) { revs.onclick = next; next(); }
  $('private').hidden = false;
}
let shown = 0;
async function methods(more) {
  if (!more) shown = 0;
  const list = await O.methods(shown); if (!more) $('methods').replaceChildren();
  $('methods').insertAdjacentHTML('beforeend', list.map(method).join('')); shown += list.length; $('more-methods').hidden = list.length < 50;
  tell('methods-msg', shown ? '' : L('No methods yet.', '还没有方法。'));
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
    show('desk'); notes().catch(x => console.error(x)); visits().catch(x => tell('visits-msg', wrong(x), true)); methods().catch(x => tell('methods-msg', wrong(x), true)); await Promise.all([members(), posts()]);
  } catch (x) { console.error(x); if (/Only a moderator/.test(x.message)) return show('closed'); show('desk'); tell('people-msg', wrong(x), true); }
}
if (!O) show('closed');
else {
  clicks('people', (id, what) => O.member(id, what.replace('-all', '')));
  clicks('posts', (id, what) => what === 'erase' ? O.erase(+id) : M.forum.moderate(+id, what));
  $('search').addEventListener('submit', act('people-msg', async () => { found = $('find').value.trim(); await members(); }));
  $('more-people').addEventListener('click', act('people-msg', () => members(true)));
  $('more-methods').addEventListener('click', act('methods-msg', () => methods(true)));
  $('more-posts').addEventListener('click', act('posts-msg', () => posts(true)));
  $('which').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; which = b.dataset.w; $('which').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); posts().catch(x => tell('posts-msg', wrong(x), true)); });
  $('enter').addEventListener('click', () => { try { sessionStorage.setItem('toto-back', 'owner'); } catch {} });     // methods.js brings them back
  M.onChange?.(start); start();
}
}
