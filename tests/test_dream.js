// node tests/test_dream.js
const assert = require('assert'), D = require('../site/dream.js');
const ids = (t, o) => D.read(t, o).symbols.map(s => s.id), seen = t => D.read(t).numbers.map(n => n.seen);
const eq = (a, b, m) => assert.deepStrictEqual(a, b, m);
eq(ids('A snake chased me into the sea'), ['snake', 'chased', 'sea']);
eq(ids('Three snakes and two buffaloes near a church'), ['snake', 'ox', 'temple']);
eq(seen('Three snakes and twenty-three birds'), ['3', '23']);
eq(ids('我梦见一条大蛇追我，后来下雨了'), ['snake', 'chased', 'rain']);
eq(ids('梦见火车和水果'), ['vehicle', 'fruit']); eq(ids('黄金'), ['gold']); eq(ids('我马上醒了'), []);
eq(ids('夢見老虎和龜'), ['tiger', 'turtle']);
eq(seen('三条蛇, 十二个人, 一条狗'), ['3', '12']);
eq(ids('My late grandmother gave me an ang bao'), ['departed', 'money']);
eq(ids('I fell asleep and there was no snake'), []);
eq(ids('I was well and felt sick'), ['illness']); eq(ids('an elephant'), ['elephant']);
eq(ids('people at a wedding, wolves'), ['wedding']);
eq(ids('My teeth were falling out'), ['teeth', 'falling']);
eq(seen('I dreamt of 4D number 1592, 2 nights ago'), ['1592']);
eq(D.read('1592 and 4412').ticket, [2, 9, 12, 15, 44].concat(D.read('1592 and 4412').ticket.filter(n => ![2, 9, 12, 15, 44].includes(n))).sort((a, b) => a - b));
eq(D.read('I saw 0').ticket, []); eq(D.read('nothing much').ticket, []); eq(D.read('').ticket, []);
eq(ids('snake', { drop: ['snake'], add: ['tiger'] }), ['tiger']);
assert(D.read('I wanted to kill myself').care && !D.read('someone killed a pig').care);
eq(new Set(D.SYMBOLS.map(s => s.id)).size, D.SYMBOLS.length);
for (const s of D.SYMBOLS) {                                   // every symbol alone gives a full, repeatable ticket
  assert(D.HETU[s.element] && s.numbers.length && s.numbers.every(x => x.n >= 1 && x.n <= 49 && x.sources.every(k => D.SOURCES[k])), s.id);
  assert(!s.numbers.some(x => x.sources.includes('O')) || s.note, s.id);
  const t = D.read('', { add: [s.id] }).ticket;
  assert(t.length === 6 && new Set(t).size === 6 && t.every(n => n >= 1 && n <= 49), s.id);
  for (const w of [...s.words, ...s.zhWords]) assert(ids(w).includes(s.id), `${s.id}: ${w} -> ${ids(w)}`);
}
for (let n = 1; n <= 9999; n++) { const t = D.read(String(n)).ticket; assert(t.length === 6, String(n)); }
console.log('all passed;', D.SYMBOLS.length, 'symbols,', D.SYMBOLS.reduce((a, s) => a + s.words.length + s.zhWords.length, 0), 'words');

// With a member's 八字: numbers seen stay first, then the dream's own numbers of the favoured element, and gaps use that element.
for (const favour of Object.keys(D.HETU)) {
  const fits = n => D.HETU[favour].includes(n % 10);
  for (const s of D.SYMBOLS) for (const t of ['', '1592']) {
    const r = D.read(t, { add: [s.id, 'tiger', 'fish'], favour }), plain = D.read(t, { add: [s.id, 'tiger', 'fish'] });
    assert(r.ticket.length === 6 && new Set(r.ticket).size === 6 && r.reasons.every(x => x.fits === fits(x.n)), s.id);
    eq(r.reasons.filter(x => x.kind === 'seen').map(x => x.n), plain.reasons.filter(x => x.kind === 'seen').map(x => x.n));
    const own = new Set(['tiger', 'fish', s.id].flatMap(i => D.SYMBOLS.find(x => x.id === i).numbers.map(x => x.n)).filter(fits));
    assert(r.ticket.length - r.reasons.filter(x => x.kind === 'seen').length < own.size || [...own].every(n => r.ticket.includes(n)), s.id);
    assert(r.ticket.filter(fits).length >= plain.ticket.filter(fits).length, s.id);
  }
}
assert(D.read('tiger').reasons.every(r => r.fits === undefined)); eq(D.read('tiger', { favour: 'nonsense' }), D.read('tiger'));
console.log('dream with 八字: all passed');

// The bigger bets go on from the same six: 12 different numbers, in rank order, for every symbol, number and element.
for (const favour of ['', ...Object.keys(D.HETU)]) for (const [t, o] of [...D.SYMBOLS.map(s => ['', { add: [s.id] }]), ...Array.from({ length: 600 }, (_, i) => [String(1 + i * 16), {}]), ['snake 8 18 28 38 48 3 13', {}]]) {
  const r = D.read(t, { ...o, favour }), l = r.all.map(x => x.n);
  assert(l.length === 12 && new Set(l).size === 12 && l.every(n => n >= 1 && n <= 49), t); eq(l.slice(0, 6).sort((a, b) => a - b), r.ticket);
}
