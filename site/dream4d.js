/* Turns a dream that dream.js has read into up to three 4D numbers. Fixed rules: the same dream always gives the same numbers.

   1 A number seen in the dream comes first. Four digits are used as they are, and longer numbers are cut into fours.
     What is left over, or a shorter number, gets a 0 in front if its length is odd, and is used as pairs.
   2 Each symbol gives its first number as a pair (9 is 09), in the order dreamt, then its second, and so on.
   3 The pairs are joined two by two. A last pair on its own is completed with the Hetu numbers of its element.

   With a member's 八字, the pairs of steps 1 and 2 that end in a digit of the element it favours for the draw come first, and that element completes a last pair.
   With one of their methods, each of the first three pairs takes the method's first two free places, and the method picks the other digits (join).

   Dream4D.numbers(Dream.read(text, {zeros: true})) -> [{n: '3832', parts: [{digits, kind: 'seen' | 'symbol' | 'element', ...}]}] */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./dream.js')); else root.Dream4D = make(root.Dream);
})(typeof self !== 'undefined' ? self : this, function (Dream) {
  const MOST = 3, HETU = Dream.HETU;
  function cut(seen) {
    const whole = seen.match(/\d{4}/g) || [];
    let rest = seen.slice(whole.length * 4); if (rest.length % 2) rest = '0' + rest;
    return [...whole, ...(rest.match(/\d\d/g) || [])];
  }
  // What the dream gives before anything is joined: whole numbers of four digits, and pairs in order.
  function pieces({ symbols, numbers: seen }, favour) {
    const whole = [], pairs = [];
    for (const x of seen) for (const digits of cut(x.seen)) (digits.length === 4 ? whole : pairs).push({ digits, kind: 'seen', seen: x.seen });
    for (let k = 0; k < 9; k++) for (const s of symbols) if (s.numbers[k]) {
      const digits = String(s.numbers[k].n).padStart(2, '0');
      if (!pairs.some(p => p.digits === digits)) pairs.push({ digits, kind: 'symbol', symbol: s.id, element: s.element, sources: s.numbers[k].sources });
    }
    if (favour) for (const p of pairs) p.fits = HETU[favour].some(h => h % 10 === +p.digits[1]);
    return { whole, pairs: favour ? [...pairs.filter(p => p.fits), ...pairs.filter(p => !p.fits)] : pairs };
  }
  function numbers(res, favour = '') {
    const out = [], { whole, pairs } = pieces(res, favour);
    const add = parts => { const n = parts.map(p => p.digits).join(''); if (out.length < MOST && !out.some(x => x.n === n)) out.push({ n, parts }); };
    for (const w of whole) add([w]);
    for (let i = 0; i < pairs.length && out.length < MOST; i += 2) {
      const a = pairs[i], element = favour || a.element || Object.keys(HETU).find(e => HETU[e].includes(+a.digits[1]));
      add([a, pairs[i + 1] || { digits: HETU[element].join(''), kind: 'element', element }]);
    }
    return out;
  }
  // The dream with a member's method. ticket(rules) gives the method's number (Pick4D.ticket). A number seen whole counts as two pairs.
  const room = rules => (rules.own.match(/_/g) || []).length >= 2;
  function join(res, rules, ticket) {
    if (!room(rules)) return [];
    const { whole, pairs } = pieces(res), out = [], at = [...rules.own].flatMap((d, i) => d === '_' ? [i] : []).slice(0, 2);
    const all = [...whole.flatMap(w => [w.digits.slice(0, 2), w.digits.slice(2)].map(digits => ({ ...w, digits }))), ...pairs];
    for (const p of all) {
      if (out.length === MOST) break; if ([...p.digits].some(d => rules.avoid.includes(d))) continue;
      const own = [...rules.own]; at.forEach((i, k) => { own[i] = p.digits[k]; });
      const n = ticket({ ...rules, own: own.join('') }), show = f => [...(n || '')].map((d, i) => f(i) ? d : '–').join('');
      if (n && !out.some(x => x.n === n)) out.push({ n, parts: [{ ...p, digits: show(i => at.includes(i)), pair: p.digits }, { digits: show(i => !at.includes(i)), kind: 'method' }] });
    }
    return out;
  }
  return { numbers, join, room, cut };
});
