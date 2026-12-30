// What an agent can do for a logged-in member: see their methods and save a new one. The database checks who is asking and every setting
// again (migration agents). Nothing here can change or retire a method, or touch the 八字, the forum or the account.
import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.2.3";
import { z } from "npm:zod@4.6.7";
import { page } from "./games.ts";
import { findMethod, type Game, ingredients, nameOf } from "./names.ts";
import { Pick, Pick4D } from "./pick.js";
import { totoCost } from "./rules.ts";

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
  if (out?.code === "P0001" || out?.code === "42501") throw new Tell(`${out.message} ${/display name/.test(out.message) ? "The member does that at https://tiobehpio.com/methods.html." : /Retire/.test(out.message) ? "The member can retire one at https://tiobehpio.com/methods.html." : ""}`.trim());
  throw Error(`${name}: ${r.status} ${out?.code}`);
}

// deno-lint-ignore no-explicit-any
type Any = any;
const BET4: Record<string, string> = { big: "Big", small: "Small", ibet: "iBet Big", system: "System Big" };
const NOTE = "Scores use simulated money; nothing is bet. Draws are random, and no method on this site has beaten random picks. Always tell the member so.";
const describe = (game: Game, r: Any) => ({
  ingredients: Object.fromEntries(Object.entries(r.weights).map(([k, w]) => [k === "my_bazi" ? "Your 八字" : nameOf(game, k), w])),
  ...(game === "toto" ? { own_numbers: r.own, avoid_numbers: r.avoid, bet: r.bet > 6 ? `System ${r.bet}, S$${totoCost(Array(r.bet).fill(0))}` : "Ordinary, S$1", ...(r.mix === "any" ? {} : { mix: r.mix }), ...(r.check === "none" ? {} : { check: nameOf("toto", `x+${r.check}`).replace("x with ", "") }) }
    : { own_digits: r.own, avoid_digits: r.avoid, bet: BET4[r.bet] }),
});
/** The method's numbers for the next draw, by the same rule as the site; the next update saves the same ones. */
async function coming(game: Game, rules: Any) {
  const next = (await page(game)).next, P: Any = game === "toto" ? Pick : Pick4D;
  if (Date.now() >= P.closes(next)) return { note: `Draw ${next.draw} has closed. Numbers for the draw after it come once the result is in.` };
  const numbers = P.ticket(rules, next, null);
  return numbers ? { draw: next.draw, date: next.date, numbers } : { note: `None of its ingredients has numbers for draw ${next.draw}.` };
}

export async function mine(t: string, a: { game: Game }) {
  const list: Any[] = await rpc(t, "agent_methods", { p_game: a.game });
  return {
    game: a.game, places_left: 3 - list.length,
    methods: await Promise.all(list.map(async (m) => ({
      name: m.name, ...describe(a.game, m.rules), record: { scored_draws: m.draws, wins: m.wins, net: m.net },
      ...(m.uses_bazi ? { next: { note: "This method uses the member's 八字, so its numbers show only at https://tiobehpio.com/methods.html." } } : { next: await coming(a.game, m.rules), last: m.last }),
    }))),
    note: NOTE,
  };
}

const NAME = z.string().min(3).max(40).describe("The method's name, 3 to 40 characters. Other members can see it if it reaches the top 3, so no personal details");
const recipe = (g: Game) => z.array(z.object({ name: z.enum(ingredients(g).map((k) => nameOf(g, k)) as [string, ...string[]]), strength: z.number().int().min(1).max(5) })).max(24).default([]).describe("What the method goes by, each with a strength from 1 to 5");
const weights = (g: Game, list: { name: string; strength: number }[]) => Object.fromEntries(list.map((i) => [findMethod(g, ingredients(g), i.name)!, i.strength]));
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
});
async function save(t: string, game: Game, name: string, rules: Any) {
  await rpc(t, "agent_save_method", { p_game: game, p_name: name, p_rules: rules });
  return { saved: true, game, name, ...describe(game, rules), next: await coming(game, rules).catch(() => null), note: `A saved method can't be edited, only renamed or retired by the member at https://tiobehpio.com/methods.html. ${NOTE}` };
}
export const saveToto = (t: string, a: z.infer<typeof TotoMethod>) => {
  if (!a.ingredients.length && !a.own_numbers.length) throw new Tell("Add at least one ingredient or one number of the member's own.");
  const both = a.own_numbers.filter((n) => a.avoid_numbers.includes(n)); if (both.length) throw new Tell(`${both.join(", ")} can't be both the member's number and one to avoid.`);
  return save(t, "toto", a.name, { weights: weights("toto", a.ingredients), own: [...new Set(a.own_numbers)], avoid: [...new Set(a.avoid_numbers)], bet: a.bet_size, mix: a.mix, check: a.check });
};
export const save4D = (t: string, a: z.infer<typeof FourDMethod>) => {
  if (!a.ingredients.length && a.own_digits.includes("_")) throw new Tell("Add at least one ingredient, or fill in all four digits.");
  const both = [...a.avoid_digits].filter((d) => a.own_digits.includes(d)); if (both.length) throw new Tell(`${both.join(", ")} can't be both the member's digit and one to avoid.`);
  return save(t, "4d", a.name, { weights: weights("4d", a.ingredients), own: a.own_digits, avoid: [...new Set(a.avoid_digits)].sort().join(""), bet: a.bet });
};
