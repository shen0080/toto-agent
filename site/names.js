/* What visitors see for each method. Shared by the home page and the methods page. */
const NAMES = {
  agent: ['The agent', 'combines all the methods into one pick'], random_rival: ['Random rival', 'a random pick, for comparison'],
  hot_all: ['Hot numbers', 'drawn most often since 2014'], hot_last_50: ['Hot lately', 'most often in the last 50 draws'], cold_last_50: ['Cold lately', 'least often in the last 50 draws'],
  overdue: ['Overdue', 'longest since last drawn'], recent_weighted: ['Fading memory', 'recent draws count more'], follows_last_draw: ['Follow-ons', 'often drawn after similar draws'],
  common_pairs: ['Common pairs', 'numbers often drawn together'], learned_model: ['Machine learning', 'logistic regression on all of these'], combined_vote: ['Statistics vote', 'most-chosen numbers'],
  chinese_bazi: ['BaZi', 'Four Pillars and Flying Stars'], chinese_iching: ['I Ching', 'Plum Blossom hexagrams'], western_astrology: ['Western astrology', 'Sun, Moon and planet positions'],
  western_numerology: ['Numerology', 'digits of the draw date'], indian_vedic: ['Vedic', 'lunar mansion and ruling planets'], egyptian_decans: ['Egyptian decans', 'the 365-day calendar'],
  metaphysical_vote: ['Metaphysics vote', 'most-chosen numbers'], all_streams_vote: ['Statistics and metaphysics vote', 'most-chosen numbers'],
  season: ['Season', "Sun's position"], moon_phase: ['Moon phase', ''], moon_direction: ['Moon direction', 'seen from Singapore'], moon_distance: ['Moon distance', ''], tidal_force: ['Tidal force', ''],
  planet_pull_direction: ['Planets: direction', "of their combined pull"], planet_pull_strength: ['Planets: strength', 'of their combined pull'],
  sunspots: ['Sunspots', ''], solar_radio_flux: ['Solar radio flux', ''], magnetic_storms: ['Magnetic storms', ''], astrophysics_vote: ['Sky vote', 'most-chosen numbers']};
const CHECK = {plum_blossom: 'Plum Blossom check', bazi_element: 'BaZi check', moon_blocks: 'Moon blocks (a coin toss)'};
const FAMILIES = [['Statistics', ['hot_all', 'hot_last_50', 'cold_last_50', 'overdue', 'recent_weighted', 'follows_last_draw', 'common_pairs', 'learned_model', 'combined_vote']],
  ['Metaphysics', ['chinese_bazi', 'chinese_iching', 'western_astrology', 'western_numerology', 'indian_vedic', 'egyptian_decans', 'metaphysical_vote', 'all_streams_vote']],
  ['Sky and season', ['season', 'moon_phase', 'moon_direction', 'moon_distance', 'tidal_force', 'planet_pull_direction', 'planet_pull_strength', 'sunspots', 'solar_radio_flux', 'magnetic_storms', 'astrophysics_vote']]];
