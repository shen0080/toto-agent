/* The site has two sides, TOTO and 4D, which share the forum, the privacy page and the account page.
   A shared page keeps the menu, logo and switch of the side the visitor came from. Loaded right after the menu, before it is translated or used.
   SITE_4D is the same menu as in 4d.html, 4d-dream.html, 4d-methods.html, 4d-gut.html, 4d-training.html and 4d-training-run.html; tests/test_4d_dream.js checks that they match. */
const SITE_4D = {
  home: '4d.html', label: '4D Prediction, home', name: '4D Prediction',
  other: ['index.html', '<span class="words-only">Switch to </span><span class="toto">TOTO</span>'],
  links: `<div class="group"><button type="button" class="top" aria-expanded="false" aria-controls="drop5">Home</button><div class="drop" id="drop5"><a href="4d.html#all"><b>All services</b><small>Everything you can do here</small></a><a href="4d.html#how"><b>How it works</b><small>Scoring, data and playing safe</small></a><a href="privacy.html"><b>Privacy</b><small>What we store and how to delete it</small></a></div></div>
<div class="group"><button type="button" class="top" aria-expanded="false" aria-controls="drop1"><span><span class="long">Self-improvement</span><span class="slim">Training</span></span></button><div class="drop" id="drop1"><a href="4d.html#versions"><b>How it improves itself</b><small>Each revision of the agent, and what changed</small></a><a href="4d-training.html"><b>Hourly training</b><small>What it tried in the last hour</small></a></div></div>
<div class="group"><button type="button" class="top" aria-expanded="false" aria-controls="drop0">Predict</button><div class="drop" id="drop0"><a href="4d.html#picks"><b>Numbers for the next draw</b><small>The agent's pick, then every method's</small></a><p class="cap">Methods</p><a href="4d-dream.html"><b>Dream numbers</b><small>Turn a dream into a 4D number</small></a><a href="4d.html#reading"><b>The old books</b><small>Hetu, Luoshu and I Ching behind the pick</small></a><a href="4d-methods.html#bazi"><b>Your 八字</b><small>Four Pillars, 大运 and 流年</small></a><a href="4d-gut.html#luck"><b>八字 luck score</b><small>How well the draw day suits you</small></a><a href="4d-gut.html"><b>Gut feeling test</b><small>Lock in a 4D number you sense</small></a><a href="4d-methods.html#maker"><b>Design a method</b><small>Up to 3 of your own</small></a><a href="4d-methods.html"><b>Your methods</b><small>Your picks and scores</small></a></div></div>
<div class="group"><button type="button" class="top" aria-expanded="false" aria-controls="drop2">Results</button><div class="drop" id="drop2"><a href="4d.html#top3"><b>Latest results</b><small>The newest winning numbers</small></a><a href="4d.html#winning"><b>Winning picks</b><small>Numbers that won a prize in a real draw</small></a><a href="4d.html#live"><b>Live record</b><small>Real draws, win or lose</small></a><a href="4d.html#test"><b>Test results</b><small>Every method against random picks</small></a><a href="tracker.html"><b>Your bets</b><small>What you spent, won and your ROI</small></a></div></div>
<div class="group"><button type="button" class="top" aria-expanded="false" aria-controls="drop3">Community</button><div class="drop" id="drop3"><a href="forum.html"><b>Forum</b><small>Talk about TOTO, 4D and ways of picking numbers</small></a><a href="connect.html"><b>Connect your AI agent</b><small>Ask about TOTO and 4D in your own AI</small></a></div></div>
`};
(() => {
  const page = path => path.split('/').pop().replace(/\.html$/, ''), side = name => /^4d/.test(name) ? '4d' : /^(index|dream|methods|gut|training|bet-size)?$/.test(name) ? 'toto' : '';
  const kept = box => { try { return window[box].getItem('toto-side') || ''; } catch { return ''; } };
  let from = ''; try { const u = new URL(document.referrer); if (u.origin === location.origin) from = side(page(u.pathname)); } catch {}
  const own = side(page(location.pathname)), now = own || from || kept('sessionStorage') || kept('localStorage');      // this page, the one before it, this tab, the last visit
  // Google and the link in the sign-in email always come back to the TOTO methods page. Someone who started on the 4D side goes on there (methods.js).
  window.SIGNED_IN_FROM_4D = page(location.pathname) === 'methods' && /[?&#](code|access_token|error)=/.test(location.search + location.hash) && (kept('sessionStorage') || kept('localStorage')) === '4d';
  if (window.SIGNED_IN_FROM_4D) return;
  for (const box of ['sessionStorage', 'localStorage']) try { if (now) window[box].setItem('toto-side', now); } catch {}
  window.SITE_SIDE = now || 'toto';
  document.documentElement.dataset.side = window.SITE_SIDE;                   // the 4D side has its own light colours, in style.css
  if (own || now !== '4d') return;
  const nav = document.querySelector('.site'), brand = nav.querySelector('.brand'), other = nav.querySelector('.switch'), links = document.getElementById('links');
  const at = links.querySelector('[aria-current]')?.getAttribute('href');
  brand.setAttribute('href', SITE_4D.home); brand.setAttribute('aria-label', SITE_4D.label); brand.querySelector('b').textContent = SITE_4D.name;
  other.setAttribute('href', SITE_4D.other[0]); other.innerHTML = SITE_4D.other[1];
  links.innerHTML = SITE_4D.links;
  const here = at && links.querySelector(`[href="${at}"]`);
  if (here) { here.setAttribute('aria-current', 'page'); here.closest('.group')?.firstElementChild.classList.add('here'); }
  const logins = () => document.querySelectorAll('a[href^="methods.html"]').forEach(a => a.setAttribute('href', '4d-' + a.getAttribute('href')));
  logins(); addEventListener('DOMContentLoaded', logins);                     // the menu's Log in button now, the rest of the page once it is there
  document.title = document.title.replace('TOTO Prediction', SITE_4D.name);
})();
