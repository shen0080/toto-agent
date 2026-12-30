// node tests/test_share.js   The messages and links that the share button makes.
const assert = require('assert'), fs = require('fs'), path = require('path'), S = require('../site/share.js');
const i = {title: 'TOTO numbers by Ann & "Bob" <b>, Ordinary', numbers: '3  8  14  18  27  33', draw: 'draw 4248 on Friday 1 January 2027', odds: 'About a 1 in 54 chance of matching 3 or more.', page: '#picks'};
assert.strictEqual(S.full(i), S.text(i) + '\nhttps://tiobehpio.com/#picks');
for (const [k, u] of Object.entries(S.urls(i))) if (k !== 'email') assert(new URL(u).protocol === 'https:', k);
const q = (k, p) => new URL(S.urls(i)[k]).searchParams.get(p);
assert.strictEqual(q('whatsapp', 'text'), S.full(i)); assert.strictEqual(q('line', 'text'), S.full(i)); assert.strictEqual(q('telegram', 'text'), S.text(i));
assert.strictEqual(q('teams', 'href'), 'https://tiobehpio.com/#picks');
// Teams takes at most 200 characters, and never loses a number
const long = {...i, title: 'x'.repeat(150), numbers: '1  2  3  4  5  6  7  8  9  10  11  12'};
for (const x of [i, long]) { assert(S.brief(x).length <= 200); assert(S.brief(x).includes(x.numbers)); }
// a method's name can't break out of the button
const b = S.button({...i, small: true}); assert(!/<b>|"Bob"/.test(b));
// every page with numbers loads the script, before the script that uses it
for (const [f, user] of [['index', 'app'], ['4d', '4d'], ['dream', 'dream-ui'], ['4d-dream', 'dream-ui'], ['methods', 'methods'], ['4d-methods', 'methods']]) {
  const h = fs.readFileSync(path.join(__dirname, `../site/${f}.html`), 'utf8'), at = h.indexOf('src="share.js"'); assert(at > 0 && at < h.indexOf(`src="${user}.js"`), f);
}
console.log('all passed');
