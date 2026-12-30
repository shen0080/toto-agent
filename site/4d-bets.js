/* The 4D bet types, shared by the 4D page and its dream page. Prices and prizes are in fourd/bets.py. */
const Bets4D = (() => {
  // How many different orders the four digits have.
  const orders = n => { const c = {}; for (const d of n) c[d] = (c[d] || 0) + 1; return Object.values(c).reduce((a, k) => a / [1, 1, 2, 6, 24][k], 24); };
  // name, cost, numbers covered, winning numbers that count, what wins
  const BETS = {big: [L('Big', '大（Big）'), () => 1, () => 1, 23, L('Exact number, any of the five prize groups', '号码完全对中，五组奖项皆可')], small: [L('Small', '小（Small）'), () => 1, () => 1, 3, L('Exact number, top three prizes only, paid more', '号码完全对中，只限头三奖，奖金较高')],
    ibet: [L('iBet Big', 'iBet 大'), () => 1, orders, 23, L('Any order for S$1, with smaller prizes', '不计顺序，只需 S$1，奖金较小')], system: [L('System Big', '系统大'), orders, orders, 23, L('Any order, S$1 on each one', '不计顺序，每种排列各投 S$1')]};
  const chance = (b, n) => 1 - (1 - BETS[b][2](n) / 1e4) ** BETS[b][3];
  // At the Malaysian operators the same bets cost RM1 and have other names. any: the operator's own name for the any-order bet.
  const MALAYSIA = any => ({ibet: [L(any + ' Big', any + ' 大'), L('Any order for RM1, with smaller prizes', '不计顺序，只需 RM1，奖金较小')], system: [L('Every order, Big', '全部排列，大'), L('Any order, RM1 on each one', '不计顺序，每种排列各投 RM1')]});
  const words = (b, game) => game?.my && MALAYSIA(game.any)[b] || [BETS[b][0], BETS[b][4]];
  // For a shared message: the chance in a sentence.
  const said = (b, n, game) => L(`${words(b, game)[0]} bet: about a 1 in ${odds(chance(b, n))} chance of a prize.`, `${words(b, game)[0]}：中奖机会约为 ${odds(chance(b, n))} 分之 1。`), odds = x => Math.round(1 / x).toLocaleString('en-SG');
  return {BETS, chance, said, odds, title: (b, game) => words(b, game)[0], wins: (b, game) => words(b, game)[1], cost: (b, n) => BETS[b][1](n)};
})();
