// The games the connector knows: Singapore's two and the six Malaysian ones on the site (site/games.js). The site's own scripts do the prize sums.
import "../../../site/prizes.js";
import { type Draw, fourD, lotto, myFour, site, toto } from "./data.ts";
import type { Game } from "./names.ts";

type Info = { kind: Game; name: string; currency: "S$" | "RM"; by: string; balls?: number; cost: number; any?: string };
export const GAMES = {
  toto: { kind: "toto", name: "Singapore TOTO", currency: "S$", by: "Singapore Pools", balls: 49, cost: 1 },
  "4d": { kind: "4d", name: "Singapore 4D", currency: "S$", by: "Singapore Pools", cost: 1, any: "iBet Big" },
  magnum: { kind: "4d", name: "Magnum 4D (Malaysia)", currency: "RM", by: "Magnum", cost: 1, any: "mBox Big" },
  sportstoto: { kind: "4d", name: "Sports Toto 4D (Malaysia)", currency: "RM", by: "Sports Toto", cost: 1, any: "i-Perm Big" },
  damacai: { kind: "4d", name: "Da Ma Cai 4D (Malaysia)", currency: "RM", by: "Da Ma Cai", cost: 1, any: "iBox Big" },
  star: { kind: "toto", name: "Star Toto 6/50 (Malaysia)", currency: "RM", by: "Sports Toto", balls: 50, cost: 1 },
  power: { kind: "toto", name: "Power Toto 6/55 (Malaysia)", currency: "RM", by: "Sports Toto", balls: 55, cost: 1 },
  supreme: { kind: "toto", name: "Supreme Toto 6/58 (Malaysia)", currency: "RM", by: "Sports Toto", balls: 58, cost: 2 },
} as const satisfies Record<string, Info>;
export type GameId = keyof typeof GAMES;
export const IDS = Object.keys(GAMES) as [GameId, ...GameId[]];
export const info = (id: GameId): Info => GAMES[id];
export const abroad = (id: GameId) => info(id).currency === "RM";

// deno-lint-ignore no-explicit-any
export const Prizes = (globalThis as any).Prizes;
export const page = (id: GameId) => site(abroad(id) ? `my/${id}.json` : id === "toto" ? "data.json" : "4d.json");
export const draws = (id: GameId): Promise<Draw[]> => id === "toto" ? toto() : id === "4d" ? fourD() : info(id).kind === "4d" ? myFour(id) : lotto(id);

const C = (n: number, k: number) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
/** The chance that six numbers match 3 or more, as "1 in N". */
const oneIn = (balls: number) => { let p = 0; for (let k = 3; k <= 6; k++) p += C(6, k) * C(balls - 6, 6 - k) / C(balls, 6); return Math.round(1 / p); };
export const odds = (id: GameId) => {
  const g = info(id);
  return (g.kind === "4d" ? "Draws are random, and no method on this site has clearly beaten luck. One number on a Big bet has about a 1 in 435 chance of any prize."
    : `Draws are random, and no method on this site has beaten random picks. One six-number ticket has about a 1 in ${oneIn(g.balls!)} chance of matching 3 or more numbers.`) +
    (abroad(id) ? " Malaysian games are for people aged 21 and over, and not for Muslims." : "");
};
