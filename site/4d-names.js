/* The 4D methods' names and families, shared by the 4D page and its members' page. */
const Names4D = (() => {
// The methods that differ from the TOTO ones in names.js.
const DIGITS = L('most-chosen digit in each place', '每个位置最多方法选中的数字');
const OWN = {
  hot_digits: [L('Hot digits', '热门数字'), L('drawn most often in each place since 1991', '1991 年以来每个位置最常开出')], hot_last_50: [L('Hot lately', '近期热门'), L('digits drawn most in the last 50 draws', '最近 50 期最常开出的数字')], cold_last_50: [L('Cold lately', '近期冷门'), L('digits drawn least in the last 50 draws', '最近 50 期最少开出的数字')],
  follows_last_draw: [L('Follow-ons', '跟随数字'), L('digits often drawn after the last first prize', '上期头奖之后常开出的数字')], common_pairs: [L('Common pairs', '常见对子'), L('digits often side by side', '常相邻开出的数字')], hot_number: [L('Hot number', '热门号码'), L('the 4D number drawn most often since 1991', '1991 年以来最常开出的 4D 号码')],
  overdue_number: [L('Overdue number', '久未开出的号码'), L('the 4D number longest since last drawn', '距上次开出最久的 4D 号码')], learned_model: [L('Machine learning', '机器学习'), L('regression on recent and past digit counts', '以近期和过往数字次数作回归')],
  all_streams_vote: [NAMES.all_streams_vote[0], DIGITS],
  slime_mould: [NAMES.slime_mould[0], L('paths grow between first prizes that follow each other; new picks no longer repeat the last one', '在相继的头奖数字间长出路径；新的选号不再重复上一期头奖')],
  combined_vote: [L('Statistics vote', '统计投票'), DIGITS], metaphysical_vote: [L('Metaphysics vote', '玄学投票'), DIGITS], astrophysics_vote: [L('Sky vote', '天象投票'), DIGITS]};
const GROUPS = [[L('Statistics', '统计'), ['hot_digits', 'hot_last_50', 'cold_last_50', 'recent_weighted', 'follows_last_draw', 'common_pairs', 'hot_number', 'overdue_number', 'learned_model', 'combined_vote']],
  [L('Metaphysics', '玄学'), ['chinese_bazi', 'chinese_iching', 'western_astrology', 'western_numerology', 'indian_vedic', 'egyptian_decans', 'metaphysical_vote', 'all_streams_vote']],
  [L('Sky and season', '天象与季节'), ['season', 'moon_phase', 'moon_direction', 'moon_distance', 'tidal_force', 'planet_pull_direction', 'planet_pull_strength', 'sunspots', 'solar_radio_flux', 'magnetic_storms', 'astrophysics_vote']],
  [L('Invented by the agent', '智能体自创'), ['slime_mould', 'ball_diary', 'parallel_worlds', 'magic_deck', 'wind', 'riemann', 'children', 'chord', 'sandpile', 'quantum_walk', 'frozen_magnet', 'time_mirror']]];
// The ten inventions members can use, best first: how often each won in any order on 4,818 past Singapore draws, and how often luck wins with numbers like its own (fourd/extra.py).
const INVENTED = {slime_mould: [208, 186.7], ball_diary: [208, 188.5], parallel_worlds: [206, 191.8], magic_deck: [201, 191.1], wind: [193, 186.1], riemann: [197, 193.4], children: [175, 174.4], chord: [37, 37.2], sandpile: [186, 194.6], quantum_walk: [189, 197.9]};
const TESTED_ONLY = GROUPS.at(-1)[1].filter(k => !(k in INVENTED));
const about = k => k.includes('+') ? (([m, c]) => [about(m)[0] + L(' + ', '＋') + CHECK[c], ''])(k.split('+')) : OWN[k] || NAMES[k] || [k.startsWith('challenger_') ? L('Challenger ', '挑战者 ') + parseInt(k.slice(11)) : k, ''];
// since: the first year of the game's past results, for a game that doesn't start in 1991.
return {GROUPS, INVENTED, TESTED_ONLY, about: (k, since = 1991) => about(k).map(t => t.replace('1991', since))};
})();
