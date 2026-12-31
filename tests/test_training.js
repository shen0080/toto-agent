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
// The Hour by hour chart: the slider stays short and no stop is crowded, on the first day and after ten years.
const H = T.HOUR, D = T.DAY, t0 = Date.parse('2026-12-29T01:15:40+08:00'), iso = t => new Date(t + 8 * H).toISOString().slice(0, 19) + '+08:00';
const past = hours => { const all = Array.from({length: hours}, (_, i) => ({ended: iso(t0 + i * H), formulas: 10, real: [2, .7 + i % 2 / 10], fake: [3, .8]})), days = new Map(), old = iso(t0 + (hours - 24 * 400) * H).slice(0, 7);
  for (const x of all) { let k = x.ended.slice(0, 10); if (hours > 24 * 430 && k.slice(0, 7) < old) k = k.slice(0, 7); const a = days.get(k) || {day: k, runs: 0, formulas: 0, real: [0, .75], fake: [0, .8]}; a.runs++; a.formulas += 10; a.real[0] += 2; a.fake[0] += 3; days.set(k, a); }
  return {runs: all.slice(-72), days: [...days.values()], n: hours}; };
for (const h of [1, 5, 30, 60, 100, 24 * 40, 24 * 380, 24 * 900, 24 * 3650]) { const d = past(h), age = Math.max(H, (h - 1) * H), st = T.stops(age);
  assert(st.length <= 8 && st[st.length - 1] === Infinity && st.every((x, i) => !i || x > st[i - 1]));
  for (const room of [10, 13, 47]) for (const s of st) { const span = Math.min(s, age), {list} = T.points(d, span, room);
    for (let end = list[list.length - 1].t; end > list[0].t; end -= span / 2) assert(list.filter(p => p.t > end - span && p.t <= end).length <= room + 3, [h, room, span / H]);
    assert(list.every((p, i) => !i || p.t > list[i - 1].t && p.from >= list[i - 1].from)); if (span > T.KEPT) assert.equal(list.reduce((a, p) => a + p.runs, 0), h); } }
const few = {runs: past(60).runs}; assert.deepEqual(T.points(few, 40 * D, 50).list.map(p => p.runs), [23, 24, 13]);                    // a file from before days were kept
assert(T.points(few, 12 * H, 13).list.every(p => p.run) && !T.points(few, 58 * H, 13).list.some(p => p.run && p.runs > 1));
const same = Object.fromEntries(Array.from({length: 20}, (_, i) => [i, [400, 400 * (.7 + (i % 2) * .02)]])); assert(T.luck(same, .0278, 1e6) > .009 && T.luck(same, .0278, 14) > .0278 / 14 ** .5 && T.luck({}, .0278, 1e6) > .009);
console.log('training page: timing, wording and layout');
