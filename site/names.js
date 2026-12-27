/* What visitors see for each method. Shared by the home page and the methods page. */
const ELEMENTS = {wood: L('wood', '木'), fire: L('fire', '火'), earth: L('earth', '土'), metal: L('metal', '金'), water: L('water', '水')};
const NAMES = {
  agent: [L('The agent', '智能体'), L('combines all the methods into one pick', '综合所有方法得出一组号码')], random_rival: [L('Random rival', '随机对手'), L('a random pick, for comparison', '随机选号，作为比较')],
  hot_all: [L('Hot numbers', '热门号码'), L('drawn most often since 2014', '2014 年以来最常开出')], hot_last_50: [L('Hot lately', '近期热门'), L('most often in the last 50 draws', '最近 50 期最常开出')], cold_last_50: [L('Cold lately', '近期冷门'), L('least often in the last 50 draws', '最近 50 期最少开出')],
  overdue: [L('Overdue', '久未开出'), L('longest since last drawn', '距上次开出最久')], recent_weighted: [L('Fading memory', '渐淡记忆'), L('recent draws count more', '越近的开彩比重越大')], follows_last_draw: [L('Follow-ons', '跟随号码'), L('often drawn after similar draws', '常在相似开彩之后开出')],
  common_pairs: [L('Common pairs', '常见对子'), L('numbers often drawn together', '常一起开出的号码')], learned_model: [L('Machine learning', '机器学习'), L('logistic regression on all of these', '以上各项的逻辑回归')], combined_vote: [L('Statistics vote', '统计投票'), L('most-chosen numbers', '最多方法选中的号码')],
  chinese_bazi: [L('BaZi', '八字'), L('Four Pillars and Flying Stars', '四柱与飞星')], chinese_iching: [L('I Ching', '易经'), L('Plum Blossom hexagrams', '梅花易数起卦')], western_astrology: [L('Western astrology', '西方占星'), L('Sun, Moon and planet positions', '太阳、月亮与行星位置')],
  western_numerology: [L('Numerology', '数字命理'), L('digits of the draw date', '开彩日期的数字')], indian_vedic: [L('Vedic', '印度占星'), L('lunar mansion and ruling planets', '月宿与主管行星')], egyptian_decans: [L('Egyptian decans', '埃及旬星'), L('the 365-day calendar', '365 天历法')],
  metaphysical_vote: [L('Metaphysics vote', '玄学投票'), L('most-chosen numbers', '最多方法选中的号码')], all_streams_vote: [L('Statistics and metaphysics vote', '统计与玄学投票'), L('most-chosen numbers', '最多方法选中的号码')],
  season: [L('Season', '季节'), L("Sun's position", '太阳的位置')], moon_phase: [L('Moon phase', '月相'), ''], moon_direction: [L('Moon direction', '月亮方位'), L('seen from Singapore', '从新加坡观看')], moon_distance: [L('Moon distance', '月亮距离'), ''], tidal_force: [L('Tidal force', '潮汐力'), ''],
  planet_pull_direction: [L('Planets: direction', '行星：方向'), L("of their combined pull", '合引力的方向')], planet_pull_strength: [L('Planets: strength', '行星：强度'), L('of their combined pull', '合引力的强度')],
  sunspots: [L('Sunspots', '太阳黑子'), ''], solar_radio_flux: [L('Solar radio flux', '太阳射电通量'), ''], magnetic_storms: [L('Magnetic storms', '地磁暴'), ''], astrophysics_vote: [L('Sky vote', '天象投票'), L('most-chosen numbers', '最多方法选中的号码')]};
for (const [k, e] of Object.entries(ELEMENTS)) NAMES['my_' + k] = [L('Your 八字', '我的八字'), L(`lucky element ${e}`, `喜用五行：${e}`)];
const CHECK = {plum_blossom: L('Plum Blossom check', '梅花易数检验'), bazi_element: L('BaZi check', '八字检验'), moon_blocks: L('Moon blocks (a coin toss)', '掷筊（等于抛硬币）')};
const FAMILIES = [[L('Statistics', '统计'), ['hot_all', 'hot_last_50', 'cold_last_50', 'overdue', 'recent_weighted', 'follows_last_draw', 'common_pairs', 'learned_model', 'combined_vote']],
  [L('Metaphysics', '玄学'), ['chinese_bazi', 'chinese_iching', 'western_astrology', 'western_numerology', 'indian_vedic', 'egyptian_decans', 'metaphysical_vote', 'all_streams_vote']],
  [L('Sky and season', '天象与季节'), ['season', 'moon_phase', 'moon_direction', 'moon_distance', 'tidal_force', 'planet_pull_direction', 'planet_pull_strength', 'sunspots', 'solar_radio_flux', 'magnetic_storms', 'astrophysics_vote']]];
