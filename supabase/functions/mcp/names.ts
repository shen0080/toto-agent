// The English method names from site/names.js and site/4d-names.js. tests/mcp_test.ts fails if they stop matching.
const SHARED: Record<string, string> = {
  agent: "The agent", random_rival: "Random rival", hot_last_50: "Hot lately", cold_last_50: "Cold lately", recent_weighted: "Fading memory",
  follows_last_draw: "Follow-ons", common_pairs: "Common pairs", learned_model: "Machine learning", combined_vote: "Statistics vote",
  chinese_bazi: "BaZi", chinese_iching: "I Ching", western_astrology: "Western astrology", western_numerology: "Numerology", indian_vedic: "Vedic",
  egyptian_decans: "Egyptian decans", metaphysical_vote: "Metaphysics vote", season: "Season", moon_phase: "Moon phase", moon_direction: "Moon direction",
  moon_distance: "Moon distance", tidal_force: "Tidal force", planet_pull_direction: "Planets: direction", planet_pull_strength: "Planets: strength", astrophysics_vote: "Sky vote",
  all_streams_vote: "Statistics and metaphysics vote", sunspots: "Sunspots", solar_radio_flux: "Solar radio flux", magnetic_storms: "Magnetic storms",
  chord: "Chord", quantum_walk: "Quantum walk", riemann: "Riemann zeros", slime_mould: "Slime mould", time_mirror: "Time mirror", parallel_worlds: "Parallel worlds",
  frozen_magnet: "Frozen magnet", children: "Children", sandpile: "Sandpile", ball_diary: "Ball diary", wind: "Wind", magic_deck: "Magic deck",
};
const TOTO: Record<string, string> = { ...SHARED, hot_all: "Hot numbers", overdue: "Overdue" };
const FOUR_D: Record<string, string> = { ...SHARED, hot_digits: "Hot digits", hot_number: "Hot number", overdue_number: "Overdue number" };
const CHECK: Record<string, string> = { plum_blossom: "Plum Blossom check", bazi_element: "BaZi check", moon_blocks: "Moon blocks (a coin toss)" };

/** The ingredients that use the member's own 八字, as the methods page names them. */
export const OWN: Record<string, string> = { my_bazi: "Your 八字", bazi_bridge: "Your 八字: 通关", bazi_season: "Your 八字: 调候", bazi_medicine: "Your 八字: 病药", bazi_follow: "Your 八字: 从旺" };

export type Game = "toto" | "4d";

export function nameOf(game: Game, key: string): string {
  const [base, check] = key.split("+");
  const name = (game === "toto" ? TOTO : FOUR_D)[base] ?? (base.startsWith("challenger_") ? `Challenger ${parseInt(base.slice(11))}` : base);
  return check ? `${name} with ${CHECK[check] ?? check}` : name;
}

/** The key for a method given by its name or key, in any letter case; null if there's no such method. */
export function findMethod(game: Game, keys: string[], asked: string): string | null {
  const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  return keys.find((k) => plain(k) === plain(asked) || plain(nameOf(game, k)) === plain(asked)) ?? null;
}

/** What a member's method can be made of: every method on the site except the agent, the votes, the two inventions that came last in that game's test and the member's own 八字. */
export const ingredients = (game: Game): string[] => Object.keys(game === "toto" ? TOTO : FOUR_D).filter((k) => !/^(agent|random_rival)$|_vote$/.test(k) && !(game === "toto" ? /^(wind|magic_deck)$/ : /^(time_mirror|frozen_magnet)$/).test(k));
