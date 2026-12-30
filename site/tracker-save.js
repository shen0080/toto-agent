/* "Save or share" on the bet tracker: the member's record as a CSV, Excel or PDF file, sent to an app on their device, or as a new Google Sheet in their own Drive.
   Everything is made in the browser and nothing passes through our servers. SaveBets.open(record), with record from tracker.js:
   {name: the file's name, summary: rows, bets: rows, print: {title, note, totals, head, rows}}. */
window.SaveBets = (() => {
  const TYPE = {csv: 'text/csv', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf'}, CLIENT = window.TOTO_ACCOUNTS?.drive;
  let box, record, made = {};

  // ---------- the PDF's pages, drawn on a canvas ----------
  const W = 842, H = 595, EDGE = 34, SHARP = 2.4, FACE = "'Host Grotesk','Noto Sans SC',sans-serif";
  async function pages({title, note, totals, head, rows}) {
    const words = [title, note, ...[...totals, head, ...rows].flat()].join('');
    await Promise.race([Promise.all(['400', '600'].map(w => document.fonts.load(`${w} 10px ${FACE}`, words))).catch(() => {}), new Promise(r => setTimeout(r, 3000))]);
    const c = document.createElement('canvas'), x = c.getContext('2d'), out = []; c.width = Math.round(W * SHARP); c.height = Math.round(H * SHARP); let y;
    const font = (size, weight = 400) => { x.font = `${weight} ${size}px ${FACE}`; };
    // Breaks a text into lines that fit, at spaces when it can and inside a long word when it must.
    const lines = (text, width) => { const all = []; let now = ''; for (const part of String(text).match(/[\u2e80-\uffff]|[^\s\u2e80-\uffff]+\s*|\s+/g) || ['']) {
      if (x.measureText((now + part).trimEnd()).width <= width) { now += part; continue; } if (now) all.push(now.trimEnd()); now = '';
      for (const ch of part) { if (now && x.measureText(now + ch).width > width) { all.push(now); now = ''; } now += ch; } }
      return [...all, now.trimEnd()]; };
    const start = () => { x.setTransform(SHARP, 0, 0, SHARP, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#151a2c'; x.textBaseline = 'top'; y = EDGE; };
    const end = async () => { font(8); x.fillStyle = '#5b6277'; x.textAlign = 'left'; x.fillText('tiobehpio.com', EDGE, H - 24); x.textAlign = 'right'; x.fillText(String(out.length + 1), W - EDGE, H - 24); x.textAlign = 'left';
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .85)); out.push({jpeg: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height}); };
    // widths are shares of the page. right: the columns from this one on line up on the right.
    async function table(head, rows, share, right) {
      const all = share.reduce((a, b) => a + b), widths = share.map(s => s / all * (W - 2 * EDGE));
      const row = (cells, bold) => { font(9, bold ? 600 : 400); const text = cells.map((t, i) => lines(t, widths[i] - 8)), tall = Math.max(...text.map(t => t.length)) * 12 + 7;
        return {tall, draw() { font(9, bold ? 600 : 400); x.fillStyle = bold ? '#5b6277' : '#151a2c'; let left = EDGE; text.forEach((t, i) => { const r = right(i); x.textAlign = r ? 'right' : 'left'; t.forEach((l, k) => x.fillText(l, r ? left + widths[i] - 8 : left, y + 4 + k * 12)); left += widths[i]; });
          x.textAlign = 'left'; y += tall; x.fillStyle = '#d4d8e4'; x.fillRect(EDGE, y, W - 2 * EDGE, .6); }}; };
      const top = row(head, true); if (y + top.tall + 24 > H - 34) { await end(); start(); } top.draw();
      for (const r of rows) { const one = row(r); if (y + one.tall > H - 34) { await end(); start(); top.draw(); } one.draw(); }
    }
    start(); font(22, 600); x.fillText(title, EDGE, y); y += 32; font(9); x.fillStyle = '#5b6277'; for (const l of lines(note, W - 2 * EDGE)) { x.fillText(l, EDGE, y); y += 13; } y += 8;
    await table(totals[0], totals.slice(1), [26, 8, 13, 13, 13, 11, 16], i => i > 0); y += 18;
    await table(head, rows, [16, 16, 18, 12, 23, 9, 17], i => i === 5);
    await end(); return out;
  }

  const sheets = () => [{name: L('Bets', '投注'), rows: record.bets}, {name: L('Summary', '总结'), rows: record.summary}];
  async function file(kind) {
    if (made[kind]) return made[kind];
    const data = kind === 'csv' ? Files.csv(record.bets) : kind === 'xlsx' ? Files.xlsx(sheets()) : Files.pdf(await pages(record.print));
    return made[kind] = new File([data], `${record.name}.${kind}`, {type: TYPE[kind]});
  }
  async function download(kind) {
    const f = await file(kind), a = document.createElement('a'), url = URL.createObjectURL(f); a.href = url; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 6e4);
    say(L(`${f.name} is in your downloads.`, `${f.name} 已保存到您的下载文件夹。`));
  }
  // Browsers decide which files an app may get. Most allow PDF and CSV, and few allow Excel.
  const can = kind => { try { return !!navigator.canShare?.({files: [new File(['a'], 'a.' + kind, {type: TYPE[kind]})]}); } catch { return false; } };
  async function share(kind) {
    const f = await file(kind);
    try { await navigator.share({files: [f], title: record.name}); } catch (e) {
      if (e.name === 'AbortError') return;                                 // closed without choosing an app
      say(e.name === 'NotAllowedError' ? L('The file is ready. Please press the button once more.', '文件已准备好，请再按一次按钮。') : L("The list of apps didn't open. Download the file instead, then share it from your device.", '应用列表未能打开。请先下载文件，再从您的设备分享。'));
    }
  }

  // ---------- Google Sheets ----------
  // The page asks for "drive.file" only: files it makes itself, and nothing else in the member's Drive. The key lasts an hour, stays in this page and is never saved.
  let google, key;
  const ready = () => google ||= new Promise((yes, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = yes; s.onerror = () => { google = null; s.remove(); no(Error(L("Google didn't load. Please check your connection and try again.", 'Google 未能载入，请检查网络后再试。'))); }; document.head.append(s); });
  const permission = () => key && key.until > Date.now() ? Promise.resolve(key.token) : new Promise((yes, no) => {
    const stop = () => no(Error(L("Nothing was saved, because Google didn't get your permission.", '没有保存任何内容，因为 Google 未获得您的许可。')));
    window.google.accounts.oauth2.initTokenClient({client_id: CLIENT, scope: 'https://www.googleapis.com/auth/drive.file', error_callback: stop, callback: r => {
      if (r.error || !window.google.accounts.oauth2.hasGrantedAllScopes(r, 'https://www.googleapis.com/auth/drive.file')) return stop();
      key = {token: r.access_token, until: Date.now() + (r.expires_in - 60) * 1000}; yes(key.token); }}).requestAccessToken();
  });
  async function sheet() {
    await ready(); const token = await permission(); say(L('Saving to Google Sheets…', '正在保存到 Google 表格……'));
    const f = await file('xlsx'), cut = 'bets' + Date.now(), body = new Blob([`--${cut}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name: record.name, mimeType: 'application/vnd.google-apps.spreadsheet'})}\r\n--${cut}\r\nContent-Type: ${TYPE.xlsx}\r\n\r\n`, f, `\r\n--${cut}--`]);
    const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=webViewLink', {method: 'POST', headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'multipart/related; boundary=' + cut}, body}).catch(() => null);
    if (r?.status === 401) key = null;
    if (!r?.ok) { console.error('Google Drive', r?.status, await r?.text().catch(() => '')); throw Error(L("Google didn't save the sheet. Please try again, or download the Excel file.", 'Google 未能保存表格。请再试一次，或下载 Excel 文件。')); }
    const {webViewLink: link} = await r.json(); say(L('Saved to your Google Drive. ', '已保存到您的 Google 云端硬盘。'));
    if (/^https:\/\/docs\.google\.com\//.test(link)) { const a = document.createElement('a'); a.href = link; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = L('Open the sheet', '打开表格'); box.querySelector('.share-said').append(a); }
  }

  const say = t => { box.querySelector('.share-said').textContent = t; };
  function open(r) {
    record = r; made = {};
    if (!box) { box = document.createElement('dialog'); box.className = 'sharing saving'; box.setAttribute('aria-labelledby', 'save-title'); document.body.append(box); box.addEventListener('click', act); }
    const b = (go, kind, name) => `<button type="button" class="btn quiet" data-go="${go}" data-kind="${kind}">${name}</button>`, NAME = {pdf: 'PDF', csv: 'CSV', xlsx: 'Excel'}, apps = ['pdf', 'xlsx', 'csv'].filter(can);
    box.innerHTML = `<h2 id="save-title">${L('Save or share your bets', '保存或分享您的投注记录')}</h2>
      <h3>${L('Download', '下载')}</h3><div class="share-apps">${['xlsx', 'csv', 'pdf'].map(k => b('download', k, NAME[k])).join('')}</div>
      <p class="small">${L('For 4D numbers that start with 0, choose Excel. A CSV file opened in Excel can lose the zero.', '如有以 0 开头的 4D 号码，请选择 Excel。用 Excel 打开 CSV 文件时，开头的 0 可能会消失。')}</p>
      ${CLIENT ? `<h3>Google</h3><div class="share-apps">${b('sheet', '', L('Save to Google Sheets', '保存到 Google 表格'))}</div><p class="small">${L('This makes a new, private sheet in your Google Drive. We can only open files made here, not the rest of your Drive.', '这会在您的 Google 云端硬盘中新建一份私人表格。我们只能访问在这里建立的文件，看不到您云端硬盘中的其他内容。')}</p>` : ''}
      ${apps.length ? `<h3>${L('Send to an app', '发送到应用')}</h3><div class="share-apps">${apps.map(k => b('share', k, L(`Send ${NAME[k]}`, `发送 ${NAME[k]}`))).join('')}</div><p class="small">${L('Choose Google Drive, WhatsApp or another app on your device. Whoever gets the file sees all your bets.', '选择您设备上的 Google 云端硬盘、WhatsApp 或其他应用。收到文件的人会看到您的所有投注。')}</p>` : ''}
      <p class="share-said" role="status"></p><button type="button" class="btn" data-go="close">${L('Close', '关闭')}</button>`;
    box.showModal(); if (CLIENT) ready().catch(() => {});                   // loaded early, or the browser would block Google's window
  }
  let busy = false;
  async function act(e) {
    if (e.target === box) return box.close();
    const {go, kind} = e.target.closest('[data-go]')?.dataset || {}; if (!go) return; if (go === 'close') return box.close(); if (busy) return;
    busy = true; say(''); try { await {download, share, sheet}[go](kind); } catch (x) { console.error(x); say(x instanceof TypeError || !x.message ? L("That didn't work. Please try again.", '操作未成功，请再试一次。') : x.message); } finally { busy = false; }
  }
  return {open};
})();
