/* PREVIEW ONLY. Real answers that gpt-oss-120b gave on 1 January 2027 to the instructions in supabase/functions/agent-chat/formula.ts, unchanged. */
var FORMULA_EXAMPLES = [
{idea: "Put the 49 balls on a 7 by 7 grid and play Conway's Game of Life on it, starting from the last three draws together. Run 12 generations and pick the balls that were alive the most.",
 name: 'Life Grid Picker', reply: 'First we collect every number that appeared in the last three draws. Those numbers become the live cells on a 7 × 7 board (numbers 1‑49 are placed row‑by‑row). Starting from that board we run Conway’s Game of Life for twelve steps, using the usual rules and ignoring cells outside the borders. After each step we add one point to every cell that is alive. The score of a ball is the total points it earned, and the balls with the highest scores are chosen.',
 code: `const init = new Set();
for (const d of draws.slice(-3)) {
  for (const n of d.numbers) init.add(n);
}
let cur = Array(balls + 1).fill(false);
for (const n of init) cur[n] = true;
const counts = Array(balls + 1).fill(0);
const dirs = [-1, 0, 1];
for (let gen = 0; gen < 12; gen++) {
  const next = Array(balls + 1).fill(false);
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const idx = r * 7 + c + 1;
      let live = 0;
      for (const dr of dirs) {
        for (const dc of dirs) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nr >= 7 || nc < 0 || nc >= 7) continue;
          const nIdx = nr * 7 + nc + 1;
          if (cur[nIdx]) live++;
        }
      }
      const alive = cur[idx] ? (live === 2 || live === 3) : (live === 3);
      if (alive) {
        next[idx] = true;
        counts[idx]++;
      }
    }
  }
  cur = next;
}
function score(n) { return counts[n]; }`},
{idea: "My grandmother's block was 328, she was born 14 March 1952 and our old phone ended in 7731. Add up the digits in a spiral with the draw date, keep multiplying and wrapping around 49 until you have 6 different numbers.",
 name: 'Spiral legacy', reply: 'The formula first turns the grandma’s block 328, her birth date 14‑03‑1952, the old phone’s last four digits 7731 and the next draw’s day, month and year into a single list of digits. Starting from zero it adds a digit, then multiplies by the next digit, each time taking the remainder when divided by the number of balls (49). Every resulting non‑zero remainder (or 49 for a zero) is stored until six different ball numbers appear. Those six numbers get a high score; all others get zero.',
 code: `const digits = [
  ...String(328),
  ...String(14),
  ...String(3),
  ...String(1952),
  ...String(7731),
  ...String(next.day),
  ...String(next.month),
  ...String(next.year)
].map(c => Number(c));

const generated = (() => {
  const set = new Set();
  let i = 0;
  let val = 0;
  while (set.size < 6 && i < 1000) {
    // add digit then multiply by the next digit
    val = (val + digits[i % digits.length]) % balls;
    const mult = digits[(i + 1) % digits.length];
    val = (val * mult) % balls;
    const ball = val === 0 ? balls : val; // map 0 to last ball
    set.add(ball);
    i += 2; // move to next pair of digits
  }
  return Array.from(set);
})();

function score(n) {
  return generated.includes(n) ? 100 : 0;
}`},
{idea: 'Work out the real moon phase for the draw day. Find the past draws with the closest moon phase, take the 40 closest, and pick what came out most in those.',
 name: 'Moon phase match', reply: 'First the moon phase for the next draw is computed. Then every past draw’s moon phase is compared to it, using the shortest distance around the circle (0‑1). The 40 draws whose phases are closest are kept. All the winning numbers from those draws are counted, and each ball’s score is simply how many times it appeared among the 40 draws. Balls that never appeared get a score of 0, so the highest‑scoring balls are chosen.',
 code: `const target = moon(next);
// distance on a circular 0‑1 scale
function circDiff(a, b) {
  let d = Math.abs(a - b);
  return d > 0.5 ? 1 - d : d;
}
// collect draws with their phase distance
let withDiff = [];
for (const d of draws) {
  withDiff.push({draw: d, diff: circDiff(moon(d), target)});
}
// sort by closeness and keep the 40 nearest
withDiff.sort((x, y) => x.diff - y.diff);
const nearest = withDiff.slice(0, Math.min(40, withDiff.length));
// count how often each ball appears in those draws
const counts = new Array(balls + 1).fill(0);
for (const {draw: d} of nearest) {
  for (const n of d.numbers) counts[n]++;
}
function score(n) {
  return counts[n];
}`},
{idea: '把上一期的六个号码当成音符，49个号码是七个八度，每个八度七个音。选出和上一期号码最和谐的号码，五度和三度最好，二度最差。避开4。',
 name: '和谐音阶挑选', reply: '先把上一期的六个号码当作音符，用 1‑7 表示一个八度的七个音，49 个号码就是七个八度循环。对每个候选号码，算它与上一期每个号码的音程（同一八度内的相对位置），音程 3 度或 5 度加 3 分，2 度减 2 分，其余不加分。把所有加分相加得到该号码的总分，若号码是 4 则直接给极低分，最后挑分最高的六个号码。',
 code: `const lastNotes = last.numbers; // six previous numbers
const avoid = 4; // number to stay away from

// preference for each interval (0‑6 steps in diatonic scale)
const pref = [0, -2, 3, 0, 3, 0, 0]; // 0=unison,1=2nd,2=3rd,3=4th,4=5th,5=6th,6=7th

function notePos(n) { return (n - 1) % 7; } // 0‑6 within an octave

function score(n) {
  if (n === avoid) return -1e9; // strongly avoid
  let s = 0;
  const a = notePos(n);
  for (const bNum of lastNotes) {
    const b = notePos(bNum);
    const diff = (a - b + 7) % 7; // interval steps
    s += pref[diff];
  }
  return s;
}`},
{idea: "Use the temperature in Singapore on draw day. If it's hot pick high numbers.",
 name: 'Heat based picker', reply: 'Your idea needs the temperature of Singapore for each draw day, but the draws data we have does not include weather information. Since we cannot obtain that data, the formula cannot be implemented as described. As a fallback, we could use a proxy such as the average of the last few draws or the moon phase, which are available, to favour higher numbers when a proxy value is high, but this would be a different approach.', code: null}
];
if (typeof module !== 'undefined') module.exports = FORMULA_EXAMPLES;
