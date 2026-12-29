// node tests/test_training.js - when the page says the next training is due, and how it words a formula.
const assert = require('assert'), T = require('../site/training.js'); global.L = en => en; const {SHELF, STEPS} = require('../site/training-names.js');
const at = s => +new Date(`2026-12-29T${s}+08:00`), due = s => new Date(T.next(at(s)) + 288e5).toISOString().slice(11, 16);
assert.equal(due('13:13:20'), '14:13'); assert.equal(due('13:47:00'), '14:43'); assert.equal(due('13:08:00'), '14:03'); assert.equal(due('23:13:20'), '00:13');
assert.equal(T.state(at('13:13:20'), at('14:12:59')).is, 'before'); assert.equal(T.state(at('13:13:20'), at('14:14:00')).is, 'running'); assert.equal(T.state(at('13:13:20'), at('14:33:30')).is, 'late');
const names = Object.assign({}, ...SHELF.map(s => s[1])), f = ['square', ['mul', 'size', ['spread', 'extra_ball_last']]], say = x => T.words(x, k => names[k][0], STEPS);
assert.equal(say(f), 'square of (Size of the number × (shared with neighbours (Last additional number)))'); assert.deepEqual(T.parts(['add', 'gap', ['neg', 'gap']]), ['gap']); assert.equal(say(['max', 'gap', 'prime']), 'the higher of (Waiting time, Prime numbers)');
const p = T.swarm(Array.from({length: 60}, (_, i) => 100 + (i * 37 % 50)), 5); for (const a of p) for (const b of p) assert(a === b || Math.hypot(a.x - b.x, a.y - b.y) >= 9.99);
// 3 or more matches out of 6 numbers from 49
const C = (n, k) => k ? C(n - 1, k - 1) * n / k : 1, odds = [3, 4, 5, 6].reduce((s, k) => s + C(6, k) * C(43, 6 - k) / C(49, 6), 0); assert(Math.abs(odds - T.WIN) < 1e-5, odds);
console.log('training page: timing, wording and layout');
