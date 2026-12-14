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
  // a key is "B4", or "Sheet!B4" in a workbook with more than one sheet
  const sheetOf = key => key.slice(0, key.indexOf("!") + 1);
  const splitRef = key => { const m = /([A-Z]+)(\d+)$/.exec(key); return {col: colNumber(m[1]), row: +m[2]}; };

  // ------------------------------------------------------------------ formulas
  const TOKEN = /\s*(?:("(?:[^"]|"")*")|((?:[A-Za-z][A-Za-z0-9_]*!)?\$?[A-Za-z]{1,2}\$?\d+)(?![A-Za-z0-9_(])|([A-Za-z][A-Za-z.]*)|(\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+)|(<>|<=|>=|[-+*/^&=<>(),:%;]))/y;

  function tokens(text) {
    const out = [];
    TOKEN.lastIndex = 0;
    while (TOKEN.lastIndex < text.length) {
      if (/^\s*$/.test(text.slice(TOKEN.lastIndex))) break;
      const m = TOKEN.exec(text);
      if (!m) fail("#ERROR!");
      if (m[1]) out.push({t: "str", v: m[1].slice(1, -1).replace(/""/g, '"')});
      else if (m[2]) {
        const [cell, name] = m[2].split("!").reverse();       // "Minimum!F11": the sheet keeps its own spelling
        out.push({t: "ref", v: (name ? name + "!" : "") + cell.toUpperCase().replace(/\$/g, "")});
      }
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
  // = and <> also compare words ("yes"), without minding capitals
  const same = (x, y) => (typeof x === "string" && x !== "") || (typeof y === "string" && y !== "")
    ? String(x ?? "").toLowerCase() === String(y ?? "").toLowerCase() : num(x) === num(y);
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

  function run(node, read, here) {
    if ("v" in node) return node.v;
    const full = ref => ref.includes("!") ? ref : here + ref;
    if (node.ref) return read(full(node.ref));
    if (node.range) {
      const [a, b] = node.range.map(splitRef), out = [], on = sheetOf(full(node.range[0]));
      for (let r = Math.min(a.row, b.row); r <= Math.max(a.row, b.row); r++)
        for (let c = Math.min(a.col, b.col); c <= Math.max(a.col, b.col); c++) out.push(read(on + colName(c) + r));
      return out;
    }
    if (node.neg) return -num(run(node.neg, read, here));
    if (node.fn === "IF") {
      const test = num(run(node.args[0], read, here));
      const branch = node.args[test ? 1 : 2];
      return branch ? run(branch, read, here) : false;
    }
    if (node.fn) return FUNCTIONS[node.fn](node.args.map(a => run(a, read, here)));
    const x = run(node.a, read, here), y = run(node.b, read, here);
    if (node.op === "&") return String(x ?? "") + String(y ?? "");
    if (node.op === "=") return same(x, y);
    if (node.op === "<>") return !same(x, y);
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
        v = run(tree(raw), read, sheetOf(ref));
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
    // top to bottom, summaries of other sheets last, so long schedules never recurse deeply
    const later = key => String(cells[key]).includes("!") ? 1 : 0;
    Object.keys(cells).sort((a, b) => later(a) - later(b) || splitRef(a).row - splitRef(b).row).forEach(value);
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
    // secant method from a few starting pairs: rates need small guesses, repayments large ones
    const guesses = [[0.01, 0.011], [100, 110], [1, 2], [0.001, 0.002]];
    if (typeof start === "number" && start) guesses.unshift([start, start * 1.01]);
    for (let [x0, x1] of guesses) {
      let y0 = f(x0), y1 = f(x1), k = 0;
      for (; k < 100 && Number.isFinite(y0) && Number.isFinite(y1); k++) {
        if (Math.abs(y1) < 0.0005) return x1;
        if (y1 === y0) break;
        const next = x1 - y1 * (x1 - x0) / (y1 - y0);
        [x0, y0, x1] = [x1, y1, next];
        y1 = f(x1);
      }
      // rounding inside the sheet can stop it a few pence short
      if (Number.isFinite(y1) && Math.abs(y1) < 0.05) return x1;
    }
    return null;
  }

  // ------------------------------------------------------------------ one question
  const keyOf = (question, sheet, ref) => question.sheets.length > 1 ? sheet.name + "!" + ref : ref;

  /* Every cell as {key: {input, sol, v, fmt, head}}. In the frequency table, once a participant's
     row is deleted the rows below move up, as they would in Excel. */
  function layout(question, deleted) {
    const out = {};
    for (const sheet of question.sheets)
      for (const [ref, c] of Object.entries(sheet.cells)) out[keyOf(question, sheet, ref)] = c;
    const d = question.delete;
    if (d && deleted)
      for (const col of d.cols)
        for (let r = deleted; r <= d.to; r++) {
          if (r < d.to && out[col + (r + 1)]) out[col + r] = out[col + (r + 1)];
          else delete out[col + r];
        }
    return out;
  }

  const sheetCells = (question, entries, deleted) => Object.fromEntries(
    Object.entries(layout(question, deleted)).map(([key, c]) => [key, c.input ? entries[key] ?? "" : c.v]));
  // the finished workbook: with the right row gone, its yellow cells hold the model answers
  const solutionCells = question => Object.fromEntries(
    Object.entries(layout(question, question.delete && question.delete.row))
      .filter(([, c]) => !(c.input && c.sol === null))
      .map(([key, c]) => [key, c.input ? c.sol : c.v]));

  const tolerance = (fmt, formula, target) => fmt === "percent" ? 0.000005
    : fmt === "money" || formula ? 0.0051 : 1e-6 * Math.max(1, Math.abs(target));

  /* Marks every yellow cell on its value; where the answer is a formula, a typed number does not
     count. Yellow cells the finished sheet leaves blank (rows after a loan is paid off) are not marked. */
  function markSheet(question, entries, deleted) {
    const cells = layout(question, question.delete && question.delete.row);
    const got = compute(sheetCells(question, entries, deleted));
    const model = solutionCells(question);
    /* Where the question allows it, a repayment typed as a number may be 1p either side: Goal Seek on
       a sheet that rounds interest to the penny can stop there. The rest is marked from the pupil's figure. */
    if (question.penny)
      for (const [key, c] of Object.entries(cells)) {
        const v = literal(entries[key]);
        if (c.input && c.fmt === "money" && typeof c.sol === "number" && c.sol && typeof v === "number" &&
            Math.abs(v - c.sol) < 0.0101 && Math.abs(v - excelRound(v, 2)) < 1e-7) model[key] = v;
      }
    const want = compute(model);
    const result = {cells: {}, right: 0, total: 0, rowLeft: !!question.delete && deleted !== question.delete.row};
    for (const [key, c] of Object.entries(cells)) {
      if (!c.input || c.sol === null) continue;
      result.total++;
      const raw = String(entries[key] ?? "").trim(), v = got.value(key), target = want.value(key);
      const needsFormula = typeof c.sol === "string" && c.sol[0] === "=";
      let why = "";
      if (!raw) why = "empty";
      else if (v && v.error) why = v.error;
      else if (typeof target === "string") why = same(v, target) ? "" : "value";
      else if (typeof v !== "number") why = "value";
      else if (!needsFormula && c.fmt === "money" && Math.abs(v - target) < 0.0101 && Math.abs(v - excelRound(v, 2)) > 1e-7) why = "unrounded";
      else if (Math.abs(v - target) > tolerance(c.fmt, needsFormula, target)) why = "value";
      if (!why && needsFormula && raw[0] !== "=") why = "typed";
      result.cells[key] = why;
      if (!why) result.right++;
    }
    return result;
  }

  const api = {parse, compute, shift, goalSeek, excelRound, literal, keyOf, layout, sheetCells, solutionCells, markSheet, splitRef, colName, colNumber};
  if (typeof window !== "undefined") window.SHEET = api;
  if (typeof module !== "undefined") module.exports = api;
})();
