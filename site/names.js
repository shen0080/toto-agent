/* What visitors see for each method. Shared by the home page and the methods page. */
const ELEMENTS = {wood: L('wood', '木'), fire: L('fire', '火'), earth: L('earth', '土'), metal: L('metal', '金'), water: L('water', '水')};
const NAMES = {
  agent: [L('The agent', '智能体'), L('combines all the methods into one pick', '综合所有方法得出一组号码')], random_rival: [L('Random rival', '随机对手'), L('a random pick, for comparison', '随机选号，作为比较')],
  hot_all: [L('Hot numbers', '热门号码'), L('drawn most often since 2014', '2014 年以来最常开出')], hot_last_50: [L('Hot lately', '近期热门'), L('most often in the last 50 draws', '最近 50 期最常开出')], cold_last_50: [L('Cold lately', '近期冷门'), L('least often in the last 50 draws', '最近 50 期最少开出')],
  overdue: [L('Overdue', '久未开出'), L('longest since last drawn', '距上次开出最久')], recent_weighted: [L('Fading memory', '渐淡记忆'), L('recent draws count more', '越近的开彩比重越大')], follows_last_draw: [L('Follow-ons', '跟随号码'), L('often drawn after similar draws', '常在相似开彩之后开出')],
  common_pairs: [L('Common pairs', '常见对子'), L('numbers often drawn together', '常一起开出的号码')], learned_model: [L('Machine learning', '机器学习'), L('logistic regression on all of these', '以上各项的逻辑回归')], combined_vote: [L('Statistics vote', '统计投票'), L('most-chosen numbers', '最多方法选中的号码')],
  chord: [L('Chord', '和弦'), L('numbers as notes that sound good together', '把号码当音符，找和谐的音')], quantum_walk: [L('Quantum walk', '量子漫步'), L('a quantum particle moving round the numbers', '在号码间游走的量子粒子')], riemann: [L('Riemann zeros', '黎曼零点'), L('waves tuned to a famous maths puzzle', '以著名数学难题调音的波')],
  slime_mould: [L('Slime mould', '黏菌'), L('paths grow between draws that follow each other; picks saved from 2 Jan 2027 no longer repeat the last draw', '在相继开出的号码间长出路径；2027 年 1 月 2 日起保存的选号不再重复上一期')], time_mirror: [L('Time mirror', '时间之镜'), L('reads the history backwards', '倒着读历史')], parallel_worlds: [L('Parallel worlds', '平行世界'), L('3,000 random worlds, keeping the closest', '3,000 个随机世界，留下最接近的')],
  frozen_magnet: [L('Frozen magnet', '冻结磁体'), L('numbers pull on each other like magnets', '号码如磁铁般互相牵引')], children: [L('Children', '子女'), L('the averages of two past draws', '两期过往号码的平均')], sandpile: [L('Sandpile', '沙堆'), L('drawn numbers drop sand that topples over', '开出的号码落下沙粒，堆高便倒塌')],
  ball_diary: [L('Ball diary', '球的日记'), L("what followed each number's last 8 draws", '每个号码近 8 期之后发生的事')], wind: [L('Wind', '风'), L('pressure from recent draws blows sideways', '近期开彩的气压向两旁吹')], magic_deck: [L('Magic deck', '魔术牌'), L('numbered cards, shuffled by each draw', '编号的牌，由每期结果洗牌')],
  my_bazi: [L('Your 八字', '我的八字'), L('with 大运 and 流年, against the draw', '结合大运、流年与开彩时辰')],
  // The other ways to choose the helpful element from the member's own 八字 (WAYS in bazi.js).
  bazi_bridge: [L('Your 八字: 通关', '我的八字：通关'), L('bridges the two strongest elements that clash, when your traditional luck index is below 60', '传统幸运指数低于 60 时，取两大相克五行之间的通关五行')],
  bazi_season: [L('Your 八字: 调候', '我的八字：调候'), L('warms a winter birth with fire, cools a summer one with water', '冬生取火暖局，夏生取水润局')],
  bazi_medicine: [L('Your 八字: 病药', '我的八字：病药'), L('the element that controls the one you have too much of', '以克制过旺五行者为药')],
  bazi_follow: [L('Your 八字: 从旺', '我的八字：从旺'), L('goes with an element that clearly dominates', '某一五行明显独旺时，顺从其势')],
  chinese_bazi: [L('BaZi', '八字'), L('Four Pillars and Flying Stars', '四柱与飞星')], chinese_iching: [L('I Ching', '易经'), L('Plum Blossom hexagrams', '梅花易数起卦')], western_astrology: [L('Western astrology', '西方占星'), L('Sun, Moon and planet positions', '太阳、月亮与行星位置')],
  western_numerology: [L('Numerology', '数字命理'), L('digits of the draw date', '开彩日期的数字')], indian_vedic: [L('Vedic', '印度占星'), L('lunar mansion and ruling planets', '月宿与主管行星')], egyptian_decans: [L('Egyptian decans', '埃及旬星'), L('the 365-day calendar', '365 天历法')],
  metaphysical_vote: [L('Metaphysics vote', '玄学投票'), L('most-chosen numbers', '最多方法选中的号码')], all_streams_vote: [L('Statistics and metaphysics vote', '统计与玄学投票'), L('most-chosen numbers', '最多方法选中的号码')],
  season: [L('Season', '季节'), L("Sun's position", '太阳的位置')], moon_phase: [L('Moon phase', '月相'), ''], moon_direction: [L('Moon direction', '月亮方位'), L('seen from Singapore', '从新加坡观看')], moon_distance: [L('Moon distance', '月亮距离'), ''], tidal_force: [L('Tidal force', '潮汐力'), ''],
  planet_pull_direction: [L('Planets: direction', '行星：方向'), L("of their combined pull", '合引力的方向')], planet_pull_strength: [L('Planets: strength', '行星：强度'), L('of their combined pull', '合引力的强度')],
  sunspots: [L('Sunspots', '太阳黑子'), ''], solar_radio_flux: [L('Solar radio flux', '太阳射电通量'), ''], magnetic_storms: [L('Magnetic storms', '地磁暴'), ''], astrophysics_vote: [L('Sky vote', '天象投票'), L('most-chosen numbers', '最多方法选中的号码')]};
const CHECK = {plum_blossom: L('Plum Blossom check', '梅花易数检验'), bazi_element: L('BaZi check', '八字检验'), moon_blocks: L('Moon blocks (a coin toss)', '掷筊（等于抛硬币）')};
const FAMILIES = [[L('Statistics', '统计'), ['hot_all', 'hot_last_50', 'cold_last_50', 'overdue', 'recent_weighted', 'follows_last_draw', 'common_pairs', 'learned_model', 'combined_vote']],
  [L('Metaphysics', '玄学'), ['chinese_bazi', 'chinese_iching', 'western_astrology', 'western_numerology', 'indian_vedic', 'egyptian_decans', 'metaphysical_vote', 'all_streams_vote']],
  [L('Sky and season', '天象与季节'), ['season', 'moon_phase', 'moon_direction', 'moon_distance', 'tidal_force', 'planet_pull_direction', 'planet_pull_strength', 'sunspots', 'solar_radio_flux', 'magnetic_storms', 'astrophysics_vote']],
  [L('Invented by the agent', '智能体自创'), ['chord', 'quantum_walk', 'riemann', 'time_mirror', 'parallel_worlds', 'frozen_magnet', 'slime_mould', 'children', 'sandpile', 'ball_diary', 'wind', 'magic_deck']]];
// The agent's inventions, all of them, by how often each matched 3 or more on 1,048 past Singapore draws (agent/invented_picks.py). Members can use the first ten.
// The list stays at ten: a new one takes a place only by winning more often.
const INVENTED_WINS = {chord: 27, quantum_walk: 24, riemann: 24, time_mirror: 22, parallel_worlds: 21, frozen_magnet: 21, slime_mould: 20, children: 20, sandpile: 20, ball_diary: 17};
const TEST_ONLY = FAMILIES.at(-1)[1].filter(k => !(k in INVENTED_WINS));             // the rest: in the test results, but not offered to members
// A family's rows in the test results, best first. The inventions keep growing, so only their top ten show at first; the rest and the full count are always there.
// ks: the family's methods in order. ours: the family is the inventions.
function testRows(ks, line, ours = ks.some(k => k in INVENTED_WINS)) {
  const rows = ks.map(line); if (!ours) return rows.join('');
  const more = rows.length > 10 ? `<details class="the-rest"><summary class="btn quiet"><span>${L(`Show all ${rows.length}`, `显示全部 ${rows.length} 种`)}</span><span>${L('Show the top 10 only', '只显示前 10 种')}</span></summary>${rows.slice(10).join('')}</details>` : '';
  return rows.slice(0, 10).join('') + more + `<p class="small">${L(`The agent has invented and tested ${rows.length} methods so far. The more it tries, the more likely one looks good by luck.`, `智能体至今自创并测试了 ${rows.length} 种方法。试得越多，就越可能有一种只凭运气而显得出色。`)}</p>`;
}
