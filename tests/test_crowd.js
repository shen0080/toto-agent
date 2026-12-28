// node tests/test_crowd.js - checks the crowd score against a slow, direct count.
const fs = require('fs'), assert = require('assert'), dir = __dirname + '/../site/';
global.window = global; global.L = en => en;
for (const f of ['bets.js', 'crowd.js']) (0, eval)(fs.readFileSync(dir + f, 'utf8'));
const s = (l, t = '6') => Crowd.score(l, t), low = [41, 46, 47, 39, 44, 40], high = [8, 9, 11, 12, 7, 5];
assert(s(low) < 80 && s(high) > 125, 'popular numbers must score higher');
let sum = 0, seed = 1; const N = 40000, rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647;
for (let i = 0; i < N; i++) { const t = new Set(); while (t.size < 6) t.add(1 + Math.floor(rnd() * 49)); sum += s([...t]); }
assert(Math.abs(sum / N - 100) < 1, `random picks average ${sum / N}, not 100`);
const l = [3, 8, 17, 25, 33, 41, 48], direct = l.map((_, i) => s(l.filter((_, j) => j !== i))).reduce((a, b) => a + b) / 7;
assert(Math.abs(s(l, '7') - direct) <= 1, 'System 7 must be the average of its 7 combinations');
const five = l.slice(0, 5); let r = 0; for (let n = 1; n <= 49; n++) if (!five.includes(n)) r += s([...five, n]) / 44;
assert(Math.abs(s(five, 'roll') - r) <= 1, 'System Roll must be the average of its 44 combinations');
console.log('crowd score ok:', s(low), s(high), (sum / N).toFixed(1));
