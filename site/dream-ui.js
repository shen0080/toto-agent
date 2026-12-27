{
  const $ = id => document.getElementById(id), D = window.Dream;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const names = Object.fromEntries(D.SYMBOLS.map(s => [s.id, s]));
  let state = { text: $('dream-text').value, add: [], drop: [], sample: true };
  const sources = ks => ks.map(k => D.SOURCES[k]).join(' and ');
  const zhName = s => `<span lang="zh">${esc(s.zh)}</span>`;

  function why(r) {
    if (r.kind === 'seen') return r.seen === String(r.n) ? 'You saw this number' : `From ${esc(r.seen)}, which you saw`;
    if (r.kind === 'symbol') return `${esc(names[r.symbol].en)} ${zhName(names[r.symbol])}, ${esc(sources(r.sources))}`;
    if (r.kind === 'partner') return `Played together with ${r.of} in Hua Hoey`;
    return `Hetu number for ${esc(r.element)}`;
  }

  function draw() {
    const res = D.read(state.text, state), out = $('dream-out');
    $('dream-sample').hidden = !state.sample;
    if (res.care) out.innerHTML = '<h3>This sounds heavy, and it matters more than lottery numbers.</h3><p>If you are thinking about hurting yourself, please talk to someone now. In Singapore, call the Samaritans of Singapore on <a href="tel:1767">1767</a>, any time of day. In danger, call 995 or 999.</p>';
    else if (!res.ticket.length) out.innerHTML = '<h3>We didn\'t recognise a symbol yet</h3><p>Name the animals, people, places or numbers in your dream, or pick one from the list below.</p>';
    else out.innerHTML = `<h3>Your dream's numbers</h3><div class="balls">${res.ticket.map(n => `<b>${n}</b>`).join('')}</div><ul class="why">${res.reasons.map(r => `<li><b>${r.n}</b><span>${why(r)}</span></li>`).join('')}</ul>`;
    $('dream-reading').hidden = res.care;
    const cards = res.numbers.map(x => `<article><span class="zi">${esc(x.seen)}</span><h3>A number you saw</h3><button type="button" data-drop="#${esc(x.seen)}" aria-label="Remove ${esc(x.seen)}">Remove</button><p>Gives ${x.balls.join(', ')}.</p></article>`)
      .concat(res.symbols.map(s => `<article><span class="zi" lang="zh">${esc(s.zh)}</span><h3>${esc(s.en)}</h3><button type="button" data-drop="${s.id}" aria-label="Remove ${esc(s.en)}">Remove</button>
        ${s.line ? `<p class="omen" lang="zh">${esc(s.line)}</p><p>${esc(s.gloss)}</p>` : ''}
        <p class="small">Numbers: ${s.numbers.map(x => `${x.n} (${esc(sources(x.sources))})`).join(', ')}.${s.note ? ' ' + esc(s.note) : ''}</p></article>`));
    $('dream-symbols').innerHTML = cards.join('') || '<p>No symbols yet.</p>';
    const shown = new Set(res.symbols.map(s => s.id));
    $('dream-add').innerHTML = '<option value="">Choose…</option>' + D.SYMBOLS.filter(s => !shown.has(s.id)).sort((a, b) => a.en.localeCompare(b.en)).map(s => `<option value="${s.id}">${esc(s.en)} ${esc(s.zh)}</option>`).join('');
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
