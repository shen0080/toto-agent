// node tests/test_4d_dream.js   The 4D dream numbers, and the 4D menu that shared pages use.
const assert = require('assert'), fs = require('fs'), path = require('path'), D = require('../site/dream.js'), F = require('../site/dream4d.js');
const read = (t, o) => F.numbers(D.read(t, { zeros: true, ...o })), of = (t, o) => read(t, o).map(x => x.n), eq = assert.deepStrictEqual;
eq(of('I saw 1592'), ['1592']); eq(of('4D number 0000'), ['0000']); eq(of('number 91234567'), ['9123', '4567']); eq(of('12345'), ['1234', '0550']);
eq(of('38 and a snake'), ['3832', '1230']); eq(of('a snake'), ['3212', '3027']); eq(of('I saw 592'), ['0592']); eq(of('38'), ['3838']);
eq(of('1592 and a snake'), ['1592', '3212', '3027']); eq(of('nothing much'), []); eq(of(''), []); eq(of('I want to die'), []);
eq(of('38 and a snake', { drop: ['#38'] }), of('a snake'));
eq(D.read('I saw 0').ticket, []);                                       // the TOTO page still has no number 0
for (const s of D.SYMBOLS) for (const t of ['', '7', '38', '592', '1592', '123456789012']) {
  const list = read(t, { add: [s.id] });
  assert(list.length >= 1 && list.length <= 3 && new Set(list.map(x => x.n)).size === list.length, s.id);
  for (const x of list) assert(/^\d{4}$/.test(x.n) && x.parts.map(p => p.digits).join('') === x.n, s.id + x.n);
}
// With a 八字: pairs ending in the favoured element's digits first, and it completes a last pair.
const favour = (t, e) => F.numbers(D.read(t, { zeros: true, favour: e }), e);
eq(favour('38 and a snake', 'fire').map(x => x.n), ['3212', '3830']); eq(favour('38', 'water').map(x => x.n), ['3816']); eq(favour('I saw 1592', 'fire').map(x => x.n), ['1592']);
for (const s of D.SYMBOLS) for (const e of Object.keys(D.HETU)) assert(!/n.*y/.test(F.numbers(D.read('38', { zeros: true, add: [s.id] }), e).flatMap(x => x.parts).filter(p => p.kind !== 'element').map(p => p.fits ? 'y' : 'n').join('')), s.id + e);
// With a method: a pair of the dream in its first two free places, everything else from the method.
const res = D.read('38 and a snake', { zeros: true }), rules = { own: '8___', avoid: '4', weights: {}, bet: 'big' }, asked = [], join = r => F.join(res, r, x => { asked.push(x.own); return x.own.replace(/_/g, '5'); });
eq(join(rules).map(x => x.n), ['8385', '8325', '8125']); eq(asked, ['838_', '832_', '812_']); eq(join(rules)[0].parts.map(p => p.digits), ['–38–', '8––5']);
eq(join({ ...rules, avoid: '3' }).map(x => x.n), ['8125']); eq(join({ ...rules, own: '88_8' }), []); eq(F.join(res, rules, () => null), []);
eq(F.join(D.read('I saw 1592', { zeros: true }), { ...rules, own: '____' }, x => x.own.replace(/_/g, '0')).map(x => x.n), ['1500', '9200']);
// The same 4D menu everywhere, and side.js on every page.
const site = path.join(__dirname, '../site'), file = f => fs.readFileSync(path.join(site, f), 'utf8');
const side = new Function('window', 'document', 'location', file('side.js').replace(/\(\(\) => \{[\s\S]*$/, 'return SITE_4D;'))();
const bare = s => s.replace(/ aria-current="page"/g, '').replace(/class="top here"/g, 'class="top"').trim();
for (const f of ['4d.html', '4d-dream.html', '4d-methods.html', '4d-gut.html', '4d-training.html', '4d-training-run.html']) {
  const h = bare(file(f));
  eq(h.match(/<div id="links">([\s\S]*?)<\/div><div class="account"/)[1].trim(), side.links.trim(), f);
  assert(h.includes(`<a class="brand" href="${side.home}" aria-label="${side.label}">`) && h.includes(`<b>${side.name}</b>`) && h.includes(`<a class="switch" href="${side.other[0]}">${side.other[1]}</a>`), f);
}
for (const f of fs.readdirSync(site).filter(f => f.endsWith('.html'))) assert(file(f).includes('</nav>\n<script src="side.js"></script>'), f);
console.log('all passed');
