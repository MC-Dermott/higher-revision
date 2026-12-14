/* A small spreadsheet: Excel-style formulas, fill down, Goal Seek and marking. No page code here,
   so tests/test_sheets.js can run it in node. */
(function () {
  "use strict";

  class SheetError extends Error {
    constructor(code) { super(code); this.code = code; }
  }
  const fail = code => { throw new SheetError(code); };

  const colNumber = letters => [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
  const colName = n => { let s = ""; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
  const splitRef = ref => { const m = /^([A-Z]+)(\d+)$/.exec(ref); return {col: colNumber(m[1]), row: +m[2]}; };

  // ------------------------------------------------------------------ formulas
  const TOKEN = /\s*(?:("(?:[^"]|"")*")|(\$?[A-Za-z]{1,2}\$?\d+)(?![A-Za-z0-9_(])|([A-Za-z][A-Za-z.]*)|(\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+)|(<>|<=|>=|[-+*/^&=<>(),:%;]))/y;

  function tokens(text) {
    const out = [];
    TOKEN.lastIndex = 0;
    while (TOKEN.lastIndex < text.length) {
      if (/^\s*$/.test(text.slice(TOKEN.lastIndex))) break;
      const m = TOKEN.exec(text);
      if (!m) fail("#ERROR!");
      if (m[1]) out.push({t: "str", v: m[1].slice(1, -1).replace(/""/g, '"')});
      else if (m[2]) out.push({t: "ref", v: m[2].toUpperCase().replace(/\$/g, "")});
      else if (m[3]) out.push({t: "name", v: m[3].toUpperCase()});
      else if (m[4]) out.push({t: "num", v: +m[4]});
      else out.push({t: "op", v: m[5]});
    }
    return out;
  }

  /* "=..." to a tree. Precedence as in Excel: minus sign, %, ^, * /, + -, &, comparisons. */
  function parse(formula) {
    const list = tokens(formula.replace(/^\s*=/, ""));
    let i = 0;
    const peek = v => list[i] && list[i].t === "op" && list[i].v === v;
    const eat = v => peek(v) ? (i++, true) : false;
    const level = (ops, next) => () => {
      let left = next();
      while (list[i] && list[i].t === "op" && ops.includes(list[i].v)) left = {op: list[i++].v, a: left, b: next()};
      return left;
    };
    const atom = () => {
      const k = list[i++];
      if (!k) fail("#ERROR!");
      if (k.t === "num" || k.t === "str") return {v: k.v};
      if (k.t === "ref") {
        if (!eat(":")) return {ref: k.v};
        const end = list[i++];
        if (!end || end.t !== "ref") fail("#ERROR!");
        return {range: [k.v, end.v]};
      }
      if (k.t === "name") {
        if (k.v === "TRUE" || k.v === "FALSE") return {v: k.v === "TRUE"};
        if (!FUNCTIONS[k.v] && k.v !== "IF") fail("#NAME?");
        if (!eat("(")) fail("#NAME?");
        const args = [];
        if (!eat(")")) {
          do args.push(expression()); while (eat(",") || eat(";"));
          if (!eat(")")) fail("#ERROR!");
        }
        return {fn: k.v, args};
      }
      if (k.v === "(") {
        const inside = expression();
        if (!eat(")")) fail("#ERROR!");
        return inside;
      }
      return fail("#ERROR!");
    };
    const signed = () => eat("-") ? {neg: signed()} : eat("+") ? signed() : atom();
    const percent = () => { let v = signed(); while (eat("%")) v = {op: "/", a: v, b: {v: 100}}; return v; };
    const power = level(["^"], percent);
    const product = level(["*", "/"], power);
    const sum = level(["+", "-"], product);
    const join = level(["&"], sum);
    const expression = level(["=", "<>", "<", ">", "<=", ">="], join);
    const tree = expression();
    if (i < list.length) fail("#ERROR!");
    return tree;
  }

  // Excel's ROUND: 15 significant figures first, then halves away from zero
  function excelRound(x, places) {
    const scaled = Number((Math.abs(x) * Math.pow(10, places)).toPrecision(15));
    return Math.sign(x) * Math.round(scaled) / Math.pow(10, places);
  }

  const num = v => {
    if (Array.isArray(v)) fail("#VALUE!");
    if (v === null || v === "") return 0;
    const n = Number(v);
    if (Number.isNaN(n)) fail("#VALUE!");
    return n;
  };
  const numbers = args => args.flatMap(a => Array.isArray(a) ? a.filter(v => typeof v === "number") : [num(a)]);
  const median = list => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const mean = list => list.length ? list.reduce((t, v) => t + v, 0) / list.length : fail("#DIV/0!");

  const FUNCTIONS = {
    SUM: a => numbers(a).reduce((t, v) => t + v, 0),
    MIN: a => { const n = numbers(a); return n.length ? Math.min(...n) : 0; },
    MAX: a => { const n = numbers(a); return n.length ? Math.max(...n) : 0; },
    ROUND: a => excelRound(num(a[0]), num(a[1])),
    ROUNDUP: a => { const f = Math.pow(10, num(a[1])), x = num(a[0]); return Math.sign(x) * Math.ceil(Number((Math.abs(x) * f).toPrecision(15))) / f; },
    ROUNDDOWN: a => { const f = Math.pow(10, num(a[1])), x = num(a[0]); return Math.sign(x) * Math.floor(Number((Math.abs(x) * f).toPrecision(15))) / f; },
    INT: a => Math.floor(num(a[0])),
    ABS: a => Math.abs(num(a[0])),
    AVERAGE: a => mean(numbers(a)),
    MEDIAN: a => { const n = numbers(a); return n.length ? median(n) : fail("#VALUE!"); },
    STDEV: a => { const n = numbers(a); if (n.length < 2) fail("#DIV/0!"); const m = mean(n); return Math.sqrt(n.reduce((t, v) => t + (v - m) ** 2, 0) / (n.length - 1)); },
    AND: a => a.every(v => !!num(v)),
    OR: a => a.some(v => !!num(v)),
    COUNT: a => a.flat().filter(v => typeof v === "number").length,
    COUNTIF: a => {
      const m = /^(<>|<=|>=|=|<|>)?(.*)$/.exec(String(a[1])), op = m[1] || "=", want = m[2];
      return [].concat(a[0]).filter(v => {
        if (v === null) return false;
        const n = want !== "" && !Number.isNaN(Number(want));
        const x = n ? v : String(v).toLowerCase(), y = n ? Number(want) : want.toLowerCase();
        if (n && typeof x !== "number") return op === "<>";
        return op === "=" ? x === y : op === "<>" ? x !== y : op === "<" ? x < y : op === ">" ? x > y : op === "<=" ? x <= y : x >= y;
      }).length;
    },
  };

  function run(node, read) {
    if ("v" in node) return node.v;
    if (node.ref) return read(node.ref);
    if (node.range) {
      const [a, b] = node.range.map(splitRef), out = [];
      for (let r = Math.min(a.row, b.row); r <= Math.max(a.row, b.row); r++)
        for (let c = Math.min(a.col, b.col); c <= Math.max(a.col, b.col); c++) out.push(read(colName(c) + r));
      return out;
    }
    if (node.neg) return -num(run(node.neg, read));
    if (node.fn === "IF") {
      const test = num(run(node.args[0], read));
      const branch = node.args[test ? 1 : 2];
      return branch ? run(branch, read) : false;
    }
    if (node.fn) return FUNCTIONS[node.fn](node.args.map(a => run(a, read)));
    const x = run(node.a, read), y = run(node.b, read);
    if (node.op === "&") return String(x ?? "") + String(y ?? "");
    if (node.op === "=") return num(x) === num(y);
    if (node.op === "<>") return num(x) !== num(y);
    const a = num(x), b = num(y);
    const out = node.op === "+" ? a + b : node.op === "-" ? a - b : node.op === "*" ? a * b
      : node.op === "/" ? (b === 0 ? fail("#DIV/0!") : a / b) : node.op === "^" ? Math.pow(a, b)
      : node.op === "<" ? a < b : node.op === ">" ? a > b : node.op === "<=" ? a <= b : a >= b;
    if (typeof out === "number" && !Number.isFinite(out)) fail("#NUM!");
    return out;
  }

  const parsed = new Map();
  const tree = formula => { if (!parsed.has(formula)) parsed.set(formula, parse(formula)); return parsed.get(formula); };

  /* What was typed into a cell, as a value: numbers may have £, commas or %. */
  function literal(raw) {
    if (typeof raw !== "string") return raw ?? null;
    const t = raw.trim();
    if (t === "") return null;
    const n = /^(-)?\s*£?\s*(-)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)\s*(%)?$/.exec(t);
    if (!n) return t;
    const v = +n[3].replace(/,/g, "") / (n[4] ? 100 : 1);
    return n[1] || n[2] ? -v : v;
  }

  /* cells: {ref: what is in it (number, text or "=formula")}. Returns {value(ref), values}. An
     error is a value of the form {error: "#..."}. */
  function compute(cells) {
    const done = new Map(), busy = new Set();
    let depth = 0;
    function read(ref) {
      const v = value(ref);
      if (v && v.error) fail(v.error);
      return v;
    }
    function value(ref) {
      if (done.has(ref)) return done.get(ref);
      const raw = cells[ref];
      if (typeof raw !== "string" || raw[0] !== "=") return literal(raw);
      if (busy.has(ref)) return {error: "#CIRC!"};
      if (depth > 3000) return {error: "#NUM!"};
      busy.add(ref);
      depth++;
      let v;
      try {
        v = run(tree(raw), read);
        if (Array.isArray(v)) v = {error: "#VALUE!"};
        else if (v === null) v = 0;            // as in Excel, a formula on an empty cell shows 0
      } catch (e) {
        v = {error: e.code || "#ERROR!"};
      }
      busy.delete(ref);
      depth--;
      done.set(ref, v);
      return v;
    }
    // top to bottom first, so long schedules never recurse deeply
    Object.keys(cells).sort((a, b) => splitRef(a).row - splitRef(b).row).forEach(value);
    return {value};
  }

  /* A formula copied `rows` down and `cols` across: references without $ move with it. */
  function shift(raw, rows, cols) {
    if (typeof raw !== "string" || raw[0] !== "=") return raw;
    return raw.replace(/"[^"]*"|(\$?)\b([A-Za-z]{1,2})(\$?)(\d+)\b(?!\s*\()/g, (all, fixCol, col, fixRow, row) => {
      if (col === undefined) return all;
      const c = fixCol ? col.toUpperCase() : colName(colNumber(col.toUpperCase()) + cols);
      const r = fixRow ? +row : +row + rows;
      return r < 1 || !c ? "#REF!" : fixCol + c + fixRow + r;
    });
  }

  /* The value of `change` that makes `set` equal `target`, or null if none is found. */
  function goalSeek(cells, set, target, change) {
    const f = x => {
      const v = compute({...cells, [change]: x}).value(set);
      return typeof v === "number" ? v - target : NaN;
    };
    const start = literal(cells[change]);
    let x0 = typeof start === "number" ? start : 0, x1 = x0 ? x0 * 1.01 : 1;
    let y0 = f(x0), y1 = f(x1);
    for (let k = 0; k < 100; k++) {
      if (!Number.isFinite(y0) || !Number.isFinite(y1)) return null;
      if (Math.abs(y1) < 0.0005) return x1;
      if (y1 === y0) return null;
      const next = x1 - y1 * (x1 - x0) / (y1 - y0);
      [x0, y0, x1] = [x1, y1, next];
      y1 = f(x1);
    }
    return Math.abs(y1) < 0.05 ? x1 : null;     // rounding inside the sheet can stop it a few pence short
  }

  // ------------------------------------------------------------------ one question
  /* The whole sheet: the fixed cells plus what the pupil has typed. */
  function sheetCells(variation, entries) {
    const cells = {};
    for (const [ref, c] of Object.entries(variation.cells)) cells[ref] = c.input ? entries[ref] ?? "" : c.v;
    return cells;
  }
  const solutionCells = variation =>
    Object.fromEntries(Object.entries(variation.cells).map(([ref, c]) => [ref, c.input ? c.sol : c.v]));

  const tolerance = fmt => fmt === "percent" ? 0.000005 : 0.0051;

  /* Marks every yellow cell on its value; where the answer is a formula, a typed number does not count. */
  function markSheet(variation, entries) {
    const got = compute(sheetCells(variation, entries));
    const model = solutionCells(variation);
    /* A repayment typed as a number may be 1p either side: Goal Seek on a sheet that rounds interest
       to the penny can stop there. The other cells are then marked from the pupil's figure. */
    for (const [ref, c] of Object.entries(variation.cells)) {
      const v = literal(entries[ref]);
      if (c.input && c.fmt === "money" && typeof c.sol === "number" && typeof v === "number" &&
          Math.abs(v - c.sol) < 0.0101 && Math.abs(v - excelRound(v, 2)) < 1e-7) model[ref] = v;
    }
    const want = compute(model);
    const result = {cells: {}, right: 0, total: 0};
    for (const [ref, c] of Object.entries(variation.cells)) {
      if (!c.input) continue;
      result.total++;
      const raw = String(entries[ref] ?? "").trim(), v = got.value(ref), target = want.value(ref);
      const needsFormula = typeof c.sol === "string" && c.sol[0] === "=";
      let why = "";
      if (!raw) why = "empty";
      else if (v && v.error) why = v.error;
      else if (typeof v !== "number") why = "value";
      else if (!needsFormula && c.fmt === "money" && Math.abs(v - target) < 0.0101 && Math.abs(v - excelRound(v, 2)) > 1e-7) why = "unrounded";
      else if (Math.abs(v - target) > tolerance(c.fmt)) why = "value";
      else if (needsFormula && raw[0] !== "=") why = "typed";
      result.cells[ref] = why;
      if (!why) result.right++;
    }
    return result;
  }

  const api = {parse, compute, shift, goalSeek, excelRound, literal, sheetCells, solutionCells, markSheet, splitRef, colName, colNumber};
  if (typeof window !== "undefined") window.SHEET = api;
  if (typeof module !== "undefined") module.exports = api;
})();
