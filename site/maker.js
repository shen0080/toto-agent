/* "Design a method" on the TOTO methods page. A member describes an idea and the AI writes it as a formula (M.formula), or mixes the site's ingredients by hand.
   Both make the same thing: a method with its own formula, which this page shows with its numbers for the next draw and its result on past draws before it is saved.
   formula.js runs it in a closed space; formula-test.js tests it off the page; methods.js gives us Methods. */
if (window.Members && document.getElementById('f-made')) window.Maker = (() => {
  const M = Members, {$, act, tell} = MemberUI, esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`), count = v => (+v).toLocaleString('en-SG');
  const IDEAS = M.formulaIdeas || L(["Use my 八字, but drop any number that came out in the last 2 draws, and like numbers whose digits add up to 8.", "Put the 49 balls on a 7 by 7 grid and play Conway's Game of Life on it, starting from the last three draws.", 'Trust the Moon and the I Ching, include 8 and 18, avoid 4, and keep half odd and half even.'],
    ['用我的八字，但去掉最近两期开出的号码，并偏爱数字相加等于 8 的号码。', '把 49 个号码排成 7×7 的棋盘，从最近三期的号码开始玩“生命游戏”。', '相信月亮和易经，要有 8 和 18，避开 4，单双各半。']);
  $('f-ideas').lastElementChild.innerHTML = IDEAS.map(t => `<button type="button">${esc(t)}</button>`).join('');
  if (M.formulaNote) $('f-who').textContent = M.formulaNote;
  if (!M.formula) { $('f-form').hidden = $('f-ideas').hidden = $('f-who').hidden = true; $('by-hand').open = true; }
  let talk = [], now = null, worker = null, data = null;          // now: {name, reply, code, avoid, edited, mixed, orders, past}. mixed: {weights, own} of a mix made by hand. orders: every ball, best first, for each past draw
  const NUMBERS = 6, unpack = s => s[0] === ' ' ? [] : [...s].map(c => c.charCodeAt() - 35), get = f => fetch(f, {cache: 'no-cache'}).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
  const loaded = Pick.load().then(d => { data = d; data.by = new Map(d.rows.map(r => [r[0], r])); Methods.redraw(); });
  loaded.catch(console.error);
  let old; const oldMethods = () => old ||= get('past-methods.json').catch(e => { old = null; throw e; });
  // A mix made by hand is saved as its ingredients, which say the same as its formula, so it also plays the Malaysian games.
  const rules = () => ({weights: {}, own: [], ...now.mixed, avoid: now.avoid, bet: +$('bet').value, mix: $('mix').value, check: $('check').value, ...(now.mixed ? {} : {code: now.code, about: now.edited ? '' : now.reply})});
  const stop = () => { worker?.terminate(); worker = null; };

  // ---------- the method being made ----------
  function numbers() {
    const next = Methods.next(), me = Methods.me(), r = rules(), b = r.bet; let order, wrong = '';
    if (Games.now.my && now.mixed) {
      const here = Methods.here(), t = here?.parts && Pick.ticket(r, here, me);
      return void ($('f-nums').innerHTML = `<h4>${L(`Numbers for ${esc(Games.now.name)}`, `${esc(Games.now.name)} 的号码`)}</h4>${t ? `<span class="mini">${t.map(x => `<b>${+x}</b>`).join('')}</span>` : `<p>${L('None of its ingredients has numbers for this draw.', '它所用的成分在这一期都没有号码。')}</p>`}`);
    }
    try { order = next && Formula.rank(now.code, Pick.at(next, me)).filter(x => !r.avoid.includes(x[0])); } catch (e) { wrong = e.message; }
    if (!order) return void ($('f-nums').innerHTML = `<p>${esc(wrong || (Games.now.my ? L('This kind of method works on Singapore TOTO only for now. Choose SG TOTO 6/49 above to see its numbers.', '这种方法目前只适用于新加坡 TOTO。请在上方选择 SG TOTO 6/49 查看号码。') : L('The next draw is not open yet.', '下一期尚未开放。')))}</p>`);
    const list = Pick.choose(order.map(x => x[0]), r, next.parts).slice(0, b).sort((x, y) => x - y), cut = order[b - 1][1], clear = order.filter(x => x[1] > cut).length, tied = order.filter(x => x[1] === cut).length, plain = r.mix === 'any' && r.check === 'none';
    $('f-nums').innerHTML = `<h4>${L(`Numbers for draw ${+next.draw}, ${esc(next.date)}`, `第 ${+next.draw} 期（${esc(next.date)}）的号码`)}</h4><span class="mini">${list.map(x => `<b>${+x}</b>`).join('')}</span>
      ${plain && clear + tied > b ? `<p class="small">${clear ? L(`Your method clearly chose ${clear} of these. ${tied} numbers tied for the last ${b - clear === 1 ? 'place' : b - clear + ' places'}, so a fixed shuffle decided.`, `其中 ${clear} 个由您的方法选出。其余 ${b - clear} 个名额有 ${tied} 个号码得分相同，由固定的随机顺序决定。`) : L(`${tied} numbers were equal at the top, so a fixed shuffle chose between them.`, `有 ${tied} 个号码并列最高，由固定的随机顺序决定。`)}</p>` : ''}
      ${r.avoid.length ? `<p class="small">${L('Never picks ', '从不选 ')}${r.avoid.map(Number).join(L(', ', '、'))}${L('.', '。')}</p>` : ''}${needsBazi() ? `<p><strong>${L('It uses your 八字. Save your 八字 above first.', '它会用到您的八字，请先在上方保存。')}</strong></p>` : ''}`;
  }
  const needsBazi = () => Bazi.uses(rules()) && !Methods.me()?.bazi;
  const title = L('Test on past draws', '过往开彩测试');
  function result(done = 0, of = 1048) {
    $('f-past').innerHTML = Games.now.my ? (now.mixed ? `<h4>${title}</h4><p>${L('Its result for this game appears on its card after you save it.', '保存后，它在该游戏的成绩会显示在卡片上。')}</p>` : '') : now.past ? Methods.result({rules: rules(), past: {toto: now.past}}) : now.wrong ? `<h4>${title}</h4><p>${esc(now.wrong)}</p>`
      : `<h4>${L('Testing it on past draws', '正在用过往开彩测试')}</h4><progress max="${+of}" value="${+done}"></progress><p class="small">${L(`${count(done)} of ${count(of)} draws. Each pick sees only the draws before it.`, `已完成 ${count(done)} / ${count(of)} 期。每次选号只看到之前的开彩。`)}</p>`;
  }
  // A new bet type, balance or check changes which balls are taken, not their order, so the draws needn't be replayed.
  function finish() {
    const r = rules(), some = d => !now.mixed || now.mixed.own.length || Object.keys(now.mixed.weights).some(k => now.methods[d][k].length);      // a mix sits out a draw none of its ingredients has numbers for
    now.past = FormulaTest.score(now.orders.filter(([d]) => some(d)).map(([d, order]) => { const [, n, lucky] = now.values[d]; return [d, Pick.choose(order.filter(x => !r.avoid.includes(x)), r, {balls: 49, count: n, lucky})]; }), data.rows, r.bet, data.amounts); result();
  }
  function draw() {
    $('f-empty').hidden = true; $('f-made').hidden = false; $('f-title').textContent = now.name; $('f-what').textContent = now.reply; $('f-hand').hidden = !now.edited; $('f-code').value = now.code; $('mname').value = now.name; tell('f-code-msg', '');
    const full = $('save').disabled; tell('f-save-msg', full ? L('You already have 3 methods. Retire one to save this.', '您已有 3 个方法。停用其中一个才能保存。') : ''); numbers(); result();
  }
  // It has to work on the next draw and on the earliest one of the test, when the fewest draws are known.
  function works(code) {
    const next = Methods.next(), first = data.by.get(3095), names = Object.fromEntries([...Object.keys(next?.tickets || NAMES), ...Object.keys(Bazi.WAYS)].map(k => [k, [1, 2, 3, 4, 5, 6]]));
    if (next) Formula.rank(code, Pick.at(next, Methods.me())); Formula.rank(code, {draws: Object.freeze(Formula.known.filter(d => d.draw < 3095)), next: Formula.coming(first[0], first[1]), methods: names});
  }
  async function test() {
    stop(); const mine = now, fail = m => { if (mine !== now) return; stop(); mine.wrong = m; result(); }; let past;
    try { past = await oldMethods(); } catch { return fail(L("The past picks didn't load. Please refresh the page.", '过往选号未能载入，请刷新页面。')); } if (mine !== now) return;
    const me = Methods.me(), own = Bazi.uses({weights: {}, code: now.code}) && me?.bazi, methods = mine.methods = {}, ties = {}; mine.values = past.draws;
    for (const [d, [s, , , order]] of Object.entries(past.draws)) {
      ties[d] = unpack(order);
      const at = i => unpack(s.slice(i * NUMBERS, (i + 1) * NUMBERS)), m = methods[d] = Object.fromEntries(past.names.map((k, i) => [k, at(i)]));
      for (const k in Bazi.WAYS) m[k] = own ? at(past.names.length + past.elements.indexOf(Bazi.lucky(k, me.bazi, me.luck, data.by.get(+d)[1]))) : [];
    }
    const w = worker = new Worker('formula-test.js'), late = setTimeout(() => fail(L('This method is too slow to test. Ask for a simpler one.', '这个方法太慢，无法测试。请要求更简单的。')), 120000);
    w.onerror = () => { clearTimeout(late); fail(L("The test didn't start. Please try again.", '测试未能开始，请再试一次。')); };
    w.onmessage = e => { if (mine !== now) return clearTimeout(late); const {done, of, lists, error} = e.data; if (!error && !lists) return result(done, of); clearTimeout(late); if (error) return fail(error); stop(); mine.orders = lists; finish(); };
    w.postMessage({code: now.code, rows: data.rows, methods, ties});
  }
  const answer = m => JSON.stringify({reply: m.reply, name: m.name, code: m.code, avoid: m.avoid, bet: m.bet, balance: m.mix, check: m.check});
  function show(m) {
    now = {avoid: [], ...m, orders: null, past: null, wrong: ''}; for (const [id, v] of [['bet', m.bet], ['mix', m.mix], ['check', m.check]]) if (v !== undefined) $(id).value = v;
    words(); draw(); test(); if (matchMedia('(max-width:820px)').matches) $('f-out').scrollIntoView({block: 'start'}); $('f-title').focus({preventScroll: true});
  }
  const ready = async () => { await loaded.catch(() => { throw Error(L("The past draws didn't load. Please refresh the page.", '过往开彩未能载入，请刷新页面。')); }); await Methods.ready; };

  // ---------- describing it ----------
  const EMPTY = $('f-empty').textContent;
  function words() {
    const on = !!now; $('f-ask').textContent = on ? L('Ask for a change', '要求修改') : L('Your idea', '您的想法'); $('f-go').textContent = on ? L('Change my method', '修改我的方法') : L('Make my method', '制作我的方法');
    $('say').placeholder = on ? L('For example: avoid 4, and count only the last 50 draws', '例如：避开 4，只计算最近 50 期') : ''; $('f-new').hidden = !on && !talk.length; $('f-ideas').hidden = on;
  }
  function reset() { stop(); talk = []; now = null; $('f-form').reset(); $('f-save-form').reset(); Methods.clear(); $('f-made').hidden = true; $('f-empty').hidden = false; $('f-empty').textContent = EMPTY; tell('f-msg', ''); words(); }
  $('f-new').onclick = reset;
  $('f-ideas').onclick = e => { const b = e.target.closest('button'); if (b) { $('say').value = b.textContent; $('say').focus(); } };
  $('f-form').onsubmit = act('f-msg', async () => {
    const t = $('say').value.trim(); if (!t) return; await ready(); tell('f-msg', L('Making your method. This can take up to a minute.', '正在制作您的方法，最多需要一分钟。'));
    const a = await M.formula([...talk, {role: 'user', content: t}].slice(-7), works);          // it checks the formula and asks the AI once more if it doesn't run
    talk = [...talk, {role: 'user', content: t}, {role: 'assistant', content: answer(a)}]; tell('f-msg', '');
    if (!a.code) { tell('f-msg', a.reply); return words(); }
    $('say').value = ''; show(a);
  });
  // ---------- mixing it by hand ----------
  async function hand(r, name, [parts, own]) {
    await ready();
    const reply = [parts && L(`Each ingredient votes for its six numbers: ${parts}.`, `每种成分各为自己的六个号码投票：${parts}。`), own && L(`Your own numbers, ${own}, get 5 votes each.`, `您的号码 ${own} 各得 5 票。`), L('The numbers with the most votes are picked.', '得票最多的号码会被选中。')].filter(Boolean).join(L(' ', ''));
    const m = {name: name.length < 3 ? L('My own mix', '我的组合') : name, reply, code: Formula.from(r), avoid: r.avoid, bet: r.bet, mix: r.mix, check: r.check, mixed: {weights: r.weights, own: r.own}};
    talk = [{role: 'user', content: L('I mixed this method by hand from the ingredients.', '我自己用各种成分组合了这个方法。')}, {role: 'assistant', content: answer(m)}]; show(m);
  }

  // ---------- changing and saving it ----------
  for (const id of ['bet', 'mix', 'check']) $(id).addEventListener('change', () => { if (now) { numbers(); if (now.orders) finish(); } });
  $('f-run').onclick = act('f-code-msg', async () => {
    const code = $('f-code').value; works(code); const m = {...now, ...rules(), name: $('mname').value.trim() || now.name, reply: now.reply, edited: now.edited || code !== now.code, mixed: code === now.code ? now.mixed : undefined, code};
    talk = [...talk, {role: 'user', content: 'I changed the formula by hand.'}, {role: 'assistant', content: answer(m)}]; show(m); $('f-inside').open = true;
  });
  $('f-save-form').onsubmit = act('f-save-msg', async () => {
    if (needsBazi()) throw Error(L('It uses your 八字. Save your 八字 above first.', '它会用到您的八字，请先在上方保存。')); if (!now.past) throw Error(L('Please wait until the test on past draws is done.', '请等过往开彩测试完成。'));
    const r = rules(), past = now.past; await Methods.save($('mname').value, r, {toto: past}); reset();
  });
  if (location.hash === '#maker') Methods.ready.then(() => setTimeout(() => $('maker').scrollIntoView({behavior: 'instant'}), 400));      // after the cards above it are drawn
  return {hand, redraw() { if (now) { numbers(); result(); } }};
})();
