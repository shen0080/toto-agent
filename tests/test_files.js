// The files the bet tracker makes: the CSV's quoting, and the Excel and PDF files read back by Python's own zip and XML readers.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), {execFileSync} = require('child_process'), Files = require('../site/files.js');
const rows = [['Date', 'Method', 'Number', 'Bet', 'ROI', 'Note'], [{date: '2026-12-30'}, '=1+1 "月", <b>&', '0361', {money: 12.5}, {percent: -.4}, null], [{date: '2024-02-29'}, 'a\u0001b', '9999', {money: 0}, {percent: 0}, 3]]; rows[2].gone = true;
const csv = Buffer.from(Files.csv(rows)).toString();
assert.strictEqual(csv, '\ufeffDate,Method,Number,Bet,ROI,Note\r\n2026-12-30,"\'=1+1 ""月"", <b>&",0361,12.5,-40%,\r\n2024-02-29,a\u0001b,9999,0,0%,3\r\n');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'files-')), x = path.join(dir, 'a.xlsx'); fs.writeFileSync(x, Files.xlsx([{name: 'Bets', rows}, {name: '总结', rows: [['A'], ['B']]}]));
const read = JSON.parse(execFileSync('python3', ['-c', `
import json, sys, zipfile, xml.etree.ElementTree as E
z = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None
for n in z.namelist(): E.fromstring(z.read(n))
N = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
print(json.dumps([[s.get('name') for s in E.fromstring(z.read('xl/workbook.xml')).iter(N+'sheet')], [[c.get('r'), ''.join(c.itertext())] for c in E.fromstring(z.read('xl/worksheets/sheet1.xml')).iter(N+'c')]]))`, x], {encoding: 'utf8'}));
assert.deepStrictEqual(read[0], ['Bets', '总结']); const cells = Object.fromEntries(read[1]);
assert.deepStrictEqual([cells.A2, cells.B2, cells.C2, cells.D2, cells.E2, cells.F2, cells.A3, cells.B3], ['46386', '=1+1 "月", <b>&', '0361', '12.5', '-0.4', undefined, '45351', 'ab']);
const pdf = Buffer.from(Files.pdf([{jpeg: new Uint8Array(5), w: 1, h: 1}, {jpeg: new Uint8Array(7), w: 1, h: 1}])).toString('latin1'), start = +pdf.match(/startxref\n(\d+)/)[1];
assert(pdf.slice(start).startsWith('xref')); [...pdf.slice(start).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert(pdf.slice(+m[1]).startsWith(`${i + 1} 0 obj`)));
fs.rmSync(dir, {recursive: true}); console.log('files: all passed');
