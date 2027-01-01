// The closed space for members' formulas: what it works out, and everything it must refuse. node tests/test_formula.js
const assert = require('assert'), F = require('../site/formula.js');
const rows = Array.from({length: 1500}, (_, i) => [1000 + i, `2020-0${1 + i % 9}-1${i % 9}`, [1, 2, 3, 4, 5, 6].map(x => (x * 7 + i * 3) % 49 + 1), 9]);
const draws = Object.freeze(F.past(rows)), next = F.coming(2500, '2027-01-04'), at = {draws, next, balls: 49};
const value = x => F.rank(`const v = ${x}; function score(n) { return n === 1 ? v : -1e9; }`, at).find(r => r[0] === 1)[1];
// The same small programs, worked out here and by JavaScript itself.
for (const x of ['2 ** 3 ** 2', '-7 % 3', '1 + 2 * 3 - 4 / 8', '(5 & 3) | 8 ^ 2', '7 >>> 1', '[3, 1, 2].sort((a, b) => a - b)[0]', '[1, 2, 3].reduce((a, b) => a + b)', 'Math.max(...[4, 9, 2])', 'Math.hypot(3, 4)', 'String(1947).split("").map(Number).reduce((a, b) => a + b, 0)',
  '[...new Set([1, 1, 2])].length', 'Array.from({length: 5}, (_, i) => i * i)[4]', 'Number.isInteger(4) ? 3 : 4', '[[1, 2], [3]].flat().length', '(() => { let t = 0; for (let i = 0; i < 9; i++) { if (i === 2) continue; if (i > 5) break; t += i; } return t; })()', '(() => { const o = {a: 1, ["b"]: 2}; o.c = 5; return Object.values(o).reduce((a, b) => a + b, 0); })()',
  '(() => { const m = new Map([[1, 2]]); m.set(3, 4); return m.get(3) + m.size; })()', '(() => { let i = 0; do i++; while (i < 5); return i; })()', '(([a, {b}]) => a * b)([3, {b: 4}])', '(() => { const f = []; for (let i = 0; i < 3; i++) f.push(() => i); return f[0]() + f[2](); })()', '(() => { let x = 5; return x++ + ++x; })()', '[5, 6].indexOf(6)', 'null ?? 4', 'parseInt("12px", 10)', '(() => { function f(n) { return n < 2 ? n : f(n - 1) + f(n - 2); } return f(10); })()', '[1,2,3,4].filter(x => x % 2 === 0).map((x, i) => x * i).at(-1)'])
  assert.strictEqual(value(x), eval(`(${x})`), x);
// Draws, the coming draw and ties.
assert.strictEqual(value('draws.length'), 1500); assert.strictEqual(value('last.draw'), 2499); assert.strictEqual(value('next.weekday * 100 + next.day'), 104); assert.strictEqual(value('last.numbers.length'), 6);
assert.strictEqual(value('draws.slice(-3).reverse()[2].draw'), 2497); assert.deepStrictEqual(F.pick('const score = n => n', at).slice(0, 3), [49, 48, 47]);
const even = F.pick('function score(n) { return 0 }', at); assert.deepStrictEqual(even, F.pick('function score(n) { return 0 }', at)); assert.strictEqual(new Set(even).size, 49); assert.notDeepStrictEqual(even, F.pick('function score(n) { return 0 }', {...at, next: F.coming(2501, '2027-01-07')}));
assert.deepStrictEqual(F.pick('const score = n => Math.random()', at), F.pick('const score = n => Math.random()', at));          // chance, but the same each time for one draw
assert.strictEqual(F.pick('const score = n => n', {...at, balls: 58})[0], 58);
assert.strictEqual(value('count(last.numbers[0], 1)'), 1); assert.strictEqual(value('gap(last.numbers[0])'), 0); assert.strictEqual(value('count(5)'), rows.filter(r => r[2].includes(5)).length); assert.strictEqual(value('count(5, 50)'), rows.slice(-50).filter(r => r[2].includes(5)).length);
assert(Math.abs(F.rank('function score(n) { return n === 1 ? moon({days: 9144}) : -9; }', at)[0][1] - .5) < .05);          // the full Moon of 13 January 2025
const withMethods = {...at, methods: {moon_phase: [1, 2, 3, 4, 5, 6], my_bazi: []}}; assert.deepStrictEqual(F.pick('const m = method("moon_phase"); function score(n) { return m.includes(n) ? 9 - n : 0 }', withMethods).slice(0, 6), [1, 2, 3, 4, 5, 6]);
for (const k of ['nope', 'constructor', '__proto__', 'toString']) assert.throws(() => F.pick(`const m = method("${k}"); function score(n) { return n }`, withMethods), /isn't one/); assert.throws(() => F.pick('method("moon_phase").push(1); function score(n) { return n }', withMethods), F.Stop);
// Nothing outside can be reached, by any spelling.
const bad = c => assert.throws(() => F.rank(c.includes('score') ? c : `function score(n) { return ${c}; }`, at), F.Stop, c);
for (const c of ['window', 'globalThis', 'self', 'document', 'fetch("https://x.y")', 'eval("1")', 'Function("return 1")()', 'require("fs")', 'process.env', 'localStorage', 'Date.now()', 'new Date()', 'this', 'import("x")', 'setTimeout(score, 1)', 'postMessage(1)', 'Symbol', 'Reflect', 'Proxy', 'arguments',
  'score.constructor("return 1")()', '[].constructor', '[]["constr" + "uctor"]("x")', '"".constructor', '(5).constructor', 'Math.constructor("x")()', 'Math.max.constructor', 'Math.max.call(1)', '(n => n).bind(1)', '[].map.call(1)', 'new Set().constructor', 'draws.__proto__.x', 'Object.getPrototypeOf(1)', 'Object.assign({}, 1)', 'Object.prototype.x', '`a`', '/a/.x', 'Array.prototype.x', 'Number.constructor("x")()', 'n.toString.x', 'String.raw("x")'])
  bad(c);
bad('const o = {}; o.__proto__.x = 1; function score(n) { return 1; }'); bad('Math.max = 1; function score(n) { return 1; }'); bad('Object.keys = 1; function score(n) { return 1; }');
F.rank('const o = {}; o["__proto__"] = {bad: 1}; o.constructor = 2; function score(n) { return o.constructor; }', at); assert.strictEqual({}.bad, undefined);
// The past can't be changed, so one draw can't leave a note for the next.
for (const c of ['draws.push(1)', 'last.numbers.pop()', 'last.note = 1', 'last.numbers[0] = 1', 'draws[0] = 1', 'draws.splice(0, 1)', 'next.day = 1', 'draws = []', 'last.numbers.push(1)']) bad(`${c}; function score(n) { return 1; }`);
// It can't run for ever or fill the memory, and it says so quickly.
const began = Date.now();
for (const c of ['while (true) {}', 'for (;;) {}', 'let s = "ab"; while (1) s = s + s', 'const a = []; while (1) a.push(a)', 'function f() { return f(); } f()', 'const a = Array(9e9)', 'const a = Array(20000).fill(0), b = a.map(() => a), c = b.map(() => b); c.flat().flat()', 'const a = Array(9000).fill(7), b = Array(9000).fill(a); b.sort()', 'const a = Array(9000).fill(7), b = Array(9000).fill(a); "x".includes(b)', 'const a = Array(9000).fill(7), b = Array(9000).fill(a); b.join()', 'const a = Array(9000).fill(7), b = Array(9000).fill(a); [].concat(...b)', 'const a = Array(9000).fill(7), b = Array(9000).fill(a); b.flatMap(x => x)', 'const a = Array(9000).fill(7), b = Array(9000).fill(a); [1].slice(b)', 'const m = new Map(); for (let i = 0; ; i++) m.set(i, i)', '[3, 2, 1].sort(() => { while (1) {} })'])
  bad(`${c}; function score(n) { return 1; }`);
bad('('.repeat(3000) + 'score'); bad('[['.repeat(2000) + 'score'); bad('function score(n) { return 1 } //' + 'x'.repeat(7000)); assert(Date.now() - began < 4000, 'slow: ' + (Date.now() - began));
// Answers that aren't numbers, and mistakes, are named with their line.
for (const c of ['"a"', 'NaN', '[1]', 'draws[9999].numbers', 'n.foo()', 'undefinedName']) bad(c);
assert.throws(() => F.check('const a = 1;\nfunction score(n) { return a +; }'), /Line 2/); assert.throws(() => F.check('const a = 1;'), /score/);
console.log('formula: all good');
