// For agent/member_formula.py: one method's numbers for each draw asked for, by the same scripts as the site. In on stdin {rules, nexts, birth, rows}, out a list of tickets.
const fs = require('fs'), path = require('path'), vm = require('vm'); globalThis.window = globalThis;
for (const f of ['bazi.js', 'formula.js', 'pick.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8'), {filename: f});
const {rules, nexts, birth, rows} = JSON.parse(fs.readFileSync(0, 'utf8'));
vm.runInThisContext('(rows => { Formula.known = Object.freeze(Formula.past(rows)); })')(rows);
process.stdout.write(JSON.stringify(nexts.map(n => window.Pick.ticket(rules, n, birth))));
