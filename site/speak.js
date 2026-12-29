/* The microphone on the dream pages and, for an idea to the agent, on the TOTO methods page. It records up to a minute, sends the sound to our speech service (supabase/functions/transcribe),
   and puts the words in the box. The service works out by itself whether it heard English or Mandarin. */
(() => {
const $ = id => document.getElementById(id), box = $('speak'), mic = $('speak-go'), note = $('speak-note'), dream = $('dream-text'), text = dream || $('say');
const S = window.TOTO_ACCOUNTS, sample = window.DREAM_SPEECH_SAMPLE;      // the sample is only in the private preview
if (!sample && !(S?.speech && navigator.mediaDevices?.getUserMedia && window.MediaRecorder)) return;
box.hidden = false;
const MOST = 60, IDLE = dream ? L('Speak your dream', '说出您的梦') : L('Speak your idea', '说出您的想法');
const TYPE = dream ? L('type your dream', '直接打字') : L('type your idea', '直接打字');
const SAY = {
  start: L('Speak in English or Mandarin, up to a minute.', '可说英语或华语，最长一分钟。'),
  on: L('Listening. Press Stop when you finish.', '正在聆听，说完请按“停止”。'),
  busy: L('Turning your words into text…', '正在把语音转成文字…'),
  denied: L('The microphone is blocked. Allow it for this site, then try again. If you opened this page inside another app, open tiobehpio.com in Chrome or Safari instead.', '麦克风被阻止。请允许本网站使用，然后再试。如果您是在其他应用内打开本页，请改用 Chrome 或 Safari 打开 tiobehpio.com。'),
  taken: L('Another app is using the microphone. Close it, then try again.', '麦克风正被其他应用使用。请关闭该应用后再试。'),
  none: L('We couldn\'t find a microphone. You can still ', '找不到麦克风。您仍可') + TYPE + L('.', '。'),
  quiet: L('We didn\'t hear any words. Please try again, a little closer to the microphone.', '没有听到说话声。请靠近麦克风再试一次。'),
  too_many: L('That\'s a lot of recordings. Please wait ten minutes, or ', '录音次数过多。请等十分钟，或') + TYPE + L('.', '。'),
  day_full: L('Speech is used up for today. It starts again at 8am, Singapore time. You can still ', '今天的语音额度已用完，新加坡时间早上 8 点恢复。您仍可') + TYPE + L('.', '。'),
  failed: L('That didn\'t work. Please try again, or ', '转换失败。请再试一次，或') + TYPE + L('.', '。')};
const say = k => { note.textContent = SAY[k] || SAY.failed; };
let rec = null, tick = 0;
const face = (mode, label) => { box.dataset.mode = mode; mic.lastElementChild.textContent = label; mic.disabled = mode === 'busy'; };
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const REST = !sample ? IDLE : dream ? L('Try a sample dream', '试用示例梦境') : L('Try a sample idea', '试用示例想法');
face('idle', REST); say('start');
if (sample) note.innerHTML = window.DREAM_SPEECH_NOTE;

// Any browser's recording becomes the one plain kind the service takes: 16 kHz, one channel, 16-bit WAV.
async function wav(blob) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)(), sound = await ctx.decodeAudioData(await blob.arrayBuffer()); ctx.close();
  const n = Math.min(Math.ceil(sound.duration * 16000), MOST * 16000), off = new OfflineAudioContext(1, Math.max(n, 1), 16000), src = off.createBufferSource();
  src.buffer = sound; src.connect(off.destination); src.start();
  const pcm = (await off.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + n * 2)), str = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  let loud = 0; for (const x of pcm) loud = Math.max(loud, Math.abs(x));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
  const gain = loud > .01 ? Math.min(.9 / loud, 8) : 1;                   // a quiet voice is made louder
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i] * gain)) * 32767, true);
  return {file: v.buffer, seconds: n / 16000, loud};
}
async function words(blob) {
  if (sample) return new Promise(r => setTimeout(r, 900, sample()));
  const w = await wav(blob); if (w.seconds < .6 || w.loud < .004) throw 'quiet';
  const r = await fetch(`${S.url}/functions/v1/transcribe?page=${L('en', 'zh')}`, {method: 'POST', headers: {apikey: S.key, 'Content-Type': 'audio/wav'}, body: w.file});
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw out.error || 'failed';
  return out;
}
async function finish(blob) {
  face('busy', L('One moment', '请稍候')); say('busy');
  try {
    const heard = await words(blob); if (!heard.text) throw 'quiet';
    const old = !dream || $('dream-sample').hidden ? text.value.trim() : '';         // the example gives way, the visitor's own words stay
    const all = (old ? old + '\n' : '') + heard.text, cut = all.length > text.maxLength;
    text.value = all.slice(0, text.maxLength); text.dispatchEvent(new Event('input', {bubbles: true})); text.scrollTop = 1e6;
    if (dream) $('dream-form').requestSubmit();                             // an idea waits for Send, because each message counts towards the day's limit
    note.textContent = (heard.language === 'zh' ? L('We heard Mandarin.', '听到的是华语。') : heard.language === 'en' ? L('We heard English.', '听到的是英语。') : '') + (cut ? L(' The end was left out, because the box is full.', '输入框已满，后面的内容没有放入。') : '')
      + (dream ? L(' Check the text, and press Decipher again if you change it.', '请核对文字，如有修改，请再按“为我解梦”。') : L(' Check the text, then press Send.', '请核对文字，然后按“发送”。'));
  } catch (e) { say(typeof e === 'string' ? e : 'failed'); }
  face('idle', REST);
}
function stop() { clearInterval(tick); if (rec) { const r = rec; rec = null; r.stop(); } }
mic.addEventListener('click', async () => {
  if (rec) return stop();
  if (sample) { await finish(); note.innerHTML = window.DREAM_SPEECH_NOTE; return; }
  let stream, bits = [];
  mic.disabled = true;
  try { stream = await navigator.mediaDevices.getUserMedia({audio: {channelCount: 1, noiseSuppression: true, echoCancellation: true}}); }
  catch (e) { mic.disabled = false; return say({NotFoundError: 'none', NotReadableError: 'taken'}[e.name] || 'denied'); }
  rec = new MediaRecorder(stream);
  rec.ondataavailable = e => bits.push(e.data);
  rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); finish(new Blob(bits, {type: bits[0]?.type})); };
  rec.start();
  let s = 0; const show = () => face('on', L(`Stop ${clock(s)}`, `停止 ${clock(s)}`));
  show(); say('on'); tick = setInterval(() => { if (++s >= MOST) stop(); else show(); }, 1000);
});
})();
