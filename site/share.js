/* Share a set of numbers with friends. Share.button(info) puts a button beside the numbers; pressing it opens a list of apps.
   Nothing is sent from here: each app opens with the message filled in, and the visitor picks the friend and presses Send there.
   info: {title: what the numbers are, numbers: as text, draw: which draw, odds: a sentence on the chance, page: where the link goes, small: true for a round button without words}.
   The message must never hold a dream's words, a member's 八字 or a method's settings. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make((en, zh) => en); else root.Share = make(L);
})(typeof self !== 'undefined' ? self : this, function (L) {
  const SITE = 'https://tiobehpio.com/', esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`), q = encodeURIComponent;
  const FUN = () => L('Just for fun: no method beats luck.', '仅供娱乐：没有任何方法胜过运气。');
  const link = i => SITE + (i.page || '');
  const text = i => [i.title + (i.draw ? L(', ', '，') + i.draw : ''), i.numbers, [i.odds, FUN()].filter(Boolean).join(L(' ', ''))].join('\n');
  const full = i => text(i) + '\n' + link(i);
  // Teams takes 200 characters, and the link separately. The numbers always stay whole.
  function brief(i) {
    const all = text(i); if (all.length <= 200) return all;
    const end = `\n${i.numbers}\n${FUN()}`, room = 200 - end.length;
    return (i.title.length > room ? i.title.slice(0, Math.max(0, room - 1)) + '…' : i.title) + end;
  }
  // The apps that open from a web address. LINE's works on phones only, Teams' in a computer's browser only.
  const urls = i => ({
    whatsapp: `https://wa.me/?text=${q(full(i))}`,
    telegram: `https://t.me/share/url?url=${q(link(i))}&text=${q(text(i))}`,
    line: `https://line.me/R/share?text=${q(full(i))}`,
    teams: `https://teams.microsoft.com/share?href=${q(link(i))}&msgText=${q(brief(i))}`,
    email: `mailto:?subject=${q(i.title)}&body=${q(full(i))}`
  });
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12v7.5h14V12"/></svg>';
  const button = i => `<button type="button" class="share${i.small ? ' round' : ''}" data-share="${esc(JSON.stringify(i))}" aria-haspopup="dialog"${i.small ? ` aria-label="${esc(L('Share ', '分享') + i.title)}" title="${L('Share', '分享')}"` : ''}>${ICON}${i.small ? '' : L('Share', '分享')}</button>`;
  if (typeof document === 'undefined') return {button, text, full, brief, urls};

  // iPads call themselves Macs, but no Mac has a touch screen.
  const phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1;
  let box, now;
  function open(i) {
    now = i;
    if (!box) {
      box = document.createElement('dialog'); box.className = 'sharing'; box.setAttribute('aria-labelledby', 'share-title'); document.body.append(box);
      box.addEventListener('click', act);
    }
    const u = urls(i), go = (k, name) => `<a class="btn quiet" href="${esc(u[k])}"${k === 'email' ? '' : ' target="_blank" rel="noopener noreferrer"'}>${name}</a>`, does = (k, name) => `<button type="button" class="btn quiet" data-do="${k}">${name}</button>`;
    const sheet = !!navigator.share;                    // the device's own list of apps
    box.innerHTML = `<h2 id="share-title">${L('Share these numbers', '分享这组号码')}</h2><p class="share-text"></p>
      <div class="share-apps">${go('whatsapp', 'WhatsApp')}${phone ? '' : go('teams', 'Teams')}${phone && sheet ? does('sheet', L('Teams, WeChat and more', 'Teams、微信等')) : ''}${go('telegram', 'Telegram')}${phone ? go('line', 'LINE') : ''}${phone && sheet ? '' : does('wechat', L('WeChat', '微信'))}${go('email', L('Email', '电子邮件'))}${does('copy', L('Copy text', '复制文字'))}${!phone && sheet ? does('sheet', L('More apps', '更多应用')) : ''}</div>
      <p class="small">${L('You choose who gets it. Nothing is sent until you press Send in the app.', '由您选择发给谁。在应用中按发送之前，什么都不会发出。')}${phone ? '' : L(' Teams needs a work or school account.', 'Teams 需要工作或学校账户。')}</p>
      <p class="share-said" role="status"></p><button type="button" class="btn" data-do="close">${L('Close', '关闭')}</button>`;
    box.querySelector('.share-text').textContent = full(i);
    box.showModal();
  }
  const say = t => { box.querySelector('.share-said').textContent = t; };
  async function copy(done) {
    try { await navigator.clipboard.writeText(full(now)); say(done); }
    catch {                                             // not allowed here: select the text, so one more tap copies it
      const r = document.createRange(); r.selectNodeContents(box.querySelector('.share-text')); getSelection().removeAllRanges(); getSelection().addRange(r);
      say(L("Copying isn't allowed here. The text is selected, so you can copy it yourself.", '这里不能自动复制。文字已选中，请自行复制。'));
    }
  }
  function act(e) {
    if (e.target === box) return box.close();            // outside the panel
    const go = e.target.closest('[data-do]')?.dataset.do;
    if (go === 'close') box.close();
    if (go === 'copy') copy(L('Copied.', '已复制。'));
    if (go === 'wechat') copy(L('Copied. Open WeChat and paste it into a chat.', '已复制。请打开微信，粘贴到聊天中。'));
    if (go === 'sheet') navigator.share({text: full(now)}).catch(x => { if (x.name !== 'AbortError') copy(L("The list of apps didn't open, so the text is copied instead.", '应用列表未能打开，已改为复制文字。')); });
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-share]'); if (b) open(JSON.parse(b.dataset.share)); });
  return {button, text, full, brief, urls, open};
});
