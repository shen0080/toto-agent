// What an agent can do for a logged-in member with their methods. The database checks who is asking, what the member chose to allow and every
// setting again (migrations agents and agents_more). bets.ts and self.ts hold the rest. Nothing can touch the forum or the account.
import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.2.3";
import { z } from "npm:zod@4.6.7";
import { type GameId, info, page } from "./games.ts";
import { findMethod, type Game, ingredients, nameOf, OWN } from "./names.ts";
import { totoCost } from "./rules.ts";
import { Pick, Pick4D } from "./site.ts";

const env = (k: string) => Deno.env.get(k) ?? "";
export const RESOURCE = env("MCP_RESOURCE") || "https://mcp.tiobehpio.com/member"; // the address members add; cloudflare/mcp.js passes it on
const issuer = () => (env("AUTH_ISSUER") || env("SUPABASE_URL") + "/auth/v1");
export const metadata = () => ({ resource: RESOURCE, authorization_servers: [issuer()], bearer_methods_supported: ["header"], scopes_supported: ["email"], resource_name: "TOTO Prediction, with your methods" });

let keys: ReturnType<typeof createRemoteJWKSet> | undefined;
/** The agent's token if it is genuine, still valid and belongs to a connected agent; otherwise null. */
export async function token(req: Request): Promise<string | null> {
  const t = /^Bearer (\S+)$/i.exec(req.headers.get("authorization") ?? "")?.[1]; if (!t) return null;
  try {
    keys ??= createRemoteJWKSet(new URL(env("SUPABASE_URL") + "/auth/v1/.well-known/jwks.json"));
    const { payload } = await jwtVerify(t, keys, { issuer: issuer(), audience: "authenticated", requiredClaims: ["exp", "sub", "client_id", "session_id"] });
    return payload.role === "authenticated" ? t : null;
  } catch { return null; }
}

export class Tell extends Error {} // a problem the agent can fix; its words are sent as they are
export async function rpc(t: string | null, name: string, body: unknown) {
  const key = env("SUPABASE_ANON_KEY") || Object.values<string>(JSON.parse(env("SUPABASE_PUBLISHABLE_KEYS")))[0];
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: key, ...(t ? { authorization: `Bearer ${t}` } : {}), "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
  const text = await r.text(), out = text ? JSON.parse(text) : null;
  if (r.ok) return out;
  if (out?.code === "P0001" || out?.code === "42501") throw new Tell(`${out.message} ${/display name/.test(out.message) ? "The member does that at https://tiobehpio.com/methods.html." : /Retire/.test(out.message) ? "The member can retire one at https://tiobehpio.com/methods.html, or allow you to do it." : ""}`.trim());
  throw Error(`${name}: ${r.status} ${out?.code}`);
}

// deno-lint-ignore no-explicit-any
type Any = any;
const BET4: Record<string, string> = { big: "Big", small: "Small", ibet: "iBet Big", system: "System Big" };
const NOTE = "Scores use simulated money; nothing is bet. Draws are random, and no method on this site has beaten random picks. Always tell the member so.";
const describe = (game: Game, r: Any) => ({
  ...(r.code ? { own_formula: r.about || "The member changed its formula by hand." } : {}), ingredients: Object.fromEntries(Object.entries(r.weights).map(([k, w]) => [OWN[k] ?? nameOf(game, k), w])),
  ...(game === "toto" ? { own_numbers: r.own, avoid_numbers: r.avoid, bet: r.bet > 6 ? `System ${r.bet}, S$${totoCost(Array(r.bet).fill(0))}` : "Ordinary, S$1", ...(r.mix === "any" ? {} : { mix: r.mix }), ...(r.check === "none" ? {} : { check: nameOf("toto", `x+${r.check}`).replace("x with ", "") }) }
    : { own_digits: r.own, avoid_digits: r.avoid, bet: BET4[r.bet], ...(r.mix ? { mix: r.mix } : {}), ...(r.check ? { check: nameOf("4d", `x+${r.check}`).replace("x with ", "") } : {}) }),
});
/** The method's numbers for the next draw, by the same rule as the site; the next update saves the same ones. */
async function coming(id: GameId, rules: Any, birth: Any = null) {
  if (rules.code) return { note: id === "toto" ? "This method has its own formula. Its numbers show at https://tiobehpio.com/methods.html." : "A method with its own formula works on Singapore TOTO only for now." };
  const next = (await page(id)).next, P: Any = info(id).kind === "toto" ? Pick : Pick4D;
  if (!next) return { note: "The next draw's picks aren't ready yet." };
  if (Date.now() >= P.closes(next)) return { note: `The draw on ${next.date} has closed. Numbers for the one after it come once the result is in.` };
  const numbers = P.ticket(rules, next, birth);
  return numbers ? { draw: next.draw, date: next.date, numbers } : { note: `None of its ingredients has numbers for the draw on ${next.date}.` };
}
const HIDDEN = { note: "This method uses the member's 八字, so its numbers show only at https://tiobehpio.com/methods.html, unless the member lets you use their 八字." };
const ABROAD: Record<Game, GameId[]> = { "4d": ["magnum", "sportstoto", "damacai"], toto: ["star", "power", "supreme"] };
/** The member's pillars, if they let this agent use them. */
const birthOf = (t: string) => rpc(t, "agent_bazi", {}).catch((e) => { if (e instanceof Tell) return null; throw e; });

export async function mine(t: string, a: { game: Game }) {
  const list: Any[] = await rpc(t, "agent_methods", { p_game: a.game }), birth = list.some((m) => m.uses_bazi) ? await birthOf(t) : null;
  return {
    game: a.game, places_left: 3 - list.length,
    methods: await Promise.all(list.map(async (m) => {
      const hidden = m.uses_bazi && !birth, next = (id: GameId) => hidden ? HIDDEN : coming(id, m.rules, birth);
      return {
        id: m.id, name: m.name, ...describe(a.game, m.rules), record: { scored_draws: m.draws, wins: m.wins, net: `S$${m.net}` }, next: await next(a.game), ...(hidden ? {} : { last: m.last }),
        malaysia: Object.fromEntries(await Promise.all(ABROAD[a.game].map(async (id) => { const r = m.abroad[id]; return [id, { game: info(id).name, record: r ? { scored_draws: r.draws, wins: r.wins, net: `RM${r.net}` } : null, ...(hidden ? {} : { next: await next(id), last: r?.last ?? null }) }]; }))),
      };
    })),
    note: `${NOTE} S$ and RM are separate records; never add them. Malaysian games are for people aged 21 and over, and not for Muslims.`,
  };
}
export async function rename(t: string, a: { game: Game; id: number; new_name: string }) {
  await rpc(t, "agent_change_method", { p_game: a.game, p_id: a.id, p_name: a.new_name });
  return { renamed: true, id: a.id, name: a.new_name };
}
export async function retire(t: string, a: { game: Game; id: number; name: string }) {
  const m = (await rpc(t, "agent_methods", { p_game: a.game })).find((m: Any) => m.id === a.id);
  if (!m || m.name !== a.name) throw new Tell(`Method ${a.id} isn't called "${a.name}". Look at my_methods again and check with the member which one to retire.`);
  await rpc(t, "agent_change_method", { p_game: a.game, p_id: a.id, p_name: null });
  return { retired: true, name: m.name, note: "Its place is free for a new method. Its score can't be brought back." };
}

const NAME = z.string().min(3).max(40).describe("The method's name, 3 to 40 characters. Other members can't see it, but the site's owner and moderators can, so no personal details");
const MINE = Object.values(OWN);
const recipe = (g: Game) => z.array(z.object({ name: z.enum([...MINE, ...ingredients(g).map((k) => nameOf(g, k))] as [string, ...string[]]), strength: z.number().int().min(1).max(5) })).max(28).default([]).describe(`What the method goes by, each with a strength from 1 to 5. The ones that start with "Your 八字" use the member's own, and work only if they saved it and let you use it. 通关 bridges the two strongest elements that clash, when the member's traditional luck index is below 60; 调候 balances the season of birth; 病药 controls the most common element; 从旺 follows one that dominates; "Your 八字" alone supports a weak day master or drains a strong one`);
const weights = (g: Game, list: { name: string; strength: number }[]) => Object.fromEntries(list.map((i) => [Object.keys(OWN).find((k) => OWN[k] === i.name) ?? findMethod(g, ingredients(g), i.name)!, i.strength]));
const ball = z.number().int().min(1).max(49);
export const TotoMethod = z.object({
  name: NAME, ingredients: recipe("toto"),
  own_numbers: z.array(ball).max(6).default([]).describe("Up to 6 numbers of the member's own"), avoid_numbers: z.array(ball).max(18).default([]).describe("Up to 18 numbers never to pick"),
  bet_size: z.number().int().min(6).max(12).default(6).describe("6 for an ordinary S$1 bet, 7 to 12 for a System bet, which costs more"),
  mix: z.enum(["any", "odd_even", "low_high"]).default("any").describe("odd_even: half odd, half even. low_high: half from 1 to 24, half from 25 to 49"),
  check: z.enum(["none", "plum_blossom", "bazi_element"]).default("none").describe("A Chinese divination check that can swap numbers. bazi_element uses the draw's own pillars, not the member's"),
});
export const FourDMethod = z.object({
  name: NAME, ingredients: recipe("4d"),
  own_digits: z.string().regex(/^[0-9_]{4}$/).default("____").describe('Four places, with _ where the ingredients decide, such as "8__8"'),
  avoid_digits: z.string().regex(/^\d{0,5}$/).default("").describe('Up to 5 digits never to use, such as "4"'),
  bet: z.enum(["big", "small", "ibet", "system"]).default("big").describe("Big S$1, Small S$1, iBet Big S$1, or System Big, S$1 on every order of the digits"),
  mix: z.enum(["any", "odd_even", "low_high"]).default("any").describe("odd_even: two odd digits, two even. low_high: two digits from 0 to 4, two from 5 to 9"),
  check: z.enum(["none", "plum_blossom", "bazi_element"]).default("none").describe("A Chinese divination check: the number is the best one it accepts. bazi_element uses the draw's own pillars, not the member's"),
});
async function save(t: string, game: Game, name: string, rules: Any) {
  await rpc(t, "agent_save_method", { p_game: game, p_name: name, p_rules: rules });
  return { saved: true, game, name, ...describe(game, rules), next: await (async () => coming(game, rules, Object.keys(rules.weights).some((k) => OWN[k]) ? await birthOf(t) : null))().catch(() => null), note: `A saved method can't be edited, only renamed, or retired from 24 hours after it was saved. Its test on past draws shows on the member's methods page in a few minutes. It also plays the Malaysian ${game === "4d" ? "4D" : "Toto"} games. ${NOTE}` };
}
export const saveToto = (t: string, a: z.infer<typeof TotoMethod>) => {
  if (!a.ingredients.length && !a.own_numbers.length) throw new Tell("Add at least one ingredient or one number of the member's own.");
  const both = a.own_numbers.filter((n) => a.avoid_numbers.includes(n)); if (both.length) throw new Tell(`${both.join(", ")} can't be both the member's number and one to avoid.`);
  return save(t, "toto", a.name, { weights: weights("toto", a.ingredients), own: [...new Set(a.own_numbers)], avoid: [...new Set(a.avoid_numbers)], bet: a.bet_size, mix: a.mix, check: a.check });
};
export const save4D = (t: string, a: z.infer<typeof FourDMethod>) => {
  if (!a.ingredients.length && a.own_digits.includes("_")) throw new Tell("Add at least one ingredient, or fill in all four digits.");
  const both = [...a.avoid_digits].filter((d) => a.own_digits.includes(d)); if (both.length) throw new Tell(`${both.join(", ")} can't be both the member's digit and one to avoid.`);
  if (!a.own_digits.includes("_") && (a.mix !== "any" || a.check !== "none")) throw new Tell("With all four digits filled in, there's nothing left to balance or check. Leave a place open, or use mix any and check none.");
  if (a.mix !== "any") {
    const side = (d: string) => a.mix === "odd_even" ? +d % 2 === 1 : +d < 5, own = [...a.own_digits.replace(/_/g, "")].map(side), left = [..."0123456789"].filter((d) => !a.avoid_digits.includes(d)).map(side);
    for (const s of [true, false]) { const have = own.filter((x) => x === s).length; if (have > 2 || have < 2 && !left.includes(s)) throw new Tell("The own digits and the ones to avoid don't leave room for that balance."); }
  }
  return save(t, "4d", a.name, { weights: weights("4d", a.ingredients), own: a.own_digits, avoid: [...new Set(a.avoid_digits)].sort().join(""), bet: a.bet, ...(a.mix === "any" ? {} : { mix: a.mix }), ...(a.check === "none" ? {} : { check: a.check }) });
};
