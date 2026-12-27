{
  const $ = id => document.getElementById(id), D = window.Dream;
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

  function why(r) {
    if (r.kind === 'seen') return r.seen === String(r.n) ? L('You saw this number', '您看到的数字') : L(`From ${esc(r.seen)}, which you saw`, `来自您看到的 ${esc(r.seen)}`);
    if (r.kind === 'symbol') return L(`${esc(names[r.symbol].en)} ${zhName(names[r.symbol])}, `, `${esc(names[r.symbol].zh)}，`) + esc(sources(r.sources));
    if (r.kind === 'partner') return L(`Played together with ${r.of} in Hua Hoey`, `花会中与 ${r.of} 搭配`);
    return L(`Hetu number for ${esc(r.element)}`, `河图中属${ZH[r.element]}的数`);
  }

  function draw() {
    const res = D.read(state.text, state), out = $('dream-out');
    $('dream-sample').hidden = !state.sample;
    if (res.care) out.innerHTML = L('<h3>This sounds heavy, and it matters more than lottery numbers.</h3><p>If you are thinking about hurting yourself, please talk to someone now. In Singapore, call the Samaritans of Singapore on <a href="tel:1767">1767</a>, any time of day. In danger, call 995 or 999.</p>',
      '<h3>这听起来很沉重，比彩票号码重要得多。</h3><p>如果您想伤害自己，请现在就找人谈谈。在新加坡，可随时拨打新加坡援人协会（Samaritans of Singapore）热线 <a href="tel:1767">1767</a>。如有危险，请拨 995 或 999。</p>');
    else if (!res.ticket.length) out.innerHTML = L('<h3>We didn\'t recognise a symbol yet</h3><p>Name the animals, people, places or numbers in your dream, or pick one from the list below.</p>', '<h3>还没有认出意象</h3><p>请写出梦中的动物、人物、地点或数字，或从下面的列表中选择。</p>');
    else out.innerHTML = `<h3>${L("Your dream's numbers", '您的梦境号码')}</h3><div class="balls">${res.ticket.map(n => `<b>${n}</b>`).join('')}</div><ul class="why">${res.reasons.map(r => `<li><b>${r.n}</b><span>${why(r)}</span></li>`).join('')}</ul>`;
    $('dream-reading').hidden = res.care;
    const cards = res.numbers.map(x => `<article><span class="zi">${esc(x.seen)}</span><h3>${L('A number you saw', '您看到的数字')}</h3><button type="button" data-drop="#${esc(x.seen)}" aria-label="${L('Remove ', '移除 ')}${esc(x.seen)}">${L('Remove', '移除')}</button><p>${L(`Gives ${x.balls.join(', ')}.`, `得出 ${x.balls.join('、')}。`)}</p></article>`)
      .concat(res.symbols.map(s => `<article><span class="zi" lang="zh">${esc(s.zh)}</span><h3>${esc(L(s.en, `五行属${ZH[s.element]}`))}</h3><button type="button" data-drop="${s.id}" aria-label="${L('Remove ', '移除')}${esc(label(s))}">${L('Remove', '移除')}</button>
        ${s.line ? `<p class="omen" lang="zh">${esc(omen(s.line))}</p>${L(`<p>${esc(s.gloss)}</p>`, '')}` : ''}
        <p class="small">${L(`Numbers: ${s.numbers.map(x => `${x.n} (${esc(sources(x.sources))})`).join(', ')}.${s.note ? ' ' + esc(s.note) : ''}`, `号码：${s.numbers.map(x => `${x.n}（${sources(x.sources)}）`).join('、')}。${s.note && NOTE[s.id] || ''}`)}</p></article>`));
    $('dream-symbols').innerHTML = cards.join('') || L('<p>No symbols yet.</p>', '<p>还没有意象。</p>');
    const shown = new Set(res.symbols.map(s => s.id));
    $('dream-add').innerHTML = `<option value="">${L('Choose…', '请选择…')}</option>` + D.SYMBOLS.filter(s => !shown.has(s.id)).sort((a, b) => label(a).localeCompare(label(b), L('en', 'zh-CN'))).map(s => `<option value="${s.id}">${esc(L(`${s.en} ${s.zh}`, s.zh))}</option>`).join('');
  }
  const set = change => { state = { ...state, ...change }; draw(); };

  $('dream-form').addEventListener('submit', e => { e.preventDefault(); set({ text: $('dream-text').value, add: [], drop: [] }); $('dream-out').scrollIntoView({ block: 'nearest' }); });
  $('dream-text').addEventListener('input', () => { if (state.sample) { state.sample = false; $('dream-sample').hidden = true; } });
  $('dream-clear').addEventListener('click', () => { $('dream-text').value = ''; set({ text: '', add: [], drop: [], sample: false }); $('dream-text').focus(); });
  $('dream-add').addEventListener('change', e => { const id = e.target.value; if (id) set({ add: [...state.add, id], drop: state.drop.filter(x => x !== id) }); });
  $('dream-symbols').addEventListener('click', e => {
    const key = e.target.closest('button')?.dataset.drop;
    if (key) { set({ drop: [...state.drop, key], add: state.add.filter(x => x !== key) }); $('dream-add').focus(); }
  });
  // On claude.ai a new version reloads the page; this puts the visitor's dream back. Elsewhere it does nothing.
  const hot = window.claude?.hot, start = saved => { if (saved?.text !== undefined) { state = { ...state, ...saved }; $('dream-text').value = saved.typed ?? saved.text; } draw(); };
  hot?.snapshot?.(() => ({ ...state, typed: $('dream-text').value }));
  if (hot?.ready) hot.ready(start); else start(hot?.data);
}
