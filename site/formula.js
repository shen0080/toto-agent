/* Runs a member's own formula in a closed space. The formula is written in a small part of JavaScript, but the browser never runs it: this file reads
   it and works out each step itself. So a formula knows only arithmetic, lists and the past draws handed to it. There is no way to name a page,
   a network, a login, a file or the clock, because no word for them exists here. Every step and every list is counted, so it can't run for ever or fill the memory.

     Formula.check(code)                       throws a readable error if it can't be read
     Formula.pick(code, {draws, next, balls, methods})  all balls, best first. draws: past draws, oldest first, as in time. next: the draw to pick for.
                                               methods: {name: that method's six numbers for this draw, or []}, the site's own methods as ingredients

   A formula defines score(n), and the numbers with the highest scores are picked. Equal scores are settled by an order fixed by the draw's number.
   Used by the page, by the test in formula-worker.js and by tests/test_formula.js. */
const Formula = (() => {
  const STEPS = 1000000, LIST = 20000, DEEP = 120, CODE = 6000;
  class Stop extends Error {}
  const no = (m, at) => { throw new Stop(at ? `Line ${at}: ${m}` : m); };

  // ---------- reading ----------
  const WORDS = new Set('const let var function return if else for of while do break continue new true false null undefined'.split(' '));
  const BANNED = new Set('class this import export async await yield try catch throw switch with eval delete typeof instanceof in void debugger super enum'.split(' '));
  const OPS = ['>>>', '===', '!==', '**=', '...', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '**', '<<', '>>', ...'+-*/%<>=!?:;,.(){}[]&|^~'];
  function tokens(s) {
    const out = []; let i = 0, line = 1, nl = false;
    while (i < s.length) {
      const c = s[i];
      if (c === '\n') { line++; nl = true; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (s.startsWith('//', i)) { while (i < s.length && s[i] !== '\n') i++; continue; }
      if (s.startsWith('/*', i)) { const e = s.indexOf('*/', i + 2); if (e < 0) no('a comment is not closed.', line); line += s.slice(i, e).split('\n').length - 1; i = e + 2; continue; }
      const add = (t, v, n) => { out.push({t, v, line, nl}); nl = false; i += n; };
      let m = /^(0x[\da-f]+|(\d+\.?\d*|\.\d+)(e[+-]?\d+)?)/i.exec(s.slice(i, i + 40));
      if (m) { add('num', Number(m[0]), m[0].length); continue; }
      m = /^[A-Za-z_$][\w$]*/.exec(s.slice(i, i + 80));
      if (m) { const w = m[0]; add(WORDS.has(w) ? 'word' : 'name', w, w.length); continue; }
      if (c === '"' || c === "'") { let j = i + 1, v = ''; while (s[j] !== c) { if (j >= s.length || s[j] === '\n') no('a piece of text is not closed.', line); if (s[j] === '\\') { j++; v += s[j] === 'n' ? '\n' : s[j]; } else v += s[j]; j++; } add('str', v, j + 1 - i); continue; }
      const op = OPS.find(o => s.startsWith(o, i)); if (!op) no(`"${c}" can't be used in a formula.`, line);
      add('op', op, op.length);
    }
    out.push({t: 'end', v: 'the end', line, nl: true}); return out;
  }
  const LEVEL = {'??': 1, '||': 2, '&&': 3, '|': 4, '^': 5, '&': 6, '==': 7, '!=': 7, '===': 7, '!==': 7, '<': 8, '>': 8, '<=': 8, '>=': 8, '<<': 9, '>>': 9, '>>>': 9, '+': 10, '-': 10, '*': 11, '/': 11, '%': 11, '**': 13};
  const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '**=']);
  function parse(s) {
    const T = tokens(s); let p = 0, deep = 0;
    const is = (v, k = 0) => T[p + k].v === v && T[p + k].t !== 'str', eat = v => is(v) && T[p++], need = v => eat(v) || no(`expected "${v}" but found "${T[p].v}".`, T[p].line);
    const name = () => { const t = T[p++]; if (t.t !== 'name') no(`"${t.v}" can't be a name.`, t.line); if (BANNED.has(t.v)) no(`"${t.v}" can't be used in a formula.`, t.line); return t.v; };
    const end = () => { if (!eat(';') && !is('}') && T[p].t !== 'end' && !T[p].nl) no(`didn't expect "${T[p].v}" here.`, T[p].line); };
    const nest = f => { if (++deep > 80) no('too many brackets inside each other.'); const r = f(); deep--; return r; };
    function pattern() {
      if (eat('[')) { const items = []; while (!eat(']')) { items.push(is(',') ? null : pattern()); if (!is(']')) need(','); } return {k: 'list', items}; }
      if (eat('{')) { const items = []; while (!eat('}')) { const key = name(); items.push([key, eat(':') ? pattern() : {k: 'id', name: key}]); if (!is('}')) need(','); } return {k: 'obj', items}; }
      return {k: 'id', name: name()};
    }
    function params() { const a = []; need('('); while (!eat(')')) { const t = pattern(); a.push([t, eat('=') ? expr() : null]); if (!is(')')) need(','); } return a; }
    function block() { need('{'); const b = []; while (!eat('}')) { if (T[p].t === 'end') no('a "}" is missing.', T[p].line); b.push(stmt()); } return {k: 'block', body: b.filter(Boolean)}; }
    function declare() { const kind = T[p++].v, list = []; do { const line = T[p].line, to = pattern(); list.push([to, eat('=') ? expr() : null, line]); } while (eat(',')); return {k: 'let', fixed: kind === 'const', list}; }
    const stmt = () => nest(() => {
      const t = T[p], line = t.line;
      if (t.t === 'name' && BANNED.has(t.v) && !is('.', 1)) no(`"${t.v}" can't be used in a formula.`, line);
      if (t.t !== 'str') switch (t.v) {
        case ';': p++; return null;
        case '{': return block();
        case 'const': case 'let': case 'var': { const d = declare(); end(); return d; }
        case 'function': { p++; const n = name(); return {k: 'fn', name: n, f: {k: 'func', params: params(), body: block()}}; }
        case 'return': { p++; const v = is(';') || is('}') || T[p].nl ? null : expr(); end(); return {k: 'return', v}; }
        case 'if': { p++; need('('); const c = comma(); need(')'); const a = stmt(), b = eat('else') ? stmt() : null; return {k: 'if', c, a, b}; }
        case 'while': { p++; need('('); const c = comma(); need(')'); return {k: 'for', c, body: stmt()}; }
        case 'do': { p++; const body = stmt(); need('while'); need('('); const c = comma(); need(')'); end(); return {k: 'for', c, body, once: true}; }
        case 'break': case 'continue': p++; end(); return {k: t.v};
        case 'for': {
          p++; need('('); let a = null;
          if (is('const') || is('let') || is('var')) { const from = p, kind = T[p++].v, to = pattern(); if (eat('of')) { const list = expr(); need(')'); return {k: 'of', to, fixed: kind === 'const', list, body: stmt(), line}; } p = from; a = declare(); }
          else if (!is(';')) a = {k: 'do', v: comma(), line};
          need(';'); const c = is(';') ? null : comma(); need(';'); const u = is(')') ? null : comma(); need(')');
          return {k: 'for', a, c, u, body: stmt()};
        }
      }
      const v = comma(); end(); return {k: 'do', v};
    });
    function comma() { let a = expr(); while (eat(',')) a = {k: 'seq', a, b: expr()}; return a; }
    function arrow() {                                        // is there an arrow function here?
      if (T[p].t === 'name' && is('=>', 1)) return true; if (!is('(')) return false;
      for (let i = p, n = 0; i < T.length; i++) { if (T[i].t === 'str') continue; if ('([{'.includes(T[i].v) && T[i].t === 'op') n++; if (')]}'.includes(T[i].v) && T[i].t === 'op' && !--n) return T[i + 1].v === '=>'; } return false;
    }
    const expr = () => nest(() => {
      if (arrow()) { const ps = is('(') ? params() : [[pattern(), null]]; need('=>'); return {k: 'func', params: ps, body: is('{') ? block() : {k: 'return', v: expr()}}; }
      const line = T[p].line, a = binary(0);
      if (eat('?')) { const b = expr(); need(':'); return {k: 'cond', c: a, a: b, b: expr()}; }
      if (T[p].t === 'op' && ASSIGN.has(T[p].v)) { const op = T[p++].v; if (a.k !== 'id' && a.k !== 'get') no("the left side of = can't be changed.", line); return {k: 'set', to: a, op: op.slice(0, -1), v: expr(), line}; }
      return a;
    });
    function binary(min) {
      let a = unary();
      while (T[p].t === 'op' && LEVEL[T[p].v] > min) { const {v: op, line} = T[p++], l = LEVEL[op]; a = {k: 'op', op, a, b: binary(op === '**' ? l - 1 : l), line}; }
      return a;
    }
    const unary = () => nest(() => {
      const t = T[p];
      if (t.t === 'op') {
        if ('!-+~'.includes(t.v)) { p++; return {k: 'un', op: t.v, a: unary()}; }
        if (t.v === '++' || t.v === '--') { p++; const a = unary(); if (a.k !== 'id' && a.k !== 'get') no("this can't be counted up or down.", t.line); return {k: 'set', to: a, op: t.v[0], v: {k: 'lit', v: 1}, line: t.line}; }
      }
      let a = tail();
      if ((is('++') || is('--')) && !T[p].nl) { if (a.k !== 'id' && a.k !== 'get') no("this can't be counted up or down.", t.line); a = {k: 'set', to: a, op: T[p++].v[0], v: {k: 'lit', v: 1}, line: t.line, old: true}; }
      return a;
    });
    function args() { const a = []; need('('); while (!eat(')')) { a.push(eat('...') ? {k: 'spread', v: expr()} : expr()); if (!is(')')) need(','); } return a; }
    function tail() {
      let a = atom();
      for (;;) {
        const line = T[p].line;
        if (eat('?.')) { if (is('(')) no('"?.(" can\'t be used in a formula.', line); a = {k: 'get', o: a, key: eat('[') ? close(comma()) : {k: 'lit', v: T[p++].v}, soft: true, line}; }
        else if (eat('.')) { if (!/name|word/.test(T[p].t)) no('a name is missing after the dot.', line); a = {k: 'get', o: a, key: {k: 'lit', v: T[p++].v}, line}; }
        else if (eat('[')) a = {k: 'get', o: a, key: close(comma()), line};
        else if (is('(')) a = {k: 'call', f: a, args: args(), line};
        else return a;
      }
    }
    const close = x => { need(']'); return x; };
    function atom() {
      const t = T[p++];
      if (t.t === 'num' || t.t === 'str') return {k: 'lit', v: t.v};
      if (t.t === 'name') { if (BANNED.has(t.v)) no(`"${t.v}" can't be used in a formula.`, t.line); return {k: 'id', name: t.v, line: t.line}; }
      switch (t.v) {
        case 'true': return {k: 'lit', v: true}; case 'false': return {k: 'lit', v: false}; case 'null': return {k: 'lit', v: null}; case 'undefined': return {k: 'lit', v: undefined};
        case '(': { const a = comma(); need(')'); return a; }
        case '[': { const items = []; while (!eat(']')) { items.push(eat('...') ? {k: 'spread', v: expr()} : expr()); if (!is(']')) need(','); } return {k: 'list', items}; }
        case '{': { const items = []; while (!eat('}')) { const k = T[p++]; let key; if (k.v === '[' && k.t === 'op') key = close(expr()); else if (k.t === 'op' || k.t === 'end') no(`didn't expect "${k.v}" here.`, k.line); else key = {k: 'lit', v: String(k.v)}; items.push([key, eat(':') ? expr() : k.t === 'name' ? {k: 'id', name: k.v, line: k.line} : no('a ":" is missing.', k.line)]); if (!is('}')) need(','); } return {k: 'obj', items}; }
        case 'function': { if (T[p].t === 'name') p++; return {k: 'func', params: params(), body: block()}; }
        case 'new': { const c = name(); return {k: 'call', f: {k: 'id', name: c, line: t.line}, args: is('(') ? args() : [], line: t.line, made: true}; }
      }
      no(`didn't expect "${t.v}" here.`, t.line);
    }
    const body = []; while (T[p].t !== 'end') { const x = stmt(); if (x) body.push(x); } return {k: 'block', body};
  }

  // ---------- running ----------
  let left = 0, depth = 0;
  const pay = (n = 1) => { if ((left -= n) < 0) no('this formula takes too many steps. Ask for a simpler one.'); };
  const sized = a => { if (a.length > LIST) no(`a list can hold ${LIST.toLocaleString('en')} items at most.`); pay(a.length); return a; };
  const text = s => { if (s.length > 2000) no('a piece of text is too long.'); return s; };
  const items = (v, line) => { if (Array.isArray(v)) return v; if (v instanceof Set || v instanceof Map) return [...v]; if (typeof v === 'string') return [...v]; return no(`expected a list but got ${said(v)}.`, line); };
  const said = v => v === null || v === undefined ? 'nothing' : Array.isArray(v) ? 'a list' : typeof v === 'function' ? 'a function' : typeof v === 'object' ? 'an object' : JSON.stringify(v);
  const plain = v => v === null || typeof v !== 'object' && typeof v !== 'function';
  const f1 = (f, line) => typeof f === 'function' ? f : no('a function is missing here.', line);
  const own = a => Object.isFrozen(a) ? a.slice() : a;                      // the past draws can't be changed, so sorting them gives a copy
  const each = k => (a, f) => { f1(f); sized(a); return a[k]((x, i) => f(x, i, a)); };
  const changes = k => (a, ...x) => { if (Object.isFrozen(a)) no("the past draws can't be changed."); pay(x.length); const r = a[k](...x); if (a.length > LIST) sized(a); return r; };
  const num = v => plain(v) ? Number(v) : no('only numbers and text can be turned into a number.');
  const join = a => { const out = []; for (const x of a) { pay(); if (Array.isArray(x)) { sized(x); for (const y of x) out.push(y); } else out.push(x); } return sized(out); };      // one level, counted before it is built
  const ARRAY = {
    ...Object.fromEntries(['map', 'filter', 'forEach', 'some', 'every', 'find', 'findIndex', 'findLast', 'findLastIndex'].map(k => [k, each(k)])),
    ...Object.fromEntries(['push', 'pop', 'shift', 'unshift'].map(k => [k, changes(k)])), splice: (a, i, n = 1, ...x) => { pay(a.length); return changes('splice')(a, num(i), num(n), ...x); },
    flatMap: (a, f) => join(sized(a).map((x, i) => f1(f)(x, i, a))), flat: a => join(a),
    reduce: (a, f, ...s) => { f1(f); sized(a); if (!a.length && !s.length) no('reduce needs a starting value for an empty list.'); return s.length ? a.reduce((t, x, i) => f(t, x, i, a), s[0]) : a.reduce((t, x, i) => f(t, x, i, a)); },
    sort: (a, f) => { sized(a); pay(a.length * 4); if (!f && !a.every(plain)) no('sort needs a function for this list.'); return f ? own(a).sort((x, y) => num(f1(f)(x, y))) : own(a).sort(); }, reverse: a => own(sized(a)).reverse(), fill: (a, v, ...r) => plain(v) || Array.isArray(v) ? sized(own(a)).fill(v, ...r.map(num)) : no("a list can't be filled with this."),
    slice: (a, ...x) => sized(a.slice(...x.map(num))), concat: (a, ...x) => join([a, ...x]), includes: (a, v) => { pay(a.length >> 3); return a.includes(v); }, indexOf: (a, v) => { pay(a.length >> 3); return a.indexOf(v); }, lastIndexOf: (a, v) => { pay(a.length >> 3); return a.lastIndexOf(v); },
    join: (a, s = ',') => { sized(a); if (!a.every(plain)) no('only numbers and text can be joined.'); return text(a.join(text(String(s)))); }, at: (a, i) => a.at(num(i)), keys: a => sized([...a.keys()]), entries: a => sized([...a.entries()]), values: a => sized([...a])
  };
  const STRING = {split: (s, by) => sized(s.split(String(by))), includes: (s, v) => s.includes(String(v)), indexOf: (s, v) => s.indexOf(String(v)), charCodeAt: (s, i) => s.charCodeAt(i), charAt: (s, i) => s.charAt(i), slice: (s, a, b) => s.slice(a, b), substring: (s, a, b) => s.substring(a, b),
    padStart: (s, n, c = ' ') => text(s.padStart(Math.min(n, 99), String(c))), startsWith: (s, v) => s.startsWith(String(v)), endsWith: (s, v) => s.endsWith(String(v)), toLowerCase: s => s.toLowerCase(), toUpperCase: s => s.toUpperCase(), trim: s => s.trim(), toString: s => s};
  const NUMBER = {toString: (n, b = 10) => n.toString(b), toFixed: (n, d = 0) => n.toFixed(d)};
  const SET = {has: (s, v) => s.has(v), add: (s, v) => { pay(); return s.size < LIST ? s.add(v) : no('a set is too big.'); }, delete: (s, v) => s.delete(v), forEach: (s, f) => { pay(s.size); s.forEach(x => f1(f)(x, x)); }, values: s => sized([...s]), keys: s => sized([...s.keys()]), entries: s => sized([...s.entries()])};
  const MAP = {...SET, get: (m, k) => m.get(k), set: (m, k, v) => { pay(); return m.size < LIST ? m.set(k, v) : no('a map is too big.'); }, forEach: (m, f) => { pay(m.size); m.forEach((v, k) => f1(f)(v, k)); }, values: m => sized([...m.values()])}; delete MAP.add;
  // A list handed over as text would be written out in full first, so text and numbers take only numbers and text.
  const simple = o => Object.fromEntries(Object.entries(o).map(([k, f]) => [k, (v, ...a) => a.every(plain) ? f(v, ...a) : no(`${k} needs numbers or text.`)]));
  const table = o => new Map(Object.entries(o)), METHODS = {list: table(ARRAY), text: table(simple(STRING)), number: table(simple(NUMBER)), set: table(SET), map: table(MAP)};
  const kind = v => Array.isArray(v) ? 'list' : typeof v === 'string' ? 'text' : typeof v === 'number' ? 'number' : v instanceof Set ? 'set' : v instanceof Map ? 'map' : null;
  const bag = o => Object.assign(Object.create(null), o);

  function read(o, k, line) {
    if (o === null || o === undefined) no(`can't read "${String(k)}" of nothing. There may be no such item.`, line);
    if (!plain(k)) no("a list or function can't be used as a name.", line);
    if (Array.isArray(o) || typeof o === 'string') { if (k === 'length') return o.length; const i = typeof k === 'number' ? k : /^\d+$/.test(k) ? +k : -1; return Number.isInteger(i) && i >= 0 ? o[i] : typeof k === 'string' ? no(METHODS[kind(o)].has(k) ? `"${k}" needs brackets after it.` : `"${k}" can't be used on ${said(o)}.`, line) : undefined; }
    if (o instanceof Set || o instanceof Map) return k === 'size' ? o.size : no(`"${String(k)}" can't be used here.`, line);
    if (typeof o === 'object' && Object.getPrototypeOf(o) === null) return o[k];
    return no(`"${String(k)}" can't be used on ${said(o)}.`, line);
  }
  function write(o, k, v, line) {
    if (!plain(k)) no("a list or function can't be used as a name.", line);
    if (o === null || typeof o !== 'object') no(`can't set "${String(k)}" on ${said(o)}.`, line);
    if (Object.isFrozen(o)) no("this is fixed and can't be changed.", line);
    if (Array.isArray(o)) { const i = Number(k); if (!Number.isInteger(i) || i < 0 || i >= LIST) no(`"${String(k)}" isn't a place in a list.`, line); if (i > o.length) pay(i - o.length); return o[i] = v; }
    if (Object.getPrototypeOf(o) !== null) no('this can\'t be changed.', line);
    return o[k] = v;
  }
  function math(op, a, b, line) {
    if (op !== '===' && op !== '!==' && op !== '==' && op !== '!=' && (!plain(a) || !plain(b))) no(`"${op}" needs numbers, but got ${said(plain(a) ? b : a)}.`, line);
    switch (op) {
      case '+': { const r = a + b; return typeof r === 'string' ? text(r) : r; } case '-': return a - b; case '*': return a * b; case '/': return a / b; case '%': return a % b; case '**': return a ** b;
      case '<': return a < b; case '>': return a > b; case '<=': return a <= b; case '>=': return a >= b; case '===': return a === b; case '!==': return a !== b;
      case '==': return plain(a) && plain(b) ? a == b : a === b; case '!=': return plain(a) && plain(b) ? a != b : a !== b;
      case '&': return a & b; case '|': return a | b; case '^': return a ^ b; case '<<': return a << b; case '>>': return a >> b; case '>>>': return a >>> b;
    }
  }
  const BREAK = {}, CONTINUE = {};                                          // what a statement hands back, or {v} for a return
  // Each piece becomes a function of the scope s = [up, value, value...]. names: where each name lives, so nothing is looked up by its text while running.
  function compile(ast, globals) {
    const scope = up => ({up, names: new Map(), n: 1});
    const add = (sc, name, fixed) => { if (sc.names.has(name)) return sc.names.get(name).i; const i = sc.n++; sc.names.set(name, {i, fixed}); return i; };
    const find = (sc, name, line) => { let up = 0; for (let c = sc; c; c = c.up, up++) { const x = c.names.get(name); if (x) return {up, ...x}; } return no(`"${name}" isn't something a formula knows.`, line); };
    const at = (s, up) => { while (up--) s = s[0]; return s; };
    const names = (t, out = []) => { if (!t) return out; if (t.k === 'id') out.push(t.name); else if (t.k === 'list') t.items.forEach(x => names(x, out)); else t.items.forEach(x => names(x[1], out)); return out; };
    function bind(t, sc, line) {                                            // (scope, value) => puts the value in its name or names
      if (t.k === 'id') { const i = sc.names.get(t.name).i; return (s, v) => { s[i] = v; }; }
      if (t.k === 'list') { const b = t.items.map(x => x && bind(x, sc, line)); return (s, v) => { const a = items(v, line); b.forEach((f, i) => f && f(s, a[i])); }; }
      const b = t.items.map(([k, x]) => [k, bind(x, sc, line)]); return (s, v) => b.forEach(([k, f]) => f(s, read(v, k, line)));
    }
    const list = (xs, sc) => { const fs = xs.map(x => x.k === 'spread' ? [ex(x.v, sc), x.v.line || 0] : ex(x, sc)); return s => { const out = []; for (const f of fs) if (typeof f === 'function') out.push(f(s)); else { const a = sized(items(f[0](s))); for (const x of a) out.push(x); } return out; }; };
    function func(x, sc) {
      const inner = scope(sc); for (const [t] of x.params) names(t).forEach(n => add(inner, n));
      const ps = x.params.map(([t, d]) => [bind(t, inner), d && ex(d, inner)]), body = st(x.body, inner);
      return s => (...a) => {
        pay(); if (++depth > DEEP) no('the formula calls itself too many times.');
        const me = [s]; ps.forEach(([b, d], i) => b(me, a[i] === undefined && d ? d(me) : a[i]));
        const r = body(me); depth--; return r ? r.v : undefined;
      };
    }
    function ex(x, sc) {
      switch (x.k) {
        case 'lit': { const v = x.v; return () => v; }
        case 'id': { const {up, i} = find(sc, x.name, x.line), n = x.name, l = x.line; return s => { pay(); let c = s, u = up; while (u--) c = c[0]; if (c[i] === undefined && !(i in c)) no(`"${n}" is used before it has a value.`, l); return c[i]; }; }
        case 'list': return (f => s => sized(f(s)))(list(x.items, sc));
        case 'obj': { const fs = x.items.map(([k, v]) => [ex(k, sc), ex(v, sc)]); return s => { pay(fs.length); const o = Object.create(null); for (const [k, v] of fs) write(o, k(s), v(s)); return o; }; }
        case 'func': return func(x, sc);
        case 'seq': { const a = ex(x.a, sc), b = ex(x.b, sc); return s => (a(s), b(s)); }
        case 'cond': { const c = ex(x.c, sc), a = ex(x.a, sc), b = ex(x.b, sc); return s => c(s) ? a(s) : b(s); }
        case 'un': { const a = ex(x.a, sc), op = x.op; return s => { const v = a(s); if (op === '!') return !v; if (!plain(v)) no(`"${op}" needs a number, but got ${said(v)}.`); return op === '-' ? -v : op === '+' ? +v : ~v; }; }
        case 'op': { const a = ex(x.a, sc), b = ex(x.b, sc), {op, line} = x; return op === '&&' ? s => a(s) && b(s) : op === '||' ? s => a(s) || b(s) : op === '??' ? s => a(s) ?? b(s) : s => { pay(); return math(op, a(s), b(s), line); }; }
        case 'get': { const o = ex(x.o, sc), k = ex(x.key, sc), {line, soft} = x; return s => { pay(); const v = o(s); return soft && (v === null || v === undefined) ? undefined : read(v, k(s), line); }; }
        case 'set': {
          const v = ex(x.v, sc), {op, old, line} = x;
          if (x.to.k === 'id') { const {up, i, fixed} = find(sc, x.to.name, line); if (fixed) no(`"${x.to.name}" can't be changed.`, line); return s => { pay(); const c = at(s, up), was = c[i], now = op ? math(op, was, v(s), line) : v(s); c[i] = now; return old ? was : now; }; }
          const o = ex(x.to.o, sc), k = ex(x.to.key, sc);
          return s => { pay(); const c = o(s), key = k(s); if (!op) return write(c, key, v(s), line); const was = read(c, key, line), now = math(op, was, v(s), line); write(c, key, now, line); return old ? was : now; };
        }
        case 'call': {
          const args = list(x.args, sc), {line} = x;
          if (x.f.k === 'get') {
            const o = ex(x.f.o, sc), k = ex(x.f.key, sc), soft = x.f.soft;
            return s => { pay(); const v = o(s); if (soft && (v === null || v === undefined)) return undefined; const key = k(s), t = kind(v), m = t && METHODS[t].get(key);
              if (m) return m(v, ...args(s)); if (t && typeof key !== 'number') no(`"${plain(key) ? key : 'this'}" can't be used on ${said(v)}.`, line); const f = read(v, key, line); if (typeof f !== 'function') no(`"${String(key)}" can't be used here.`, line); return f(...args(s)); };
          }
          const f = ex(x.f, sc), n = x.f.name; return s => { pay(); const v = f(s); if (typeof v !== 'function') no(`"${n || 'this'}" isn't a function.`, line); return v(...args(s)); };
        }
      }
      no('this can\'t be used in a formula.', x.line);
    }
    function st(x, sc) {
      switch (x.k) {
        case 'block': {
          const me = scope(sc);
          for (const b of x.body) if (b.k === 'let') b.list.forEach(([t]) => names(t).forEach(n => { if (me.names.has(n)) no(`"${n}" is named twice.`); add(me, n, b.fixed); })); else if (b.k === 'fn') add(me, b.name);
          const early = x.body.filter(b => b.k === 'fn').map(b => [me.names.get(b.name).i, func(b.f, me)]), fs = x.body.filter(b => b.k !== 'fn').map(b => st(b, me));
          return s => { const c = [s]; for (const [i, f] of early) c[i] = f(c); for (let i = 0; i < fs.length; i++) { const r = fs[i](c); if (r) return r; } };
        }
        case 'let': { const ds = x.list.map(([t, v, line]) => [bind(t, sc, line), v && ex(v, sc)]); return s => { for (const [b, v] of ds) b(s, v ? v(s) : undefined); }; }
        case 'fn': return () => {};
        case 'do': { const v = ex(x.v, sc); return s => { v(s); }; }
        case 'return': { const v = x.v && ex(x.v, sc); return s => ({v: v ? v(s) : undefined}); }
        case 'if': { const c = ex(x.c, sc), a = x.a ? st(x.a, sc) : () => {}, b = x.b && st(x.b, sc); return s => c(s) ? a(s) : b ? b(s) : undefined; }
        case 'break': return () => BREAK;
        case 'continue': return () => CONTINUE;
        case 'of': {
          const me = scope(sc); names(x.to).forEach(n => add(me, n, x.fixed)); const b = bind(x.to, me, x.line), l = ex(x.list, sc), body = x.body ? st(x.body, me) : () => {}, line = x.line;
          return s => { for (const v of items(l(s), line)) { pay(); const c = [s]; b(c, v); const r = body(c); if (r === BREAK) break; if (r && r !== CONTINUE) return r; } };
        }
        case 'for': {
          const me = scope(sc); if (x.a?.k === 'let') x.a.list.forEach(([t]) => names(t).forEach(n => add(me, n)));
          const a = x.a && st(x.a, me), c = x.c && ex(x.c, me), u = x.u && ex(x.u, me), body = x.body ? st(x.body, me) : () => {}, once = x.once;
          return s => { let e = [s]; if (a) a(e); let first = once; while (first || !c || c(e)) { first = false; pay(); const r = body(e); if (r === BREAK) break; if (r && r !== CONTINUE) return r; e = e.slice(); if (u) u(e); } };      // a copy each time round, so a function made in the loop keeps its own count
        }
      }
      no('this can\'t be used in a formula.');
    }
    // The program sits in a scope of its own inside the one that holds the words below, and its last act is to hand back score.
    const top = scope(null); for (const g of Object.keys(globals)) add(top, g, true);
    if (!ast.body.some(b => b.k === 'fn' && b.name === 'score' || b.k === 'let' && b.list.some(([t]) => t.name === 'score'))) no('a formula needs a function named score.');
    const run = st({k: 'block', body: [...ast.body.filter(b => b.k !== 'return'), {k: 'return', v: {k: 'id', name: 'score'}}]}, top);
    return values => { const s = [null]; for (const [n, {i}] of top.names) s[i] = values[n]; return run(s).v; };
  }

  // ---------- what a formula can use ----------
  const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const MATH = bag({PI: Math.PI, E: Math.E, SQRT2: Math.SQRT2, LN2: Math.LN2});
  for (const k of 'abs floor ceil round trunc sign sqrt cbrt sin cos tan asin acos atan atan2 exp log log2 log10 pow hypot min max'.split(' ')) MATH[k] = (...a) => { pay(a.length); return a.every(plain) ? Math[k](...a) : no(`Math.${k} needs numbers.`); };
  const make = n => n < 0 || n % 1 || n > LIST ? no('a list needs a whole number of places.') : sized(Array(n).fill(undefined));
  const listOf = (...a) => a.length === 1 && typeof a[0] === 'number' ? make(a[0]) : a;
  const LISTS = bag({from: (v, f) => { const a = v && typeof v === 'object' && Object.getPrototypeOf(v) === null ? make(num(v.length)) : sized([...items(v)]); return f ? a.map((x, i) => f1(f)(x, i)) : a; }, isArray: v => Array.isArray(v), of: (...a) => a});
  const keys = o => { if (o === null || typeof o !== 'object') no('expected an object.'); const k = Object.keys(o); return sized(k); };
  const BASE = {Math: MATH, Array: listOf, Number: num, String: v => plain(v) ? text(String(v)) : no('only numbers can be turned into text.'), parseInt: (v, b) => parseInt(num(v) === num(v) ? num(v) : String(v), b), parseFloat: v => parseFloat(String(num(v))), Boolean: v => !!v, isNaN: v => isNaN(num(v)), Infinity, NaN,
    Set: v => new Set(v === undefined || v === null ? [] : sized(items(v))), Map: v => new Map(v === undefined || v === null ? [] : sized(items(v)).map(p => items(p))), Object: bag({keys, values: o => keys(o).map(k => o[k]), entries: o => keys(o).map(k => [k, o[k]])})};
  for (const o of [MATH, LISTS, BASE.Object]) Object.freeze(o);
  const GLOBALS = {...BASE, draws: 0, last: 0, next: 0, balls: 0, random: 0, count: 0, gap: 0, moon: 0, method: 0};
  // Array.from, Number.isInteger and the like are words of their own here, since functions have no parts a formula can reach.
  const DOTTED = {Array: LISTS, Number: bag({isInteger: v => Number.isInteger(v), isFinite: v => Number.isFinite(v), parseInt: BASE.parseInt, parseFloat: BASE.parseFloat, MAX_SAFE_INTEGER: 2 ** 53 - 1, EPSILON: Number.EPSILON}), String: bag({fromCharCode: n => String.fromCharCode(num(n))})};
  const rename = x => { if (!x || typeof x !== 'object') return; if (x.k === 'get' && x.o.k === 'id' && DOTTED[x.o.name]) x.o = {...x.o, name: x.o.name + '.'}; else if (x.k === 'get' && x.o.k === 'id' && x.o.name === 'Math' && x.key.v === 'random') { x.k = 'id'; x.name = 'random'; } for (const k in x) if (k !== 'line') rename(x[k]); };
  for (const k in DOTTED) GLOBALS[k + '.'] = Object.freeze(DOTTED[k]);
  const memo = new Map();
  function ready(code) {
    if (typeof code !== 'string' || !code.trim()) no('the formula is empty.'); if (code.length > CODE) no(`the formula is too long. ${CODE.toLocaleString('en')} characters is the most.`);
    if (!memo.has(code)) { const ast = parse(code); rename(ast); if (memo.size > 20) memo.clear(); memo.set(code, compile(ast, GLOBALS)); } return memo.get(code);
  }
  /* Ready-made answers, so a formula needn't work them out: count(n, k) is how often ball n came in the latest k draws (all without k), gap(n) how many draws
     ago it last came (0: in the last draw), and moon(x) the Moon's age on the day of a draw, from 0 (new) through 0.5 (full) to 1. method(name) is the six numbers one of the site's own methods picks for the coming draw, an empty list if it has none. */
  const helpers = (draws, balls, methods) => {
    let seen = null;                                       // {ball: the places of its draws, oldest first}, made when first asked for
    const where = n => { if (!seen) { pay(draws.length); seen = Array.from({length: balls + 1}, () => []); draws.forEach((d, i) => { for (const x of d.numbers) seen[x]?.push(i); }); } return seen[num(n)] || []; };
    return {method: k => { pay(6); return typeof k === 'string' && Object.hasOwn(methods, k) ? Object.freeze(methods[k].slice()) : no(`${said(k)} isn't one of this site's methods.`); },
      count: (n, k) => { const w = where(n), from = k === undefined ? 0 : draws.length - num(k); pay(); if (from <= 0) return w.length; let c = 0; for (let i = w.length - 1; i >= 0 && w[i] >= from; i--) c++; pay(c); return c; },
      gap: n => { pay(); const w = where(n); return draws.length - 1 - (w.length ? w.at(-1) : -1); }, moon: x => { const d = x && typeof x === 'object' ? num(read(x, 'days')) : num(x); return (((d + .4 - 5.76) % 29.530588 + 29.530588) % 29.530588) / 29.530588; }};
  };
  const sweep = e => { if (e instanceof Stop) throw e; throw new Stop(e instanceof RangeError ? 'the formula is too deep or uses a number out of range.' : 'the formula could not be worked out.'); };
  /** Every ball with its score, best first. ties: the balls in the order that settles equal scores, the draw's own one (parts.ties in data.json). */
  function rank(code, {draws, next, balls = 49, methods = {}, ties: order}) {
    try {
      const go = ready(code); left = STEPS; depth = 0;
      const roll = mulberry(next.draw), score = go({...GLOBALS, draws, last: draws.at(-1), next, balls, random: () => { pay(); return roll(); }, ...helpers(draws, balls, methods)}); if (typeof score !== 'function') no('score has to be a function.');
      const roll2 = mulberry(next.draw ^ 0x5bd1e995), ties = order ? n => order.indexOf(n) : roll2, out = [];
      for (let n = 1; n <= balls; n++) { const v = score(n), x = v === true ? 1 : v === false || v === null || v === undefined ? 0 : v; if (typeof x !== 'number' || x !== x) no(`score(${n}) gave ${x !== x ? 'something that is not a number' : said(v)}. It has to give a number.`); out.push([n, x, ties(n)]); }
      return out.sort((a, b) => (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0) || a[2] - b[2]);
    } catch (e) { return sweep(e); }
  }
  const pick = (code, at) => rank(code, at).map(x => x[0]);
  const check = code => { try { ready(code); } catch (e) { sweep(e); } };
  /** Past draws as the formula sees them, from rows [draw, 'YYYY-MM-DD', six numbers, additional], oldest first. Frozen, so a formula can't change them. */
  const day = (draw, date) => { const [y, m, d] = date.split('-').map(Number); return {draw, year: y, month: m, day: d, days: Date.UTC(y, m - 1, d) / 864e5 - 10957, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7}; };
  const past = rows => rows.map(([draw, date, numbers, extra]) => Object.freeze(bag({...day(draw, date), numbers: Object.freeze([...numbers].sort((a, b) => a - b)), extra})));
  const coming = (draw, date) => Object.freeze(bag(day(draw, date)));
  /** A method made from the site's ingredients, as a formula. rules: {weights: {name: strength}, own: [numbers]}. */
  const from = r => `// Each ingredient gives its strength in votes to its six numbers\nconst ingredients = [\n${Object.entries(r.weights).map(([k, w]) => `  [method("${k}"), ${w}]`).join(',\n')}\n];\n${r.own.length ? `const mine = [${r.own.join(', ')}];\n` : ''}function score(n) {\n  let votes = ${r.own.length ? 'mine.includes(n) ? 5 : 0' : '0'};\n  for (const [numbers, strength] of ingredients) if (numbers.includes(n)) votes += strength;\n  return votes;\n}`;
  return {check, rank, pick, past, coming, from, Stop};
})();
if (typeof module !== 'undefined') module.exports = Formula;
