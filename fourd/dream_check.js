// node fourd/dream_check.js   Do the 4D dream rules win more than luck? 200 made-up dreams on each past draw (607-5424; the sealed draws are never used).
// Each dream has 1 to 5 random symbols, and three in ten also have a number of 2 to 4 digits. Only its first 4D number is played, on Big.
const fs = require('fs'), path = require('path'), D = require('../site/dream.js'), F = require('../site/dream4d.js');
let seed = 20261228;
const random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let wins = 0, dreams = 0, draws = 0;
for (const line of fs.readFileSync(path.join(__dirname, 'results.csv'), 'utf8').trim().split('\n').slice(1)) {
  const c = line.split(','), draw = +c[0]; if (draw < 607 || draw > 5424) continue;
  const won = c.slice(2).join(' ').split(' '); draws++;
  for (let i = 0; i < 200; i++) {
    const add = []; for (let k = 1 + Math.floor(random() * 5); k; k--) add.push(D.SYMBOLS[Math.floor(random() * D.SYMBOLS.length)].id);
    const size = 2 + Math.floor(random() * 3), text = random() < .3 ? String(Math.floor(random() * 10 ** size)).padStart(size, '0') : '';
    const n = F.numbers(D.read(text, { add, zeros: true }))[0].n; dreams++; wins += won.filter(x => x === n).length;
  }
}
console.log(`${dreams} dreams on ${draws} draws: ${wins} wins, ${Math.round(dreams * 23 / 1e4)} expected by luck`);
