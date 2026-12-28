/* Turns a dream that dream.js has read into up to three 4D numbers. Fixed rules: the same dream always gives the same numbers.

   1 A number seen in the dream comes first. Four digits are used as they are, and longer numbers are cut into fours.
     What is left over, or a shorter number, gets a 0 in front if its length is odd, and is used as pairs.
   2 Each symbol gives its first number as a pair (9 is 09), in the order dreamt, then its second, and so on.
   3 The pairs are joined two by two. A last pair on its own is completed with the Hetu numbers of its element.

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
  function numbers({ symbols, numbers: seen }) {
    const out = [], pairs = [];
    const add = parts => { const n = parts.map(p => p.digits).join(''); if (out.length < MOST && !out.some(x => x.n === n)) out.push({ n, parts }); };
    for (const x of seen) for (const digits of cut(x.seen)) { const part = { digits, kind: 'seen', seen: x.seen }; if (digits.length === 4) add([part]); else pairs.push(part); }
    for (let k = 0; k < 9; k++) for (const s of symbols) if (s.numbers[k]) {
      const digits = String(s.numbers[k].n).padStart(2, '0');
      if (!pairs.some(p => p.digits === digits)) pairs.push({ digits, kind: 'symbol', symbol: s.id, element: s.element, sources: s.numbers[k].sources });
    }
    for (let i = 0; i < pairs.length && out.length < MOST; i += 2) {
      const a = pairs[i], element = a.element || Object.keys(HETU).find(e => HETU[e].includes(+a.digits[1]));
      add([a, pairs[i + 1] || { digits: HETU[element].join(''), kind: 'element', element }]);
    }
    return out;
  }
  return { numbers, cut };
});
