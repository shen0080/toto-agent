{
  const $ = id => document.getElementById(id), D = window.Dream, FOUR = window.Dream4D;      // FOUR: this is the 4D dream page
  const PAGE = FOUR ? '4d-methods.html' : 'methods.html';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const names = Object.fromEntries(D.SYMBOLS.map(s => [s.id, s]));
  let state = { text: $('dream-text').value, add: [], drop: [], sample: true };
  const ZH = { H: '花会', L: '老挝彩票', S: '那不勒斯 Smorfia', O: '我们自订', water: '水', fire: '火', wood: '木', metal: '金', earth: '土' };
  const sources = ks => ks.map(k => L(D.SOURCES[k], ZH[k])).join(L(' and ', '与'));
  const label = s => L(s.en, s.zh);
  // The old lines are in traditional characters. The Chinese page is simplified, so these are the characters that differ.
  const OLD = '龍門財內魚遷貓殺豬黃來貴馬攜雞樹鶴懷龜於燒橋樑萬聲煙顯揚開孫興樓穩戶祿廟動諸薩師唸經園憂復見親塚劍對獄錢銀寶婦體無歡樂齒頭髮長壽飛車請飲糞眾錦繡榮鏡', NEW = '龙门财内鱼迁猫杀猪黄来贵马携鸡树鹤怀龟于烧桥梁万声烟显扬开孙兴楼稳户禄庙动诸萨师念经园忧复见亲冢剑对狱钱银宝妇体无欢乐齿头发长寿飞车请饮粪众锦绣荣镜';
  const omen = s => L(s, [...s].map(c => NEW[OLD.indexOf(c)] || c).join(''));
  // Why a symbol the old lists don't cover has its numbers. Same notes as in dream.js.
  const NOTE = { teeth: '古书把掉牙与父母相连，所以先用花会的父母号码，再用 Smorfia 的头部号码。', falling: '旧号码表没有坠落，所以用花会中登高与攀爬的号码。', flying: '旧号码表没有飞行，所以用花会中天空与燕子的号码。', chased: '旧号码表没有被追，所以用花会中抢劫与打斗的号码。',
    lost: '旧号码表没有迷路，所以用花会中林中徘徊与遇河无渡的号码。', vehicle: '1880 年代没有汽车，所以用花会中坐轿与奔马的号码。', plane: '1880 年代没有飞机，所以用花会中天上之物与出洋的号码。' };
  const zhName = s => `<span lang="zh">${esc(s.zh)}</span>`;

  // Members can let their saved 八字 choose among the dream's numbers, or let one of their methods fill the rest of the ticket.
  // All of it happens in this browser. member: null while unknown, {} when logged out, else {me, next, element}.
  let bet = FOUR ? 'big' : '6';                                       // the bet type shown
  let member = null, mixed = null;                     // mixed: '' for the dream only, 'bazi' or a method's id; null until chosen
  const el = e => L(e, ZH[e]);
  const bring = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.body.append(s); });
  async function join() {
    if (!window.Members && !window.TOTO_ACCOUNTS) return;              // accounts are switched off
    let known = false; try { known = !!localStorage.getItem('toto-member'); } catch {}
    member = {};
    if (known) {
      if (!window.Members) { await bring('supabase.js'); await bring('members.js'); }
      if (await window.Members.ready()) {
        await bring('bazi.js'); await bring(FOUR ? 'pick4d.js' : 'pick.js');
        const [me, data] = await Promise.all([window.Members.me(), fetch(FOUR ? '4d.json' : 'data.json', { cache: 'no-cache' }).then(r => r.json())]);
        member = { me, next: data.next, element: me.bazi && data.next ? window.Bazi.draw(me.bazi, me.luck, data.next.date).lucky : '' };
      }
    }
    draw();
  }
  const methods = () => !(FOUR ? member?.next?.ties : member?.next?.parts) ? [] : FOUR ? member.me.methods.filter(m => FOUR.room(m.rules)) : member.me.methods;      // a 4D method needs two places for the dream
  const choice = () => mixed ?? (member?.element ? 'bazi' : '');       // a saved 八字 is used until the member chooses
  function offer() {
    if (!member) return '';
    if (!member.me) return `<p class="offer">${L(`Members can combine a dream with their 八字 or one of their methods. <a href="${PAGE}#login">Log in or join</a>`, `会员可以把梦境与自己的八字或方法结合。<a href="${PAGE}#login">登录或加入</a>`)}</p>`;
    const options = [...(member.element ? [['bazi', L('My 八字', '我的八字')]] : []), ...methods().map(m => [String(m.id), m.name]), ['', L('Nothing, dream only', '不结合，只看梦境')]];
    const missing = [!member.element && L(`<a href="${PAGE}#bazi">save your 八字</a>`, `<a href="${PAGE}#bazi">保存您的八字</a>`), !member.me.methods.length && L(`<a href="${PAGE}#maker">design a method</a>`, `<a href="${PAGE}#maker">设计一个方法</a>`)].filter(Boolean);
    return (options.length > 1 ? `<div class="mix"><label for="dream-mix">${L('Combine this dream with', '把这个梦与以下结合')}</label><select id="dream-mix">${options.map(([v, t]) => `<option value="${v}"${v === choice() ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>` : '')
      + (missing.length ? `<p class="offer">${L(`To combine this dream with ${options.length > 1 ? 'more' : 'your 八字 or your own method'}, ${missing.join(' or ')}.`, `想结合更多，可以${missing.join('或')}。`)}</p>` : '');
  }
  // The dream's first numbers, at most 3, always stay in. The method picks the rest by its own settings.
  function pair(m, res) {
    const from = res.reasons.filter(r => ['seen', 'symbol'].includes(r.kind) && !m.rules.avoid.includes(r.n)).slice(0, 3), list = window.Pick.ranked(m.rules, member.next, member.me, from.map(r => r.n)) || [];
    return { ...res, all: list.map(n => from.find(r => r.n === n) || { n, kind: 'method', name: m.name }) };
  }

  // The 4D page's numbers: the dream alone, with the member's 八字, or with one of their methods.
  function fours(res) {
    if (res.care) return [];
    const m = methods().find(x => String(x.id) === choice());
    return m ? FOUR.join(res, m.rules, r => window.Pick4D.ticket(r, member.next, member.me)).map(x => ({ ...x, parts: x.parts.map(p => p.kind === 'method' ? { ...p, name: m.name } : p) })) : FOUR.numbers(res, choice() === 'bazi' ? member.element : '');
  }
  const gives = x => FOUR ? FOUR.cut(x.seen) : x.balls;

  function why(r) {
    if (r.kind === 'seen') return r.seen === String(r.n) ? L('You saw this number', '您看到的数字') : L(`From ${esc(r.seen)}, which you saw`, `来自您看到的 ${esc(r.seen)}`);
    if (r.kind === 'symbol') return L(`${esc(names[r.symbol].en)} ${zhName(names[r.symbol])}, `, `${esc(names[r.symbol].zh)}，`) + esc(sources(r.sources));
    if (r.kind === 'partner') return L(`Played together with ${r.of} in Hua Hoey`, `花会中与 ${r.of} 搭配`);
    if (r.kind === 'method') return L(`From ${esc(r.name)}`, `来自“${esc(r.name)}”`);
    return L(`Hetu number for ${esc(r.element)}`, `河图中属${ZH[r.element]}的数`);
  }

  // The bar that stays under the menu: the numbers now, and what the last change brought in and took out.
  // why says what the visitor just did. Without it, the numbers shown become the new starting point.
  let last = null, news = '';
  function pin(res, why) {
    const bar = $('dream-pin'); bar.hidden = res.care; if (res.care) { last = null; return; }
    const list = FOUR ? fours(res).map(x => x.n) : Bets.numbers(res.all.map(r => r.n), bet), was = last || list, come = list.filter(n => !was.includes(n)), gone = was.filter(n => !list.includes(n));
    if (!why) news = L('Changes show here.', '号码的变化会显示在这里。');
    else {
      const parts = [come.length && L(`<b>in</b> ${come.join(', ')}`, `<b>加入</b> ${come.join('、')}`), gone.length && L(`<b>out</b> ${gone.join(', ')}`, `<b>移出</b> ${gone.join('、')}`)].filter(Boolean);
      news = `${esc(why)}${L(': ', '：')}${parts.join(L(', ', '，')) || L('same numbers', '号码不变')}`;
    }
    const fresh = why ? come : []; last = list;
    bar.innerHTML = `<p class="pin-name">${L('Dream numbers', '梦境号码')}<small>${FOUR ? '4D' : Bets.name(bet)}</small></p>
      <div class="mini">${list.length ? list.map(n => FOUR ? num(n, fresh.includes(n)) : `<b${fresh.includes(n) ? ' class="hit"' : ''}>${n}</b>`).join('') + (bet === 'roll' ? `<b class="roll">${L('Roll', '滚动')}</b>` : '') : L('No numbers yet', '还没有号码')}</div><p class="pin-news">${news}</p>`;
  }

  // The 4D page: up to three numbers, each with where its digits come from and what the chosen bet costs.
  const num = (n, hit) => `<b class="num${hit ? ' hit' : ''}">${n}</b>`;
  function why4(p) {
    if (p.kind === 'seen') return (p.pair || p.digits) === p.seen ? L('You saw this number', '您看到的数字') : L(`From ${esc(p.seen)}, which you saw`, `来自您看到的 ${esc(p.seen)}`);
    return why(p);
  }
  function draw4(out, list, fit, using, m) {
    const {BETS, title, cost, chance, odds} = Bets4D;
    out.innerHTML = `<h3>${using ? L('Your dream and 八字 numbers', '您的梦境与八字号码') : m ? L('Your dream and method numbers', '您的梦境与方法号码') : list.length > 1 ? L("Your dream's 4D numbers", '您的梦境 4D 号码') : L("Your dream's 4D number", '您的梦境 4D 号码')}</h3>${member?.me ? offer() : ''}<div class="bets" id="dream-bets"><div class="tabs" role="group" aria-label="${L('Bet type', '投注类型')}">${Object.keys(BETS).map(b => `<button type="button" data-k="${b}" aria-pressed="${b === bet}">${title(b)}</button>`).join('')}</div></div>
      <div class="dream-four">${list.map(x => `<div><div class="balls four">${[...x.n].map(d => `<b>${d}</b>`).join('')}</div><ul class="why">${x.parts.map(p => `<li${x.parts.some(q => q.kind === 'method') ? ' class="part"' : ''}><b>${p.digits}</b><span>${why4(p)}${p.fits ? `<em>${L('fits your 八字', '合您的八字')}</em>` : ''}</span></li>`).join('')}</ul>
        <p class="bet-cost">${L(`Costs S$${cost(bet, x.n)}. About a 1 in ${odds(chance(bet, x.n))} chance of a prize.`, `费用 S$${cost(bet, x.n)}，中奖机会约为 ${odds(chance(bet, x.n))} 分之 1。`)}</p></div>`).join('')}</div>${fit ? `<p class="fit">${fit}</p>` : ''}<div id="dream-share"></div>
      <p>${title(bet)}${L(': ', '：')}${BETS[bet][4]}${L(". The chance is the same whatever you dreamt. Dream numbers aren't scored.", '。无论梦见什么，机会都一样。梦境号码不计分。')}</p>${member?.me ? '' : offer()}`;
    $('dream-share').innerHTML = Share.button({title: list.length > 1 ? L('4D numbers from my dream', '我的梦境 4D 号码') : L('4D number from my dream', '我的梦境 4D 号码'), numbers: list.map(x => x.n).join(', '), odds: list.length > 1 ? L(`${title(bet)} bet: about a 1 in ${odds(chance(bet, list[0].n))} chance of a prize with the first number.`, `${title(bet)}：第一个号码的中奖机会约为 ${odds(chance(bet, list[0].n))} 分之 1。`) : Bets4D.said(bet, list[0].n), page: '4d-dream.html'});
    $('dream-bets').onclick = e => { const k = e.target.dataset.k; if (k) { bet = k; draw(); $('dream-bets').querySelector(`[data-k=${k}]`).focus({ preventScroll: true }); } };
  }

  function draw(cause) {
    const m = methods().find(x => String(x.id) === choice()), using = choice() === 'bazi', out = $('dream-out');
    let res = D.read(state.text, { ...state, favour: using ? member.element : '', zeros: !!FOUR }); if (!FOUR && m && res.ticket.length) res = pair(m, res);
    const fit = FOUR ? using ? L(`For draw ${+member.next.draw} your 八字 favours ${el(member.element)}, so your dream's pairs ending in ${D.HETU[member.element].map(n => n % 10).join(' or ')} come first.`, `第 ${+member.next.draw} 期，您的八字喜${el(member.element)}，因此梦中尾数为 ${D.HETU[member.element].map(n => n % 10).join(' 或 ')} 的数字对排在前面。`)
      : m ? L(`For draw ${+member.next.draw}, a pair from your dream takes the first two open places, and your method picks the other digits. The method and its score stay the same.`, `第 ${+member.next.draw} 期，梦中的一对数字放在前两个空位，其余数字由您的方法选出。该方法和它的得分不变。`) : ''
      : using ? L(`For draw ${+member.next.draw} your 八字 favours ${el(member.element)}, so your dream's numbers ending in ${D.HETU[member.element].join(' or ')} come first.`, `第 ${+member.next.draw} 期，您的八字喜${el(member.element)}，因此优先选用梦中尾数为 ${D.HETU[member.element].join(' 或 ')} 的号码。`)
      : m ? L(`For draw ${+member.next.draw}, your dream gives up to 3 numbers and your method picks the rest. The method and its score stay the same.`, `第 ${+member.next.draw} 期，梦境最多提供 3 个号码，其余由您的方法选出。该方法和它的得分不变。`) : '';
    $('dream-sample').hidden = !state.sample; pin(res, cause);
    if (res.care) out.innerHTML = L('<h3>This sounds heavy, and it matters more than lottery numbers.</h3><p>If you are thinking about hurting yourself, please talk to someone now. In Singapore, call the Samaritans of Singapore on <a href="tel:1767">1767</a>, any time of day. In danger, call 995 or 999.</p>',
      '<h3>这听起来很沉重，比彩票号码重要得多。</h3><p>如果您想伤害自己，请现在就找人谈谈。在新加坡，可随时拨打新加坡援人协会（Samaritans of Singapore）热线 <a href="tel:1767">1767</a>。如有危险，请拨 995 或 999。</p>');
    else if (FOUR && m && FOUR.numbers(res).length && !fours(res).length) out.innerHTML = `<h3>${L("This dream and method don't fit together", '这个梦和这个方法无法结合')}</h3><p>${L('Your method avoids every number in this dream, or has no pick for the next draw.', '您的方法避开了梦中的所有数字，或下一期没有选号。')}</p>${offer()}`;
    else if (!(FOUR ? fours(res) : res.ticket).length) out.innerHTML = L('<h3>We didn\'t recognise a symbol yet</h3><p>Name the animals, people, places or numbers in your dream, or pick one from the list below.</p>', '<h3>还没有认出意象</h3><p>请写出梦中的动物、人物、地点或数字，或从下面的列表中选择。</p>');
    else if (FOUR) draw4(out, fours(res), fit, using, m);
    else out.innerHTML = `<h3>${using ? L('Your dream and 八字 numbers', '您的梦境与八字号码') : m ? L('Your dream and method numbers', '您的梦境与方法号码') : L("Your dream's numbers", '您的梦境号码')}</h3>${member?.me ? offer() : ''}<div class="bets" id="dream-bets"></div><div class="balls">${Bets.balls(res.all.map(r => r.n), bet)}</div>${Share.button({title: L('TOTO numbers from my dream, ', '我的梦境 TOTO 号码，') + Bets.name(bet), numbers: Bets.text(res.all.map(r => r.n), bet), odds: Bets.said(bet), page: 'dream.html'})}
      ${res.all.length < Bets.SIZE[bet] ? '' : `<p>${Crowd.line(res.all.map(r => r.n), bet)}</p>`}
      <p class="bet-cost">${L(`${Bets.name(bet)} costs ${Bets.sgd(Bets.cost(bet))}. The chance of 3 or more matches is about 1 in ${Bets.odds(bet)}, whatever you dreamt. Dream numbers aren't scored.`, `${Bets.name(bet)}投注，费用 ${Bets.sgd(Bets.cost(bet))}。无论梦见什么，对中 3 个或以上的机会都约为 ${Bets.odds(bet)} 分之 1。梦境号码不计分。`)}</p>${bet === 'roll' ? `<p>${Bets.ROLL}</p>` : ''}${bet === '6' ? '' : `<p class="small">${Bets.WHY}</p>`}
      ${fit ? `<p class="fit">${fit}</p>` : ''}
      <ul class="why">${res.all.slice(0, Bets.SIZE[bet]).map(r => `<li><b>${r.n}</b><span>${why(r)}${r.fits ? `<em>${L('fits your 八字', '合您的八字')}</em>` : ''}</span></li>`).join('')}</ul>${member?.me ? '' : offer()}`;
    if (!FOUR && $('dream-bets')) Bets.selector($('dream-bets'), bet, t => { bet = t; draw(); });
    $('dream-reading').hidden = res.care;
    const cards = res.numbers.map(x => `<article><span class="zi">${esc(x.seen)}</span><h3>${L('A number you saw', '您看到的数字')}</h3><button type="button" data-drop="#${esc(x.seen)}" aria-label="${L('Remove ', '移除 ')}${esc(x.seen)}">${L('Remove', '移除')}</button><p>${L(`Gives ${gives(x).join(', ')}.`, `得出 ${gives(x).join('、')}。`)}</p></article>`)
      .concat(res.symbols.map(s => `<article><span class="zi" lang="zh">${esc(s.zh)}</span><h3>${esc(L(s.en, `五行属${ZH[s.element]}`))}</h3><button type="button" data-drop="${s.id}" aria-label="${L('Remove ', '移除')}${esc(label(s))}">${L('Remove', '移除')}</button>
        ${s.line ? `<p class="omen" lang="zh">${esc(omen(s.line))}</p>${L(`<p>${esc(s.gloss)}</p>`, '')}` : ''}
        <p class="small">${L(`Numbers: ${s.numbers.map(x => `${x.n} (${esc(sources(x.sources))})`).join(', ')}.${s.note ? ' ' + esc(s.note) : ''}`, `号码：${s.numbers.map(x => `${x.n}（${sources(x.sources)}）`).join('、')}。${s.note && NOTE[s.id] || ''}`)}</p></article>`));
    $('dream-symbols').innerHTML = cards.join('') || L('<p>No symbols yet.</p>', '<p>还没有意象。</p>');
    const shown = new Set(res.symbols.map(s => s.id));
    $('dream-add').innerHTML = `<option value="">${L('Choose…', '请选择…')}</option>` + D.SYMBOLS.filter(s => !shown.has(s.id)).sort((a, b) => label(a).localeCompare(label(b), L('en', 'zh-CN'))).map(s => `<option value="${s.id}">${esc(L(`${s.en} ${s.zh}`, s.zh))}</option>`).join('');
  }
  $('dream-out').addEventListener('change', e => { if (e.target.id === 'dream-mix') { mixed = e.target.value; draw(L('New combination', '更换结合方式')); $('dream-mix').focus(); } });
  const set = (change, cause) => { state = { ...state, ...change }; draw(cause); };
  const CHANGED = L('Dream changed', '梦境已更改');

  // The numbers follow the description a moment after the visitor stops typing. Symbols they added or removed stay that way.
  let typing = 0;
  $('dream-form').addEventListener('submit', e => { e.preventDefault(); clearTimeout(typing); if ($('dream-text').value !== state.text) set({ text: $('dream-text').value, add: [], drop: [] }, CHANGED); $('dream-out').scrollIntoView({ block: 'nearest' }); });
  $('dream-text').addEventListener('input', () => { if (state.sample) { state.sample = false; $('dream-sample').hidden = true; } clearTimeout(typing); typing = setTimeout(() => { const text = $('dream-text').value; if (text !== state.text) set({ text }, CHANGED); }, 600); });
  $('dream-clear').addEventListener('click', () => { clearTimeout(typing); $('dream-text').value = ''; set({ text: '', add: [], drop: [], sample: false }, L('Cleared', '已清空')); $('dream-text').focus(); });
  $('dream-add').addEventListener('change', e => { const id = e.target.value; if (id) set({ add: [...state.add, id], drop: state.drop.filter(x => x !== id) }, L('Added ', '加入') + label(names[id])); });
  $('dream-symbols').addEventListener('click', e => {
    const key = e.target.closest('button')?.dataset.drop;
    if (key) { set({ drop: [...state.drop, key], add: state.add.filter(x => x !== key) }, L('Removed ', '移除') + (names[key] ? label(names[key]) : key.slice(1))); $('dream-add').focus({ preventScroll: true }); }
  });
  // On claude.ai a new version reloads the page; this puts the visitor's dream back. Elsewhere it does nothing.
  const hot = window.claude?.hot, start = saved => { if (saved?.text !== undefined) { state = { ...state, ...saved }; $('dream-text').value = saved.typed ?? saved.text; } draw(); };
  hot?.snapshot?.(() => ({ ...state, typed: $('dream-text').value }));
  if (hot?.ready) hot.ready(start); else start(hot?.data);
  // The menu is one row or two, depending on the window.
  const menu = document.querySelector('nav.site');
  new ResizeObserver(() => document.documentElement.style.setProperty('--menu', menu.offsetHeight + 'px')).observe(menu);
  join().catch(e => { console.error(e); member = null; draw(); });       // without an account the page works as before
}
