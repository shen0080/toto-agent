// node tests/test_blind_luck.js - the 盲派 luck index: hand-worked cases, limits, and a fair spread over made-up charts and draws.
const assert = require('assert'), fs = require('fs'), path = require('path'); globalThis.window = globalThis;
for (const f of ['bazi.js', 'blind-luck.js']) (0, eval)(fs.readFileSync(path.join(__dirname, '../site', f), 'utf8'));
const S = '甲乙丙丁戊己庚辛壬癸', B = '子丑寅卯辰巳午未申酉戌亥', P = t => t.split(' ').map(x => { for (let i = 0; i < 60; i++) if (S[i % 10] === x[0] && B[i % 12] === x[1]) return i; throw Error(x); });
const read = (a, d) => BlindLuck.against(P(a), P('丙午 庚子 ' + d + ' 己酉')).signs.map(x => x.kind + (x.i ?? '') + ':' + x.points).join(' '), im = (a, b) => B[BlindLuck.implied(...P(a + ' ' + b))];
assert.deepStrictEqual([im('甲寅', '甲戌'), im('甲戌', '甲寅'), im('丙戌', '丙申'), im('甲子', '丙寅'), im('丙寅', '甲子'), im('甲子', '甲寅'), im('壬戌', '甲子'), im('甲子', '戊寅'), im('甲申', '戊辰'), im('甲申', '甲子')], ['午', '午', '酉', '丑', '丑', '丑', '亥', undefined, undefined, undefined]);
assert.strictEqual(read('丙午 丙午 甲午 丙寅', '己卯'), 'wealth:10 rival:-12 take:8');                         // 甲 combines with 己, its 财; 卯 is 甲's rival
assert.strictEqual(read('丙午 丙午 庚午 丙子', '己未'), 'join0:2 join1:2 join2:8 pierce3:-16');                // 午未 合 three times, 子未 穿
assert.strictEqual(read('丙午 丙午 丙午 己丑', '辛未'), 'wealth:10 source:3 take:8 join0:2 join1:2 join2:8 open3:14');   // 丙 combines with 辛; 未 opens 丑, where 丙's metal is stored
assert.strictEqual(read('丙午 丙午 甲寅 丙寅', '庚申'), 'hurt2:-14 hurt3:-14');                               // 寅 is 甲's 禄
assert.strictEqual(read('甲子 丙寅 甲午 丙午', '乙丑'), 'rival:-12 wealth:10 join0:2 pierce2:-16 pierce3:-16');   // 乙 competes with 甲 for 丑, its 财
assert.strictEqual(read('丙午 丙午 庚午 丙子', '甲寅'), 'wealth:10 wealth:10 half0:2 half1:2 half2:6');          // two 财 from the day itself
assert.strictEqual(read('丙午 丙午 丙午 丙申', '丙戌'), 'rival:-12 source:3 half0:2 half1:2 half2:6 hidden3:8');           // 丙申 and 丙戌 imply 酉, 丙's 财
let seed = 5; const rnd = n => Math.floor((seed = seed * 48271 % 2147483647) / 2147483647 * n), day = i => new Date(Date.UTC(2026, 0, 1) + i * 864e5).toISOString().slice(0, 10);
const all = [], by = {lucky: 0, even: 0, unlucky: 0}, N = 40000; let differ = 0, opposite = 0;
for (let k = 0; k < N; k++) {
  const c = Bazi.chart(`${1940 + rnd(66)}-${String(1 + rnd(12)).padStart(2, '0')}-${String(1 + rnd(28)).padStart(2, '0')}`, k % 5 ? `${String(rnd(24)).padStart(2, '0')}:30` : '').pillars, d = day(rnd(3650)), x = BlindLuck.on(c, d), old = LuckIndex.on(c, d);
  assert(Number.isInteger(x.score) && x.score >= 0 && x.score <= 100); all.push(x.score); by[x.verdict]++; differ += x.verdict !== old.verdict; opposite += x.verdict !== 'even' && old.verdict !== 'even' && x.verdict !== old.verdict;
}
all.sort((a, b) => a - b); const mean = all.reduce((a, b) => a + b) / N, q = p => all[Math.floor(p * N)];
console.log('盲派 luck index: mean', mean.toFixed(1), '5/25/50/75/95%:', [.05, .25, .5, .75, .95].map(q).join(' '), Object.entries(by).map(([k, v]) => `${k} ${(v / N * 100).toFixed(0)}%`).join(', '), `| verdict differs from the traditional one ${(differ / N * 100).toFixed(0)}%, opposite ${(opposite / N * 100).toFixed(0)}%`);
assert(Math.abs(mean - 50) < 3 && by.lucky / N > .2 && by.unlucky / N > .2 && by.even / N > .2);
