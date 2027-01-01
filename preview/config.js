/* PREVIEW ONLY. Made-up members and scores, to look at the design. Never copied into site/. */
{
  const note = document.createElement('p');
  note.style.cssText = 'position:fixed;z-index:20;left:0;right:0;bottom:0;margin:0;max-width:none;padding:6px 12px;background:#fff;color:#221310;font:700 13px/1.4 system-ui,sans-serif;text-align:center';
  note.textContent = L('Preview with made-up members and scores. You are logged in as a sample member.', '预览版，会员与得分均为虚构。您已以示例会员登录。');
  document.body.prepend(note);
  // The preview can't use a microphone, so its button fills in one English and one Mandarin sample dream or idea in turn, and says so.
  window.DREAM_SPEECH_NOTE = L('This preview can\'t use your microphone, so the button fills in a made-up dream. To speak your own, open <a href="https://tiobehpio.com/dream.html" target="_blank" rel="noopener">tiobehpio.com/dream.html</a>.', '预览版不能使用麦克风，按钮只会填入虚构的梦。想说出自己的梦，请打开 <a href="https://tiobehpio.com/dream.html" target="_blank" rel="noopener">tiobehpio.com/dream.html</a>。');
  let turn = document.documentElement.lang.startsWith('zh') ? 1 : 0;
  window.DREAM_SPEECH_SAMPLE = () => [{text: 'A big tiger walked into my house and my father was fishing by the river.', language: 'en'}, {text: '我梦见一条龙从海里飞出来，后来奶奶给了我一个红包。', language: 'zh'}][turn++ % 2];
  if (document.getElementById('say') || /(^|\/)methods\.html/.test(location.pathname)) {
    window.DREAM_SPEECH_NOTE = L('This preview can\'t use your microphone, so the button fills in a made-up idea.', '预览版不能使用麦克风，按钮只会填入虚构的想法。');
    window.DREAM_SPEECH_SAMPLE = () => window.SITE_SIDE === '4d' ? [{text: 'Trust the Moon, start with 8, and avoid 4.', language: 'en'}, {text: '相信月亮，第一位要八，避开四。', language: 'zh'}][turn++ % 2] : [{text: 'Trust the Moon, include 8 and 18, and avoid 4.', language: 'en'}, {text: '相信月亮，要有八和十八，避开四。', language: 'zh'}][turn++ % 2];
  }
  const wait = x => new Promise(r => setTimeout(r, 250, x)), base = {own: [], avoid: [], bet: 6, mix: 'any', check: 'none'};
  const past = (id, bet, wins, n) => Array.from({length: n}, (_, i) => ({method_id: id, draw: 4246 - i, date: 'sample draw', numbers: [3, 8, 14, 18, 27, 33, 41].slice(0, bet), cost: bet > 6 ? 7 : 1, matches: i < wins ? 3 : 1, prize: i < wins ? (bet > 6 ? 40 : 10) : 0}));
  let signed = false; try { signed = !!localStorage.getItem('toto-member'); } catch {}
  let name = 'SampleMei', next = 3, bazi = null, luck = null;
  try { [bazi, luck] = JSON.parse(localStorage.getItem('toto-sample-bazi')) || [null, null]; } catch {}
  // Made-up results of the test on past draws, for every game of the side. hours: how long ago the method was saved.
  const tried = (wins, luck, beats, draws, best) => Object.fromEntries((window.SITE_SIDE === '4d' ? ['4d', 'magnum', 'sportstoto', 'damacai'] : ['toto', 'star', 'power', 'supreme']).map((g, i) => [g, {draws, first: '2015-09-24', last: '2025-12-25', wins: wins - i, luck, beats: beats - i * 3, spent: draws, won: i === 2 ? null : 410 - i, waiting: i === 2 ? 1 : 0, best}])), hours = h => new Date(Date.now() - h * 36e5).toISOString();
  const balls = [[3158, '2016-05-02', [2, 6, 7, 8, 14, 20, 23], 190, [[6, 7, 8, 14], null]], [3207, '2016-10-20', [3, 4, 6, 25, 26, 41], 25, [[3, 6, 25], 41]], [3184, '2016-08-01', [6, 14, 15, 37, 39, 40], 10]],
    digits = [[4327, '2018-10-10', '0829', 2250, [['first', '8092'], ['starter', '2098']]], [2065, '2004-04-28', '8348', 250, [['starter', '8348']]], [2071, '2004-05-09', '8293', 60]];      // the last of each is from before the winning numbers were saved
  let methods = [
    {id: 1, name: 'Moon over Bedok', rules: {...base, weights: {moon_phase: 4, tidal_force: 2}, own: [8, 18], avoid: [4]}, past: tried(31, 19.5, 99.31, 1048, balls), created_at: hours(200), tickets: past(1, 6, 1, 9)},
    {id: 2, name: 'Dragon in balance', rules: {...base, weights: {chinese_iching: 5}, bet: 7, mix: 'odd_even', check: 'plum_blossom'}, past: tried(38, 32.4, 85.4, 1048, balls), created_at: hours(5.3), tickets: past(2, 7, 0, 5)}];
  // The 4D side has its own sample methods.
  const FOUR = window.SITE_SIDE === '4d', past4 = (id, number, bet, cost, wins, n) => Array.from({length: n}, (_, i) => ({method_id: id, draw: 5580 - i, date: 'sample draw', number, bet, cost, hits: i < wins ? 1 : 0, prize: i < wins ? 60 : 0}));
  if (FOUR) methods = [
    {id: 1, name: 'Moon over Bedok 4D', rules: {weights: {moon_phase: 4, tidal_force: 2}, own: '8___', avoid: '4', bet: 'big'}, past: tried(20, 11.1, 99.1, 4818, digits), created_at: hours(200), tickets: past4(1, '8293', 'big', 1, 1, 9)},
    {id: 2, name: 'Any order', rules: {weights: {chinese_iching: 5}, own: '____', avoid: '', bet: 'system', mix: 'odd_even', check: 'plum_blossom'}, past: tried(217, 221.4, 38.2, 4818, digits), created_at: hours(5.3), tickets: past4(2, '1924', 'system', 24, 0, 5)}];
  const taken = n => ['samplewei', 'sampleravi', 'sampleaishah'].includes(n.toLowerCase());
  const username = n => { if (!/^[A-Za-z0-9_\u3400-\u9fff]+$/.test(n)) throw Error('Use only letters, numbers, underscores or Chinese characters, with no spaces.'); if (n.length > 20 || n.length < (/[\u3400-\u9fff]/.test(n) ? 2 : 3)) throw Error('Use 3 to 20 characters, or at least 2 if the name has Chinese characters.'); return true; };
  // The sample forum. You see it as a moderator, so its extra buttons show. A stand-in for the bot bans you if you post an obvious advert; the real one never bans moderators.
  let ban = null; const bot = t => /\b(loans?|casino|for sale|discount|promo\w*|telegram|whatsapp)\b|贷款|优惠|加微信|出售/i.test(t) ? 'advertising' : /\b(iphone|football|movies?|politics)\b|手机|足球|电影/i.test(t) ? 'off_topic' : 'ok';
  // New posts last until you leave the page.
  const ago = m => new Date(Date.now() - m * 6e4).toISOString(), made = (id, topic, author, m, body, more = {}) => ({id, topic_id: topic, author, created_at: ago(m), body, title: null, category: null, gone: false, hidden: false, reported: false, reports: 0, author_banned: false, bot: 'ok', why: null, care: false, todo: false, ...more});
  let posts = [
    made(1, null, 'SampleWei', 3000, 'Could the agent try a method based on the lunar calendar date of each draw? My grandmother always picked numbers that way.\n\nI would like to see it tested against random picks like the others.', {title: 'Idea: numbers from the lunar date', category: 'ideas'}),
    made(2, 1, 'SampleRavi', 2900, 'Nice one. How would you turn the 初八 of a month into six numbers?'), made(3, 1, 'SampleWei', 2700, 'Start with 8, 18, 28, 38 and 48, then use the month for the last one.'),
    made(4, null, 'SampleAishah', 900, '昨晚梦见一条大鱼跳上岸，解梦页面给了我 3、8、13、18、27 和 33。有人也梦过鱼吗？', {title: '梦见大鱼，大家怎么看？', category: 'dreams'}),
    made(5, 4, 'SampleRavi', 400, 'I dreamt of a fish pond last week and got 8 and 33 too.'),
    made(6, 4, 'SampleLoans', 60, 'Need cash fast? Message me for easy money today.', {hidden: true, bot: 'advertising', why: 'advertising', author_banned: true, todo: true}),
    made(8, 1, 'SampleTan', 50, 'I know a good master for this, ask me if you want.', {bot: 'unsure', todo: true}),
    made(7, null, 'SampleRavi', 5000, 'I run two System 7 methods and both are losing so far. Curious how everyone else is doing.', {title: 'How are your methods doing?', category: 'methods'})];
  const mark = p => signed ? {...p, mine: p.author === name} : {...p, bot: null, ...(p.hidden ? {author: null, body: ''} : {})}, live = id => posts.filter(r => r.topic_id === id && !r.gone && !r.hidden), one = id => posts.find(p => p.id === id), last = p => [p, ...live(p.id)].map(x => x.created_at).sort().pop();
  const forum = {
    topics: c => wait({moderator: signed, banned: ban, reported: posts.filter(p => (p.reports || p.todo) && !p.gone).length, topics: posts.filter(p => !p.topic_id && (!c || p.category === c) && (!p.gone || live(p.id).length)).map(p => ({...p, last_at: last(p), replies: live(p.id).length})).sort((a, b) => b.last_at.localeCompare(a.last_at))}),
    read: async id => { if (!one(id)) throw Error("This topic isn't here any more."); return wait({moderator: signed, banned: ban, posts: posts.filter(p => p.id === id || p.topic_id === id).map(mark)}); },
    post: async (topic, category, title, body) => { if (/https?:|www\.|\.com\b/i.test(title + body)) throw Error("Links and email addresses aren't allowed here."); const id = posts.length + 1; const v = bot((title || '') + ' ' + body), bad = v !== 'ok'; if (bad) ban = {until: new Date(Date.now() + 864e5).toISOString(), why: v}; posts.push(made(id, topic, name, 0, body.trim(), {title, category, hidden: bad, bot: v, why: bad ? v : null, todo: bad})); return wait(id); },
    remove: async id => { Object.assign(one(id), {gone: true, body: ''}, one(id).topic_id ? {} : {title: ''}); }, report: async id => { const p = one(id); p.reported = true; p.reports++; },
    reported: () => wait(posts.filter(p => (p.reports || p.todo) && !p.gone).map(p => ({...p, topic: p.topic_id || p.id}))),
    moderate: async (id, what) => { const p = one(id); const all = on => posts.filter(x => x.author === p.author).forEach(x => { x.author_banned = on; }); if (what === 'hide' || what === 'show') { p.hidden = what === 'hide'; p.reports = 0; p.todo = false; if (what === 'show') { if (p.bot !== 'ok') { all(false); if (p.author === name) ban = null; } p.bot = 'ok'; p.why = null; } } else all(what !== 'unban'); }
  };
  window.TOTO_ACCOUNTS = null;
  // The sample gut feeling test: 22 past draws with random results, and a made-up next draw that closes in three days.
  let g = 11; const rnd = () => (g = g * 48271 % 2147483647) / 2147483647, six = () => { const t = new Set(); while (t.size < 6) t.add(1 + Math.floor(rnd() * 49)); return [...t].sort((a, b) => a - b); };
  const soon = new Date(Date.now() + 3 * 864e5 + 288e5).toISOString().slice(0, 10);
  const felt = Array.from({length: 22}, (_, i) => { const win = six(), numbers = six(); return {draw: 4247 - i, date: new Date(Date.UTC(2026, 11, 28) - i * 3024e5).toISOString().slice(0, 10), numbers, win, matches: numbers.filter(n => win.includes(n)).length, locked_at: '2026-12-20T04:00:00Z'}; });
  const gut = {
    stats: () => wait({next: {draw: 4248, date: soon, closes_at: soon + 'T18:00:00+08:00', picks: 17 + (felt[0].draw === 4248)}, draws: 22, picks: 341, matches: 246, spread: 214.6, strong: 6, best: {draws: 21, matches: 20}}),
    mine: () => wait({name, bazi, picks: [...felt]}),
    save: async (draw, numbers) => { felt.unshift({draw, date: soon, numbers: [...numbers].sort((a, b) => a - b), locked_at: new Date().toISOString(), matches: null}); }
  };
  // The same for 4D: one number, scored by its digits in the right place.
  const four4 = () => Array.from({length: 4}, () => Math.floor(rnd() * 10)), felt4 = Array.from({length: 22}, (_, i) => { const win = four4(), numbers = four4(); return {draw: 5580 - i, date: new Date(Date.UTC(2026, 11, 27) - i * 2016e5).toISOString().slice(0, 10), numbers, win, matches: numbers.filter((n, k) => win[k] === n).length, locked_at: '2026-12-20T04:00:00Z'}; });
  if (FOUR) Object.assign(gut, {
    stats: () => wait({next: {draw: 5581, date: soon, closes_at: soon + 'T18:00:00+08:00', picks: 12 + (felt4[0].draw === 5581)}, draws: 22, picks: 268, matches: 112, spread: 97.3, strong: 5, best: {draws: 21, matches: 12}}),
    mine: () => wait({name, bazi, picks: [...felt4]}), save: async (draw, numbers) => { felt4.unshift({draw, date: soon, numbers: [...numbers], locked_at: new Date().toISOString(), matches: null}); }
  });
  // The sample bets: made-up stakes on real past draws, so the prizes and returns are worked out for real.
  let betId = 1; const bet = (game, draw, date, method, kind, numbers, units, cost, more = {}) => ({id: betId++, game, draw, date, method, method_name: null, changed: false, bet: kind, numbers: numbers.split(' '), units, cost, created_at: date + 'T10:00:00+08:00', ...more});
  const goneBets = []; let sampleBets = [bet('toto', 4247, '2026-12-28', 'mine:2', '7', '3 11 17 21 26 38 45', 1, 7), bet('toto', 4247, '2026-12-28', 'site:chinese_iching', '6', '5 12 24 26 33 47', 2, 2), bet('toto', 4246, '2026-12-24', 'mine:1', '6', '2 8 18 25 33 41', 1, 1),
    bet('toto', 4246, '2026-12-24', 'dream', 'roll', '3 8 13 18 33', 1, 44), bet('toto', 4245, '2026-12-21', 'mine:1', '6', '8 14 18 27 36 41', 1, 1, {changed: true}), bet('4d', 5580, '2026-12-27', 'site:moon_phase', 'ibet', '2043', 1, 1), bet('4d', 5580, '2026-12-27', 'own', 'big', '1234', 40, 40),
    bet('4d', 5579, '2026-12-26', 'own', 'small', '8888', 10, 10, {created_at: '2026-12-28T10:00:00+08:00'}), bet('toto', 4248, '2027-01-01', 'site:agent', '8', '1 4 9 22 26 28 40 46', 1, 28),
    bet('magnum', 20261227, '2026-12-27', 'site:moon_phase', 'big', '1325', 1, 1), bet('damacai', 20261227, '2026-12-27', 'own', 'ibet', '9021', 10, 10), bet('star', 20261227, '2026-12-27', 'mine:1', '7', '6 11 18 22 27 35 49', 1, 7), bet('supreme', 20261226, '2026-12-26', 'quick', '6', '4 13 22 31 40 57', 10, 20), bet('sportstoto', 20261230, '2026-12-30', 'own', 'small', '0361', 5, 5)];
  const bothSides = {toto: FOUR ? [{id: 1, name: 'Moon over Bedok', rules: {...base, weights: {moon_phase: 4}}}, {id: 2, name: 'Dragon in balance', rules: {...base, weights: {chinese_iching: 5}, bet: 7}}] : methods, '4d': FOUR ? methods : [{id: 1, name: 'Moon over Bedok 4D', rules: {weights: {moon_phase: 4}, own: '8___', avoid: '4', bet: 'big'}}]};
  const bets = {
    mine: () => wait({name, bazi, luck, methods: bothSides, bets: [...sampleBets], removed: [...goneBets]}),
    add: async b => { sampleBets.push({...b, id: betId++, method_name: null, created_at: new Date().toISOString()}); return wait(betId - 1); }, remove: async id => { goneBets.push({...sampleBets.find(b => b.id === id), removed_at: new Date().toISOString()}); sampleBets = sampleBets.filter(b => b.id !== id); }
  };
  window.Members = {
    providers: ['google', 'facebook', 'email'],
    top: game => wait(game === 'damacai' || game === 'supreme' ? [] : FOUR ? [{display_name: 'SampleMei', draws: 4818, wins: 20, luck: 11.1, beats: 99.1}] : [{display_name: 'SampleWei', draws: 1048, wins: 33, luck: 19.5, beats: 99.81}, {display_name: 'SampleMei', draws: 1048, wins: 31, luck: 19.5, beats: 99.31}, {display_name: 'SampleRavi', draws: 1048, wins: 45, luck: 32.4, beats: 98.44}]),
    bars: () => wait(FOUR ? ['4d', 'magnum', 'sportstoto', 'damacai'].flatMap(game => ['big', 'small', 'ibet', 'system'].map(bet => ({game, bet, method: 'parallel_worlds', wins: 19, luck: 11.1, beats: 98.54}))) : [['toto', '6', 'chinese_iching', 28, 19.5, 96.78], ['toto', '7', 'chinese_iching+plum_blossom', 42, 32.4, 95.16], ['star', '6', 'chord', 37, 22, 99.85], ['power', '6', 'chord', 51, 35.8, 99.23], ['supreme', '6', 'overdue', 44, 29.8, 99.31]].map(([game, bet, method, wins, luck, beats]) => ({game, bet, method, wins, luck, beats}))),
    past: async ids => Object.fromEntries(methods.filter(m => ids.includes(m.id) && Date.now() - Date.parse(m.created_at) > 6000).map(m => [m.id, m.past = tried(18, 19.5, 41.2, 1048, FOUR ? digits : balls)])),
    abroad: async (game, ids) => ids.flatMap((id, i) => Array.from({length: 6}, (_, k) => ({method_id: id, draw: 20261227 - k, date: `2026-12-${27 - k}`, cost: 1, prize: k === 2 + i ? (FOUR ? 60 : 8) : 0, number: '8293', bet: 'big', hits: 0, numbers: [3, 8, 14, 18, 27, 33], matches: 0}))),
    ready: () => wait(signed), signOut: async () => { signed = false; }, deleteMe: async () => { signed = false; },
    withProvider: async () => { throw Error(L('Sign-in is switched off in this preview.', '预览版不能使用此登录方式。')); }, sendCode: () => wait(), checkCode: async () => { signed = true; },
    me: () => wait({email: 'mei@example.com', name, bazi, luck, methods: [...methods]}), setName: async n => { username(n); if (taken(n)) throw Error('That name is taken.'); name = n; }, setBazi: async (p, l) => { bazi = p; luck = l; try { localStorage.setItem('toto-sample-bazi', JSON.stringify([p, l])); } catch {} methods = methods.filter(m => !m.rules.weights.my_bazi); },
    add: async (n, rules, past = null) => { methods.push({id: next++, name: n, rules, past, created_at: hours(0), tickets: []}); },
    rename: async (id, n) => { methods.find(m => m.id === id).name = n; }, retire: async id => { methods = methods.filter(m => m.id !== id); },
    // The sample owner's page: made-up members and visits. Its buttons change nothing.
    owner: {
      overview: () => wait({owner: true, members: 14, week: 5, month: 14, started: 2, posts: 7, todo: 2}),
      visits: () => { const day = i => new Date(Date.now() + 288e5 - i * 864e5).toISOString().slice(0, 10), seen = [31, 44, 52, 18, 27, 39, 0, 22, 61, 35, 12, 9, 17, 24]; return wait({since: day(40), today: 31, week: 211, month: 640, total: 802, views: 2964, days: seen.map((visits, i) => ({day: day(i), visits})),
        countries: [['SG', 418], ['MY', 121], ['US', 27], ['CN', 22], ['ID', 14], ['AU', 9], ['GB', 6], ['TW', 4], ['JP', 3], ['DE', 2]].map(([country, visits]) => ({country, visits})), pages: [['index', 902], ['4d', 611], ['methods', 268], ['gut', 190], ['dream', 154], ['forum', 98], ['4d-gut', 77]].map(([page, views]) => ({page, views}))}); },
      members: () => wait([{id: 'a', name: 'SampleMei', joined: ago(9000), seen: ago(20), way: 'google', methods: 2, posts: 0, owner: true}, {id: 'b', name: 'SampleWei', joined: ago(6000), seen: ago(300), way: 'email', methods: 1, posts: 2}]),
      methods: () => wait(methods.map(m => ({side: FOUR ? '4d' : 'toto', author: 'SampleMei', tested_at: m.created_at, ...m, past: Object.fromEntries(Object.entries(m.past || {}).map(([g, x], i) => [g, {...x, ranks: !i && x.beats > 97}]))}))),
      posts: () => wait([]), member: () => wait(), erase: () => wait(), private: () => Promise.reject(Error('Nothing here in the preview.'))
    },
    usernameFree: n => wait(username(n) && !taken(n)), forum, gut, bets,
    chat: () => wait(FOUR ? {reply: 'This is a sample answer, because the real agent isn\'t connected in this preview.\n\nI\'d use the Moon\'s phase at strength 4 with the Vedic lunar mansion at strength 2, start with your 8, avoid 4, and keep two odd and two even digits. No method has beaten luck so far, so treat it as an experiment.',
      method: {name: 'Full Moon 8', rules: {weights: {moon_phase: 4, indian_vedic: 2}, own: '8___', avoid: '4', bet: 'big', mix: 'odd_even'}}, left: 19} : {reply: 'This is a sample answer, because the real agent isn\'t connected in this preview.\n\nI\'d mix the Moon\'s phase at strength 4 with the Vedic lunar mansion at strength 2, add your 8 and 18, and avoid 4. No method has beaten random picks so far, so treat it as an experiment.',
      method: {name: 'Full Moon 8 and 18', rules: {...base, weights: {moon_phase: 4, indian_vedic: 2}, own: [8, 18], avoid: [4]}}, left: 19})
  };
}
