// node tests/test_training.js - when the page says the next training is due, and how it words a formula.
const assert = require('assert'), T = require('../site/training.js'); global.L = en => en; const {SHELF, STEPS, shelfFor} = require('../site/training-names.js');
const at = s => +new Date(`2026-12-29T${s}+08:00`), due = s => new Date(T.next(at(s)) + 288e5).toISOString().slice(11, 16);
assert.equal(due('13:13:20'), '14:13'); assert.equal(due('13:47:00'), '14:43'); assert.equal(due('13:08:00'), '14:03'); assert.equal(due('23:13:20'), '00:13');
assert.equal(T.state(at('13:13:20'), at('14:12:59')).is, 'before'); assert.equal(T.state(at('13:13:20'), at('14:14:00')).is, 'running'); assert.equal(T.state(at('13:13:20'), at('14:33:30')).is, 'late');
const names = Object.assign({}, ...SHELF.map(s => s[1])), f = ['square', ['mul', 'size', ['spread', 'extra_ball_last']]], say = x => T.words(x, k => names[k][0], STEPS);
assert.equal(say(f), 'square of (Size of the number × (shared with neighbours (Last additional number)))'); assert.deepEqual(T.parts(['add', 'gap', ['neg', 'gap']]), ['gap']); assert.equal(say(['max', 'gap', 'prime']), 'the higher of (Waiting time, Prime numbers)');
const p = T.swarm(Array.from({length: 60}, (_, i) => 100 + (i * 37 % 50)), 5); for (const a of p) for (const b of p) assert(a === b || Math.hypot(a.x - b.x, a.y - b.y) >= 9.99);
// 3 or more matches out of 6 numbers from 49
const C = (n, k) => k ? C(n - 1, k - 1) * n / k : 1, odds = [3, 4, 5, 6].reduce((s, k) => s + C(6, k) * C(43, 6 - k) / C(49, 6), 0); assert(Math.abs(odds - .018638) < 1e-5, odds);
assert(Math.abs(T.spread(49, 749) - .0278) < 1e-4);
// the Malaysian games: the same ingredients in words that fit their balls, without the bonus ones where there is no bonus ball
const keys = g => shelfFor(g).flatMap(s => Object.keys(s[1])), all = shelfFor({my: true, balls: 55, bonus: false});
assert.equal(keys().length, 63); assert.deepEqual(keys({my: true, balls: 50, bonus: true}), keys()); assert.equal(keys({my: true, balls: 55, bonus: false}).length, 61); assert(!/\b(49|25)\b/.test(JSON.stringify(all)), 'a text about 49 balls');
const twins = v => Object.fromEntries(Array.from({length: 20}, (_, i) => [i, [3, 3 * (i + 1)]]).concat([['real', [60, 60 * v]]]));
assert.equal(T.place(twins(30)), 1); assert.equal(T.place(twins(.5)), 21); assert.equal(T.place(twins(18.5)), 3); assert.equal(T.place({...twins(30), 4: [2, 9]}), null); assert.equal(T.place({}), null); assert.equal(T.place(undefined), null);
assert.equal(T.code('2026-12-30T11:45:40+08:00'), '20261230114540');
const e = T.earned([['gap', 25, 1], [['neg', 'gap'], 50, .7], ['gap', 25, .8]], .735); assert.equal(e.length, 2); assert.equal(e[0].formula, 'gap'); assert.equal(e[0].draws, 50); assert(Math.abs(e[0].average - .9) < 1e-9 && Math.abs(e[0].gain - 8.25) < 1e-9 && e[1].gain < 0);
console.log('training page: timing, wording and layout');
