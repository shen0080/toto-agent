// node tests/test_luck_index.js - the 八字 luck index: hand-worked cases, limits, and a fair spread over made-up charts and draws.
const assert = require('assert'), fs = require('fs'), path = require('path'); globalThis.window = globalThis;
for (const f of ['bazi.js', 'luck-index.js']) (0, eval)(fs.readFileSync(path.join(__dirname, '../site', f), 'utf8'));
const S = '甲乙丙丁戊己庚辛壬癸', B = '子丑寅卯辰巳午未申酉戌亥', P = t => t.split(' ').map(x => { for (let i = 0; i < 60; i++) if (S[i % 10] === x[0] && B[i % 12] === x[1]) return i; throw Error(x); });
const kinds = (a, b) => window.LuckIndex.against(P(a), P(b)).signs.slice(1).map(x => x.kind + (x.i ?? '') + ':' + x.points).join(' ');
// 1 January 2027 is a 庚辰 day (1 January 2000 was 戊午, and 9,862 days is 22 past a full cycle), and the draw is in its 乙酉 hour
assert.deepStrictEqual(window.LuckIndex.on(P('甲子 丙寅 甲子 甲子'), '2027-01-01').theirs.slice(2), P('庚辰 乙酉'));
assert.strictEqual(kinds('甲子 丙寅 壬辰 庚子', '丙午 庚子 丁酉 己酉'), 'bond:8 pair2:12');            // 丁壬 combine, 辰酉 六合
assert.strictEqual(kinds('甲子 丁卯 辛丑 戊戌', '丙午 庚子 丁酉 己酉'), 'attack:-8 clash1:-12 trio2:6 harm3:-6');   // 丁 attacks 辛, 卯酉 六冲, 丑酉 三合, 酉戌 六害
assert.strictEqual(kinds('甲子 丙寅 丙寅', '丙午 庚子 丁酉 己酉'), 'noble:8');                       // 丙's 贵人 are 亥 and 酉; no birth hour
// weak wood day master (one of its own among eight), helped by water and wood: only the draw's 子 helps
const w = window.LuckIndex.against(P('戊戌 庚申 甲戌 庚午'), P('丙午 庚子 丁酉 己酉')).signs[0];
assert.deepStrictEqual([w.good, w.helpful, w.points], [['water', 'wood'], 1, Math.round((3 - 2 * 11) * 8 / 12)]);
let seed = 5; const rnd = n => Math.floor((seed = seed * 48271 % 2147483647) / 2147483647 * n), day = i => new Date(Date.UTC(2026, 0, 1) + i * 864e5).toISOString().slice(0, 10);
const all = [], by = {lucky: 0, even: 0, unlucky: 0}, N = 40000;
for (let k = 0; k < N; k++) {
  const c = window.Bazi.chart(`${1940 + rnd(66)}-${String(1 + rnd(12)).padStart(2, '0')}-${String(1 + rnd(28)).padStart(2, '0')}`, k % 5 ? `${String(rnd(24)).padStart(2, '0')}:30` : '').pillars, x = window.LuckIndex.on(c, day(rnd(3650)));
  assert(Number.isInteger(x.score) && x.score >= 0 && x.score <= 100); all.push(x.score); by[x.verdict]++;
}
all.sort((a, b) => a - b); const mean = all.reduce((a, b) => a + b) / N, q = p => all[Math.floor(p * N)];
console.log('luck index: mean', mean.toFixed(1), '5/25/50/75/95%:', [.05, .25, .5, .75, .95].map(q).join(' '), Object.entries(by).map(([k, v]) => `${k} ${(v / N * 100).toFixed(0)}%`).join(', '), 'at limits', (all.filter(x => x === 0 || x === 100).length / N * 100).toFixed(2) + '%');
assert(Math.abs(mean - 50) < 3 && by.lucky / N > .2 && by.unlucky / N > .2 && by.even / N > .2);
