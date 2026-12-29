// What a set of numbers wins. The same rules as agent/money_score.py and fourd/bets.py; tests/mcp_test.ts compares them.
export const FIXED: Record<number, number> = { 5: 50, 6: 25, 7: 10 }; // S$ for each winning share; groups 1 to 4 change every draw
const GROUP: Record<string, number> = { "6": 1, "5+": 2, "5": 3, "4+": 4, "4": 5, "3+": 6, "3": 7 };
const comb = (n: number, k: number) => { let c = 1; for (let i = 0; i < k; i++) c = c * (n - i) / (i + 1); return k < 0 || k > n ? 0 : Math.round(c); };

/** How many of a bet's six-number combinations win each prize group. 6 numbers, or 7 to 12 for a System bet. */
export function totoGroups(numbers: number[], win: number[], extra: number): Record<number, number> {
  const matches = numbers.filter((n) => win.includes(n)).length, a = numbers.includes(extra) ? 1 : 0, other = numbers.length - matches - a;
  const out: Record<number, number> = {};
  for (let k = 3; k <= 6; k++) for (let x = 0; x <= a; x++) {
    const n = comb(matches, k) * comb(other, 6 - k - x), g = GROUP[k + (x ? "+" : "")];
    if (n) out[g] = (out[g] ?? 0) + n;
  }
  return out;
}
export const totoCost = (numbers: number[]) => comb(numbers.length, 6);

export type Result4D = { first: string; second: string; third: string; starter: string[]; consolation: string[] };
export const TIERS = ["first", "second", "third", "starter", "consolation"] as const;
const BIG = [2000, 1000, 490, 250, 60], SMALL = [3000, 2000, 800, 0, 0];
const IBET: Record<number, number[]> = { 24: [83, 41, 20, 10, 3], 12: [166, 83, 40, 20, 6], 6: [335, 168, 85, 41, 10], 4: [500, 250, 127, 62, 15] };

export function orders(number: string): string[] {
  if (number.length < 2) return [number];
  return [...new Set([...number].flatMap((d, i) => orders(number.slice(0, i) + number.slice(i + 1)).map((r) => d + r)))];
}

/** Cost and prize of each kind of 4D bet, for S$1 on the number (System Big is S$1 on every order). */
export function bets4D(number: string, r: Result4D) {
  const all = orders(number), one = all.length === 1;
  const hits = (covered: string[]) => TIERS.map((t) => [r[t]].flat().filter((n) => covered.includes(n)).length);
  const pay = (covered: string[], pays: number[]) => hits(covered).reduce((s, h, i) => s + h * pays[i], 0);
  return {
    exact: hits([number]), any_order: hits(all),
    bets: {
      big: { cost: 1, prize: pay([number], BIG) }, small: { cost: 1, prize: pay([number], SMALL) },
      ibet_big: { cost: 1, prize: pay(all, one ? BIG : IBET[all.length]) }, system_big: { cost: all.length, prize: pay(all, BIG) },
    },
  };
}
