/* PREVIEW ONLY. Made-up members and scores, to look at the design. Never copied into site/. */
{
  const note = document.createElement('p');
  note.style.cssText = 'position:fixed;z-index:20;left:0;right:0;bottom:0;margin:0;max-width:none;padding:6px 12px;background:#fff;color:#221310;font:700 13px/1.4 system-ui,sans-serif;text-align:center';
  note.textContent = L('Preview with made-up members and scores. To try logging in, use any email and the code 123456. No email is sent.', '预览版，会员与得分均为虚构。想试登录，可用任何电邮和验证码 123456，不会发送电邮。');
  document.body.prepend(note);
  // The preview can't use a microphone, so its button fills in one English and one Mandarin sample dream in turn, and says so.
  window.DREAM_SPEECH_NOTE = L('This preview can\'t use your microphone, so the button fills in a made-up dream. To speak your own, open <a href="https://tiobehpio.com/dream.html" target="_blank" rel="noopener">tiobehpio.com/dream.html</a>.', '预览版不能使用麦克风，按钮只会填入虚构的梦。想说出自己的梦，请打开 <a href="https://tiobehpio.com/dream.html" target="_blank" rel="noopener">tiobehpio.com/dream.html</a>。');
  let turn = document.documentElement.lang.startsWith('zh') ? 1 : 0;
  window.DREAM_SPEECH_SAMPLE = () => [{text: 'A big tiger walked into my house and my father was fishing by the river.', language: 'en'}, {text: '我梦见一条龙从海里飞出来，后来奶奶给了我一个红包。', language: 'zh'}][turn++ % 2];
  const wait = x => new Promise(r => setTimeout(r, 250, x)), base = {own: [], avoid: [], bet: 6, mix: 'any', check: 'none'};
  const past = (id, bet, wins, n) => Array.from({length: n}, (_, i) => ({method_id: id, draw: 4246 - i, date: 'sample draw', numbers: [3, 8, 14, 18, 27, 33, 41].slice(0, bet), cost: bet > 6 ? 7 : 1, matches: i < wins ? 3 : 1, prize: i < wins ? (bet > 6 ? 40 : 10) : 0}));
  let signed = false; try { signed = !!localStorage.getItem('toto-member'); } catch {}
  let name = 'Sample Mei', next = 3, bazi = null, luck = null;
  try { [bazi, luck] = JSON.parse(localStorage.getItem('toto-sample-bazi')) || [null, null]; } catch {}
  let methods = [
    {id: 1, name: 'Moon over Bedok', rules: {...base, weights: {moon_phase: 4, tidal_force: 2}, own: [8, 18], avoid: [4]}, replay_wins: 21, tickets: past(1, 6, 1, 9)},
    {id: 2, name: 'Dragon in balance', rules: {...base, weights: {chinese_iching: 5}, bet: 7, mix: 'odd_even', check: 'plum_blossom'}, replay_wins: 38, tickets: past(2, 7, 0, 5)}];
  window.TOTO_ACCOUNTS = null;
  window.Members = {
    providers: ['google', 'facebook', 'email'],
    top: () => wait([{display_name: 'Sample Wei', method: 'Overdue and patient', bet: 6, draws: 7, wins: 1, net: 3}, {display_name: 'Sample Mei', method: 'Moon over Bedok', bet: 6, draws: 9, wins: 1, net: 1}, {display_name: 'Sample Ravi', method: 'Lunar mansions System 7', bet: 7, draws: 12, wins: 1, net: -44}]),
    ready: () => wait(signed), signOut: async () => { signed = false; }, deleteMe: async () => { signed = false; },
    withProvider: async () => { throw Error(L('Sign-in is switched off in this preview.', '预览版不能使用此登录方式。')); }, sendCode: () => wait(), checkCode: async () => { signed = true; },
    me: () => wait({email: 'mei@example.com', name, bazi, luck, methods: [...methods]}), setName: async n => { name = n; }, setBazi: async (p, l) => { bazi = p; luck = l; try { localStorage.setItem('toto-sample-bazi', JSON.stringify([p, l])); } catch {} methods = methods.filter(m => !m.rules.weights.my_bazi); },
    add: async (n, rules) => { methods.push({id: next++, name: n, rules, replay_wins: null, tickets: []}); },
    rename: async (id, n) => { methods.find(m => m.id === id).name = n; }, retire: async id => { methods = methods.filter(m => m.id !== id); },
    chat: () => wait({reply: 'This is a sample answer, because the real agent isn\'t connected in this preview.\n\nI\'d mix the Moon\'s phase at strength 4 with the Vedic lunar mansion at strength 2, add your 8 and 18, and avoid 4. No method has beaten random picks so far, so treat it as an experiment.',
      method: {name: 'Full Moon 8 and 18', rules: {...base, weights: {moon_phase: 4, indian_vedic: 2}, own: [8, 18], avoid: [4]}}, left: 19})
  };
}
