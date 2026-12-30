// The site's own scripts, so that an agent gets the same numbers, prizes and readings as the pages do. The order matters: window.ts first.
import { had } from "./window.ts";
import "../../../site/bazi.js";
import "../../../site/pick.js";
import "../../../site/pick4d.js";
import "../../../site/prizes.js";
import "../../../site/gut-luck.js";

// deno-lint-ignore no-explicit-any
const g = globalThis as any, from = had ? g.window : g;
export const { Bazi, Pick, Pick4D } = from, { Prizes, GutLuck } = g;
if (!had) delete g.window; // so that no library takes this for a browser
