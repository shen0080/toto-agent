/* The diagrams: Later Heaven bagua, Hetu, Luoshu. South is at the top, as on a Chinese compass. */
const ART = (() => {
  const P = Math.PI, xy = (r, a) => [r * Math.sin(a), -r * Math.cos(a)];
  // clockwise from the south; lines from the bottom, which faces the centre
  const GUA = [['离', 'Li', 'fire', [1, 0, 1], 9], ['坤', 'Kun', 'earth', [0, 0, 0], 2], ['兑', 'Dui', 'metal', [1, 1, 0], 7], ['乾', 'Qian', 'metal', [1, 1, 1], 6],
    ['坎', 'Kan', 'water', [0, 1, 0], 1], ['艮', 'Gen', 'earth', [0, 0, 1], 8], ['震', 'Zhen', 'wood', [1, 0, 0], 3], ['巽', 'Xun', 'wood', [0, 1, 1], 4]];
  const SQUARE = [4, 9, 2, 3, 5, 7, 8, 1, 6];
  const oct = r => [...Array(8)].map((_, i) => xy(r, (i + .5) * P / 4).map(v => v.toFixed(1)).join()).join(' ');
  const yao = (x, y, w, h, solid) => solid ? `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}"/>` : `<rect x="${x - w / 2}" y="${y}" width="${w * .43}" height="${h}"/><rect x="${x + w * .07}" y="${y}" width="${w * .43}" height="${h}"/>`;
  const taiji = r => `<g class="taiji"><circle class="yang" r="${r}"/><path class="yin" d="M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${r / 2} ${r / 2} 0 0 1 0 0A${r / 2} ${r / 2} 0 0 0 0 ${-r}Z"/><circle class="yin" cy="${-r / 2}" r="${r / 7}"/><circle class="yang" cy="${r / 2}" r="${r / 7}"/><circle class="rim" r="${r}"/></g>`;
  const bagua = () => `<svg viewBox="-250 -250 500 500" role="img" aria-label="${L('Bagua: eight trigrams around the yin-yang symbol', '八卦：八个卦象环绕太极')}"><polygon class="shade" points="${oct(246)}" transform="translate(0 6)"/><polygon class="plate" points="${oct(244)}"/><polygon class="edge" points="${oct(232)}"/><polygon class="edge" points="${oct(118)}"/>
    ${GUA.map((g, i) => { const [a, b] = xy(118 / Math.cos(P / 8), (i + .5) * P / 4), [c, d] = xy(232 / Math.cos(P / 8) * Math.cos(P / 8), (i + .5) * P / 4); return `<line class="edge" x1="${a * Math.cos(P / 8)}" y1="${b * Math.cos(P / 8)}" x2="${c}" y2="${d}"/>`; }).join('')}
    ${GUA.map(([zh, , , l], i) => `<g transform="rotate(${i * 45})"><g class="ink">${l.map((s, k) => yao(0, -132 - k * 15, 70, 9, s)).join('')}</g><text class="zh" y="-181" text-anchor="middle">${zh}</text></g>`).join('')}${taiji(84)}</svg>`;
  const dot = (x, y, odd, hot) => `<circle class="${odd ? 'odd' : 'even'}${hot ? ' lit' : ''}" cx="${x}" cy="${y}" r="6"/>`;
  const chain = pts => `<polyline class="link" points="${pts.map(p => p.join()).join(' ')}"/>`;
  const run = (n, x, y, dx, dy) => { const p = [...Array(n)].map((_, i) => [x + (i - (n - 1) / 2) * dx, y + (i - (n - 1) / 2) * dy]); return chain(p) + p.map(q => dot(...q, n % 2)).join(''); };
  const hetu = () => `<svg viewBox="-150 -150 300 300" role="img" aria-label="${L('Hetu: numbers 1 to 10 as dots, paired by element', '河图：以圆点表示 1 至 10，按五行配对')}">
    ${run(7, 0, -128, 20, 0)}${run(2, 0, -92, 20, 0)}${run(1, 0, 92, 20, 0)}${run(6, 0, 128, 20, 0)}${run(8, -128, 0, 0, 20)}${run(3, -92, 0, 0, 20)}${run(4, 92, 0, 0, 20)}${run(9, 128, 0, 0, 20)}
    ${run(5, 0, -44, 20, 0)}${run(5, 0, 44, 20, 0)}${chain([[-20, 0], [20, 0]])}${chain([[0, -20], [0, 20]])}${[[0, 0], [-20, 0], [20, 0], [0, -20], [0, 20]].map(p => dot(...p, 1)).join('')}</svg>`;
  // Each palace: its Luoshu number, trigram, and the agent's numbers that count down to it in nines. In 4D the digits stand in their own palace, and 0 (for 10) with the 5 in the centre.
  const luoshu = pick => `<div class="luoshu">${SQUARE.map(n => { const g = GUA.find(x => x[4] === n), mine = pick.filter(x => (x ? (x - 1) % 9 + 1 : 5) === n); return `<div class="${mine.length ? 'on' : ''}"><small>${g ? g[0] + L(' ' + g[1], '') : L('中 Centre', '中')}</small><b>${n}</b><span>${mine.join(', ') || '&nbsp;'}</span></div>`; }).join('')}</div>`;
  const hexagram = (lines, move) => `<svg viewBox="0 0 120 118" role="img" aria-label="${L(`Six-line hexagram, line ${move} moving`, `六爻卦，第 ${move} 爻动`)}">${lines.map((s, i) => `<g class="${i + 1 === move ? 'move' : 'ink'}">${yao(60, 104 - i * 20, 116, 12, s)}</g>`).join('')}</svg>`;
  return {bagua, hetu, luoshu, hexagram, taiji};
})();
