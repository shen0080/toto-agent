// The site's scripts hang what they make on `window`, which a server doesn't have. site.ts lends them one while they load.
// deno-lint-ignore no-explicit-any
const g = globalThis as any;
export const had = "window" in g;
if (!had) g.window = g;
