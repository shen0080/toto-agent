/* Turns a dream that dream.js has read into one 4D number. Fixed rules: the same dream always gives the same number.

   1 A number seen in the dream comes first. Four digits are used as they are, and a longer number gives its first four.
     A shorter number gets a 0 in front if its length is odd, and is used as pairs.
   2 Each symbol gives its first number as a pair (9 is 09), in the order dreamt, then its second, and so on.
   3 The first two pairs are joined. A pair on its own is completed with the Hetu numbers of its element.

   With a member's 八字, the pairs of steps 1 and 2 that end in a digit of the element it favours for the draw come first, and that element completes a pair on its own.
   With one of their methods, the first pair takes the method's first two free places, and the method picks the other digits (join).

   Dream4D.numbers(Dream.read(text, {zeros: true})) -> [{n: '3832', parts: [{digits, kind: 'seen' | 'symbol' | 'element', ...}]}], or [] if there is nothing to go on */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./dream.js')); else root.Dream4D = make(root.Dream);
})(typeof self !== 'undefined' ? self : this, function (Dream) {
  const HETU = Dream.HETU;
  function cut(seen) {
    return seen.length >= 4 ? [seen.slice(0, 4)] : (seen.length % 2 ? '0' + seen : seen).match(/\d\d/g) || [];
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
    const { whole, pairs: [a, b] } = pieces(res, favour), made = parts => [{ n: parts.map(p => p.digits).join(''), parts }];
    if (whole.length) return made([whole[0]]);
    if (!a) return [];
    const element = favour || a.element || Object.keys(HETU).find(e => HETU[e].includes(+a.digits[1]));
    return made([a, b || { digits: HETU[element].join(''), kind: 'element', element }]);
  }
  // The dream with a member's method. ticket(rules) gives the method's number (Pick4D.ticket). A number seen whole counts as two pairs.
  const room = rules => (rules.own.match(/_/g) || []).length >= 2;
  function join(res, rules, ticket) {
    if (!room(rules)) return [];
    const { whole, pairs } = pieces(res), at = [...rules.own].flatMap((d, i) => d === '_' ? [i] : []).slice(0, 2);
    const all = [...whole.flatMap(w => [w.digits.slice(0, 2), w.digits.slice(2)].map(digits => ({ ...w, digits }))), ...pairs];
    for (const p of all) {
      if ([...p.digits].some(d => rules.avoid.includes(d))) continue;
      const own = [...rules.own]; at.forEach((i, k) => { own[i] = p.digits[k]; });
      const n = ticket({ ...rules, own: own.join('') }), show = f => [...(n || '')].map((d, i) => f(i) ? d : '–').join('');
      if (n) return [{ n, parts: [{ ...p, digits: show(i => at.includes(i)), pair: p.digits }, { digits: show(i => !at.includes(i)), kind: 'method' }] }];
    }
    return [];
  }
  return { numbers, join, room, cut };
});
