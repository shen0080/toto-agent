/* Makes files in the browser, without a library: Files.csv(rows), Files.xlsx(sheets) and Files.pdf(pages). tests/test_files.js checks them.
   A cell is a text, a number, null for empty, or {date: '2026-12-30'}, {money: 12.5} or {percent: -0.4}. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.Files = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const bytes = s => new TextEncoder().encode(s), plain = c => c === null || c === undefined ? '' : typeof c === 'object' ? Object.values(c)[0] ?? '' : c;
  // A text that starts like a formula gets a ' in front, so a spreadsheet never runs a method's name.
  const csvCell = c => { let s = c?.percent != null ? +(c.percent * 100).toFixed(2) + '%' : String(plain(c)); if (typeof c === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  // The first three bytes tell Excel that the Chinese is UTF-8.
  const csv = rows => bytes('\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n');

  function join(parts) { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; }
  const TABLE = Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xedb88320 : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };
  // A zip file whose files are stored as they are. An .xlsx is one.
  function zip(files) {
    const le = list => new Uint8Array(list.flatMap(([v, n]) => Array.from({length: n}, (_, i) => v >>> 8 * i & 255))), body = [], index = []; let at = 0;
    for (const [name, text] of files) {
      const n = bytes(name), d = bytes(text), same = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [crc(d), 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
      const head = join([le([[0x04034b50, 4], ...same]), n]); body.push(head, d);
      index.push(join([le([[0x02014b50, 4], [20, 2], ...same, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]), n])); at += head.length + d.length;
    }
    const dir = join(index); return join([...body, dir, le([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [dir.length, 4], [at, 4], [0, 2]])]);
  }

  const xml = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`), HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const letter = i => (i > 25 ? letter(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);
  const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PACK = 'http://schemas.openxmlformats.org/package/2006/';
  function cell(c, at, top, gone) {
    if (c === null || c === undefined || c === '') return '';
    const num = (v, s) => `<c r="${at}" s="${s + gone}"><v>${v}</v></c>`;
    if (typeof c === 'number') return num(c, 0);
    if (c.date) return num(Date.parse(c.date + 'T00:00:00Z') / 864e5 + 25569, 2);
    if (c.money != null) return num(c.money, 3); if (c.percent != null) return num(c.percent, 4);
    return typeof c === 'string' ? `<c r="${at}" s="${(top ? 1 : 5) + gone}" t="inlineStr"><is><t xml:space="preserve">${xml(c)}</t></is></c>` : '';
  }
  const wide = c => { const s = c?.date ? '2026-12-30' : String(plain(c)); let n = 0; for (const x of s) n += x > '\u2e7f' ? 2 : 1; return n; };
  // sheets: [{name, rows}]. The first row of each is its heading. Texts stay texts, so 0361 keeps its zero. A row with gone: true is grey and crossed out.
  function xlsx(sheets) {
    const sheet = ({rows}) => `${HEAD}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${rows[0].map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(44, Math.max(...rows.map(r => wide(r[i]))) + 3)}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, y) => `<row r="${y + 1}">${r.map((c, x) => cell(c, letter(x) + (y + 1), !y, r.gone ? 6 : 0)).join('')}</row>`).join('')}</sheetData></worksheet>`;
    return zip([
      ['[Content_Types].xml', `${HEAD}<Types xmlns="${PACK}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `${HEAD}<Relationships xmlns="${PACK}relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${HEAD}<Relationships xmlns="${PACK}relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `${HEAD}<styleSheet xmlns="${MAIN}"><numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="165" formatCode="0.0%"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><strike/><sz val="11"/><color rgb="FF808080"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="12">${[[0, 0], [49, 1], [164, 0], [4, 0], [165, 0], [49, 0], [0, 2], [49, 2], [164, 2], [4, 2], [165, 2], [49, 2]].map(([n, f]) => `<xf numFmtId="${n}" fontId="${f}" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>`).join('')}</cellXfs></styleSheet>`],
      ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(s)])]);
  }

  // pages: [{jpeg: bytes, w, h}], each picture filling an A4 page on its side. As pictures, every language looks right without packing its fonts.
  function pdf(pages) {
    const parts = [], places = []; let at = 0; const put = b => { parts.push(b); at += b.length; }, say = s => put(bytes(s)), obj = (n, s, data) => { places[n] = at; say(`${n} 0 obj\n${s}\n`); if (data) { say('stream\n'); put(data); say('\nendstream\n'); } say('endobj\n'); };
    say('%PDF-1.4\n%âãÏÓ\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
    pages.forEach((p, i) => { const n = 3 + i * 3, draw = bytes('q 842 0 0 595 0 0 cm /P Do Q');
      obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 842 595]/Resources<</XObject<</P ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`); obj(n + 1, `<</Length ${draw.length}>>`, draw);
      obj(n + 2, `<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpeg.length}>>`, p.jpeg); });
    const start = at; say(`xref\n0 ${places.length}\n0000000000 65535 f \n${places.slice(1).map(x => `${String(x).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${places.length}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF\n`);
    return join(parts);
  }
  return {csv, xlsx, pdf};
});
