// node tests/test_gut.js - the luck side of the gut feeling test, checked against simulated fair draws.
const assert = require('assert'), G = require('../site/gut-luck.js');
let seed = 7; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647, six = () => { const t = new Set(); while (t.size < 6) t.add(1 + Math.floor(rnd() * 49)); return [...t]; };
assert(Math.abs(G.ONE.reduce((a, x) => a + x) - 1) < 1e-12 && Math.abs(G.ONE.reduce((a, x, k) => a + x * k, 0) - G.MEAN) < 1e-12);
assert(G.person(5, 0) === 1 && Math.abs(G.person(1, 3) - .018638) < 1e-5 && G.person(1, 7) === 0);
// one person: the exact chance against 20,000 made-up people with 20 draws each
const N = 20000, got = Array.from({length: N}, () => { let s = 0; for (let d = 0; d < 20; d++) s += six().filter(n => n <= 6).length; return s; });
for (const m of [15, 20, 23]) { const p = G.person(20, m), q = got.filter(x => x >= m).length / N; assert(Math.abs(p - q) < 4 * Math.sqrt(p * (1 - p) / N) + 1e-4, `${m}: ${p} ${q}`); }
// 4D: digits in the right place, against 20,000 made-up people with 20 draws each
const F = G.FOUR; assert(Math.abs(F.ONE.reduce((a, x) => a + x) - 1) < 1e-12 && Math.abs(F.ONE.reduce((a, x, k) => a + x * k, 0) - F.MEAN) < 1e-12 && Math.abs(F.person(1, 4) - 1e-4) < 1e-12);
const got4 = Array.from({length: N}, () => { let s = 0; for (let d = 0; d < 80; d++) s += rnd() < .1; return s; });
for (const m of [8, 12, 15]) { const p = F.person(20, m), q = got4.filter(x => x >= m).length / N; assert(Math.abs(p - q) < 4 * Math.sqrt(p * (1 - p) / N) + 1e-4, `4D ${m}: ${p} ${q}`); }
// everyone in 4D, with the same favourite digits: the spread is worked out as in settle_gut_4d
let alarms4 = 0;
for (let i = 0; i < 3000; i++) {
  let m = 0, v = 0;
  for (let d = 0; d < 30; d++) for (let place = 0; place < 4; place++) { const c = Array(10).fill(0); for (let k = 0; k < 30; k++) c[Math.floor(rnd() ** 2 * 10)]++; m += c[Math.floor(rnd() * 10)]; v += c.reduce((s, x) => s + (x - 3) ** 2, 0) / 10; }
  alarms4 += F.group(900, m, v) < .05;
}
assert(alarms4 / 3000 > .035 && alarms4 / 3000 < .068, `4D false alarms ${alarms4 / 3000}`);
// everyone: 30 people who like the same lucky numbers, 30 draws. A false alarm at 5% must happen about 5% of the time.
const like = () => { const t = new Set(); while (t.size < 6) t.add(1 + Math.floor(rnd() ** 2 * 49)); return [...t]; };
let alarms = 0; const T = 3000;
for (let i = 0; i < T; i++) {
  let m = 0, v = 0;
  for (let d = 0; d < 30; d++) { const c = Array(50).fill(0); for (let k = 0; k < 30; k++) for (const n of like()) c[n]++; for (const n of six()) m += c[n]; const a = 180 / 49; v += 6 * (43 / 49) * c.slice(1).reduce((s, x) => s + (x - a) ** 2, 0) / 48; }
  alarms += G.group(900, m, v) < .05;
}
assert(alarms / T > .035 && alarms / T < .068, `false alarms ${alarms / T}`);
console.log('gut feeling: all passed, false alarms', (alarms / T).toFixed(3), 'for 0.05');
