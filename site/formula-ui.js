/* "Create your own formula" on the TOTO methods page. The member describes any idea, the AI writes it as a formula (M.formula), and this page shows what it does,
   its numbers for the next draw and its result on past draws before anything is saved. formula.js runs it in a closed space; formula-test.js tests it off the page.
   methods.js gives us Methods: {next, ready, save, free}. Without M.formula the section isn't drawn. */
if (window.Members?.formula && document.getElementById('formula')) {
  const M = Members, {$, act, tell} = MemberUI, box = $('formula'), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`), n = v => (+v).toLocaleString('en-SG');
  const IDEAS = M.formulaIdeas || L(["Put the 49 balls on a 7 by 7 grid and play Conway's Game of Life on it, starting from the last three draws.", 'Work out the Moon phase on draw day, find the 40 past draws closest to it, and pick what came out most.', "My grandmother's block was 328 and our old phone ended in 7731. Mix those digits with the draw date until six numbers come out."],
    ['把 49 个号码排成 7×7 的棋盘，从最近三期的号码开始玩“生命游戏”。', '算出开彩日的月相，找出月相最接近的 40 期，选其中最常开出的号码。', '外婆家是 328 座，旧电话尾数是 7731。把这些数字和开彩日期混合，直到得出六个号码。']);
  box.innerHTML = `<h2>${L('Create your own formula', '创建自己的公式')}</h2>
    <p>${L("Describe any way of picking numbers, even one that isn't on this site. The AI writes it as a new formula and explains it back. You see its numbers and its past results before you save.", '描述任何选号方法，即使本站没有也可以。人工智能会把它写成新公式，并向您解释。保存之前，您就能看到它的号码和过往成绩。')}</p>
    <div class="make">
      <div><form id="f-form"><label for="f-say" id="f-ask">${L('Your idea', '您的想法')}</label><textarea id="f-say" rows="5" maxlength="1000" required></textarea>
        <div class="acts"><button class="btn" id="f-go">${L('Write my formula', '写出我的公式')}</button><button type="button" class="btn quiet" id="f-new" hidden>${L('Start again', '重新开始')}</button></div></form>
        <p class="msg" id="f-msg" role="status"></p>
        <div id="f-ideas"><h3>${L('Try one of these', '试试这些')}</h3>${IDEAS.map(t => `<button type="button">${esc(t)}</button>`).join('')}</div>
        <p class="small">${L('A formula can use every past draw, dates, the Moon phase and anything you type. It can’t use outside data such as weather or news.', '公式可以使用所有过往开彩、日期、月相和您输入的任何内容，但不能使用天气、新闻等外部资料。')}</p>
        <p class="small" id="f-who">${M.formulaNote || L('Your words go to a free AI model run by Cloudflare. Please leave out personal details such as full names and phone numbers.', '您的文字会发送给 Cloudflare 运行的免费人工智能模型。请勿输入全名、电话号码等个人资料。')}</p></div>
      <div id="f-out"><p class="empty">${L('Your formula will appear here, with its numbers and its past results.', '您的公式、号码和过往成绩会显示在这里。')}</p></div>
    </div>`;
  let talk = [], now = null, worker = null, data = null;          // now: {name, reply, code, edited, lists, past}
  const loaded = fetch('past-draws.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(d => { data = d; data.past = Object.freeze(Formula.past(d.rows)); Formula.known = data.past; Methods.redraw(); });
  loaded.catch(console.error);
  const at = next => ({draws: Object.freeze(data.past.filter(d => d.draw < next.draw)), next: Formula.coming(next.draw, next.date)});
  const bet = () => +($('f-bet')?.value || 6);
  const stop = () => { worker?.terminate(); worker = null; };

  // ---------- the result panel ----------
  function draw() {
    const next = Methods.next(); let r, wrong = '';
    try { r = next && Formula.rank(now.code, at(next)); } catch (e) { wrong = e.message; }
    $('f-out').innerHTML = `<h3 id="f-title" tabindex="-1"></h3><p id="f-what"></p>${now.edited ? `<p class="small">${L("You changed the formula by hand, so this explanation may no longer fit.", '您手动修改过公式，这段解释可能已不符合。')}</p>` : ''}
      <div id="f-nums"></div><div class="past" id="f-past"></div>
      <details><summary>${L('See or change the formula itself', '查看或修改公式本身')}</summary><label for="f-code" class="small">${L('It is written in a small part of JavaScript. The numbers with the highest scores are picked.', '公式用一小部分 JavaScript 写成，得分最高的号码会被选中。')}</label><textarea id="f-code" rows="14" spellcheck="false" autocapitalize="none" autocomplete="off" maxlength="6000"></textarea>
        <div class="acts"><button type="button" class="btn quiet" id="f-run">${L('Use my changes', '使用我的修改')}</button></div><p class="msg" id="f-code-msg" role="status"></p></details>
      <form id="f-save-form"><div class="grid2"><div><label for="f-name">${L('Method name', '方法名称')}</label><input id="f-name" required minlength="3" maxlength="40"></div><div><label for="f-bet">${L('Bet type', '投注类型')}</label><select id="f-bet">${$('bet').innerHTML}</select></div></div>
        <button class="btn" id="f-save">${L('Save this formula', '保存这个公式')}</button><p class="msg" id="f-save-msg" role="status"></p>
        <p class="small">${L("A saved formula can't be changed, and you can replace it 24 hours later. It counts as one of your 3 methods. Other members can't see it. The site's owner and moderators can.", '保存后公式不能修改，24 小时后可以更换。它占用您 3 个方法中的一个。其他会员看不到，本站站长和版主可以看到。')}</p></form>`;
    $('f-title').textContent = now.name; $('f-what').textContent = now.reply; $('f-code').value = now.code; $('f-name').value = now.name; if (now.bet) $('f-bet').value = now.bet;
    const numbers = () => {
      if (!r) return void ($('f-nums').innerHTML = `<p>${esc(wrong || (Games.now.my ? L('Your own formulas work on Singapore TOTO only for now. Choose SG TOTO 6/49 above to see its numbers.', '自创公式目前只适用于新加坡 TOTO。请在上方选择 SG TOTO 6/49 查看号码。') : L('The next draw is not open yet.', '下一期尚未开放。')))}</p>`);
      const b = bet(), list = r.slice(0, b).map(x => x[0]).sort((a, c) => a - c), cut = r[b - 1][1], clear = r.filter(x => x[1] > cut).length, tied = r.filter(x => x[1] === cut).length;
      $('f-nums').innerHTML = `<h4>${L(`Numbers for draw ${+next.draw}, ${esc(next.date)}`, `第 ${+next.draw} 期（${esc(next.date)}）的号码`)}</h4><span class="mini">${list.map(x => `<b>${+x}</b>`).join('')}</span>
        ${clear + tied > b ? `<p class="small">${clear ? L(`Your formula clearly chose ${clear} of these. ${tied} numbers tied for the last ${b - clear === 1 ? 'place' : b - clear + ' places'}, so a fixed shuffle decided.`, `其中 ${clear} 个由您的公式选出。其余 ${b - clear} 个名额有 ${tied} 个号码得分相同，由固定的随机顺序决定。`) : L(`${tied} numbers were equal at the top, so a fixed shuffle chose between them.`, `有 ${tied} 个号码并列最高，由固定的随机顺序决定。`)}</p>` : ''}`;
    };
    numbers(); result();
    $('f-bet').onchange = () => { now.bet = bet(); numbers(); if (now.lists) finish(); };
    $('f-run').onclick = act('f-code-msg', async () => {
      const code = $('f-code').value; try_(code); now = {...now, name: $('f-name').value.trim() || now.name, code, edited: now.edited || code !== now.code, lists: null, past: null}; if (now.edited) talk = [...talk, {role: 'user', content: 'I changed the code by hand. It is now:\n' + code}, {role: 'assistant', content: JSON.stringify({reply: now.reply, name: now.name, code})}]; draw(); test(); $('f-out').querySelector('details').open = true;
    });
    $('f-save-form').onsubmit = act('f-save-msg', async () => {
      if (!now.past) throw Error(L('Please wait until the test on past draws is done.', '请等过往开彩测试完成。'));
      await Methods.save($('f-name').value, {weights: {}, own: [], avoid: [], bet: bet(), mix: 'any', check: 'none', code: now.code, about: now.edited ? '' : now.reply}, {toto: now.past}); reset();
    });
    $('f-save').disabled = !Methods.free(); $('f-save').toggleAttribute('data-off', !Methods.free()); if (!Methods.free()) tell('f-save-msg', L('You already have 3 methods. Retire one to save this.', '您已有 3 个方法。停用其中一个才能保存。'));
  }
  // A formula has to work on the next draw and on the earliest one of the test, when the fewest draws are known.
  function try_(code) { const next = Methods.next(); if (next) Formula.rank(code, at(next)); const first = data.rows.find(r => r[0] === 3095); Formula.rank(code, at({draw: first[0], date: first[1]})); }
  const result = (done, of) => { $('f-past').innerHTML = now.past ? Methods.result({rules: {bet: bet(), code: now.code}, past: {toto: now.past}}) : now.wrong ? `<h4>${L('Test on past draws', '过往开彩测试')}</h4><p>${esc(now.wrong)}</p>` : `<h4>${L('Testing it on past draws', '正在用过往开彩测试')}</h4><progress max="${of || 1048}" value="${done || 0}"></progress><p class="small">${L(`${n(done || 0)} of ${n(of || 1048)} draws. Each pick sees only the draws before it.`, `已完成 ${n(done || 0)} / ${n(of || 1048)} 期。每次选号只看到之前的开彩。`)}</p>`; };
  const finish = () => { now.past = FormulaTest.score(now.lists, data.rows, bet(), data.amounts); result(); };
  function test() {
    stop(); const mine = now, w = worker = new Worker('formula-test.js'), fail = m => { if (mine !== now) return; stop(); mine.wrong = m; result(); };
    let late = setTimeout(() => fail(L('This formula is too slow to test. Ask for a simpler one.', '这个公式太慢，无法测试。请要求更简单的公式。')), 120000);
    w.onerror = () => { clearTimeout(late); fail(L("The test didn't start. Please try again.", '测试未能开始，请再试一次。')); };
    w.onmessage = e => { if (mine !== now) return; const {done, of, lists, error} = e.data; if (error) { clearTimeout(late); return fail(error); } if (!lists) return result(done, of); clearTimeout(late); stop(); mine.lists = lists; finish(); };
    w.postMessage({code: now.code, rows: data.rows});
  }

  // ---------- asking ----------
  const words = () => { const on = !!now; $('f-ask').textContent = on ? L('Ask for a change', '要求修改') : L('Your idea', '您的想法'); $('f-go').textContent = on ? L('Change my formula', '修改我的公式') : L('Write my formula', '写出我的公式'); $('f-say').placeholder = on ? L('For example: avoid 4, and count only the last 50 draws', '例如：避开 4，只计算最近 50 期') : ''; $('f-new').hidden = !on && !talk.length; $('f-ideas').hidden = on; };
  function reset() { stop(); talk = []; now = null; $('f-form').reset(); $('f-out').innerHTML = `<p class="empty">${L('Your formula will appear here, with its numbers and its past results.', '您的公式、号码和过往成绩会显示在这里。')}</p>`; tell('f-msg', ''); words(); }
  $('f-new').onclick = reset;
  $('f-ideas').onclick = e => { const b = e.target.closest('button'); if (b) { $('f-say').value = b.textContent; $('f-say').focus(); } };
  $('f-form').onsubmit = act('f-msg', async () => {
    const t = $('f-say').value.trim(); if (!t) return; await loaded.catch(() => { throw Error(L("The past draws didn't load. Please refresh the page.", '过往开彩未能载入，请刷新页面。')); }); await Methods.ready;
    tell('f-msg', L('Writing your formula. This can take up to a minute.', '正在写您的公式，最多需要一分钟。'));
    const a = await M.formula([...talk, {role: 'user', content: t}].slice(-7), try_);          // it checks the code and asks the AI once more if it doesn't run
    talk = [...talk, {role: 'user', content: t}, {role: 'assistant', content: JSON.stringify({reply: a.reply, name: a.name, code: a.code})}]; tell('f-msg', '');
    if (!a.code) { tell('f-msg', a.reply); return words(); }
    now = {name: a.name, reply: a.reply, code: a.code, bet: now?.bet}; $('f-say').value = ''; words(); draw(); test();
    if (matchMedia('(max-width:820px)').matches) $('f-out').scrollIntoView({block: 'start'}); $('f-title').focus({preventScroll: true});
  });
  box.hidden = false; if (location.hash === '#formula') Methods.ready.then(() => setTimeout(() => box.scrollIntoView({behavior: 'instant'}), 400));      // after the cards above it are drawn
}
