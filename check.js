/* Answer checking. Pure functions, shared by the site and by tests/test_site.js. */
(function (root) {
  const clean = s => String(s).trim().toLowerCase().replace(/[−–]/g, "-").replace(/\s+/g, " ");

  function number(s) {
    // strips currency symbols, thousands commas, % and a trailing unit ("£1,250.50", "34 m²")
    let t = clean(s).replace(/(£|\$|€|zł|kr|,)/g, "").trim()
      .replace(/\s*(%|°[cf]?|[a-z]+(\/[a-z]+)?[²³23]?)(\s+[a-z]+)?\s*$/, "").trim();
    return /^-?(\d+(\.\d*)?|\.\d+)$/.test(t) ? parseFloat(t) : null;
  }

  function fraction(s) {
    const m = clean(s).match(/^(?:(\d+) )?(\d+) ?\/ ?(\d+)$/);
    if (!m || +m[3] === 0) return null;
    return {whole: m[1] === undefined ? null : +m[1], n: +m[2], d: +m[3]};
  }
  const value = f => (f.whole || 0) + f.n / f.d;
  const gcd = (a, b) => b ? gcd(b, a % b) : a;

  function minutes(s) {
    const t = clean(s).replace(/\band\b|,/g, " ");
    const m = t.match(/^\s*(?:(\d+)\s*(?:hours?|hrs?|h))?\s*(?:(\d+)\s*(?:minutes?|mins?|m))?\s*$/);
    if (!m || (m[1] === undefined && m[2] === undefined)) return null;
    return 60 * +(m[1] || 0) + +(m[2] || 0);
  }

  function close(user, expected, exact) {
    const gap = Math.abs(user - expected);
    if (exact || (Number.isInteger(expected) && Math.abs(expected) <= 100)) return gap < 1e-6;
    // allows 3.14 in place of the π button and a last-digit rounding difference
    return gap <= Math.max(0.005, Math.abs(expected) * 0.002) + 1e-9;
  }

  /* opts: {exact, simplest, tol}. `tol` is for answers read off a scale: anything within that distance of the answer is right. */
  function isCorrect(user, expected, opts = {}) {
    if (String(user).trim() === "") return false;
    if (typeof expected === "number") {
      let u = number(user);
      if (u === null) { const f = fraction(user); u = f ? value(f) : null; }
      if (u !== null && typeof opts.tol === "number") return Math.abs(u - expected) <= opts.tol + 1e-9;
      return u !== null && close(u, expected, opts.exact);
    }
    const e = String(expected).trim();
    if (/^\d{2}:\d{2}$/.test(e) || /^\d{4}$/.test(e)) {
      const digits = String(user).replace(/\D/g, "");
      return (digits.length === 3 || digits.length === 4) && digits.padStart(4, "0") === e.replace(":", "");
    }
    const ef = fraction(e);
    if (ef) {
      const uf = fraction(user);
      if (!uf) return false;
      if (ef.whole !== null) return uf.whole === ef.whole && uf.n * ef.d === ef.n * uf.d && (!opts.simplest || gcd(uf.n, uf.d) === 1);
      if (uf.whole !== null) return false;
      if (opts.simplest) return uf.n === ef.n && uf.d === ef.d;
      return uf.n * ef.d === ef.n * uf.d;
    }
    const em = minutes(e);
    if (em !== null) return minutes(user) === em;
    return clean(user) === clean(e);
  }

  /* The SQA common error matching a pupil's answer, if any. */
  function mistake(user, part) {
    for (const w of part.wrong || []) {
      if (typeof w.v === "number") {
        const u = number(user);
        if (u !== null && Math.abs(u - w.v) < 0.006) return w;
      } else if (String(w.v).includes(":") && !/^\d{2}:\d{2}$/.test(String(part.a))) {
        // "11:35" written as a ratio, not a clock time
        if (clean(user).replace(/ /g, "") === clean(w.v).replace(/ /g, "")) return w;
      } else if (isCorrect(user, w.v, {exact: true, simplest: true})) return w;
    }
    return null;
  }

  /* Typed code. Spreadsheet formulas ("xl") ignore spaces, capitals and the leading =; R ("r") ignores spaces and ' vs ".
     Brackets, commas, $ signs and (for R) capital letters all still matter. */
  function code(s, kind) {
    let t = String(s).trim().replace(/\s+/g, "");
    if (kind === "xl") t = t.toLowerCase().replace(/^=/, "").replace(/;/g, ",");
    else t = t.replace(/'/g, '"').replace(/=/g, "<-").replace(/<<-/g, "<-").replace(/<-</g, "<-");
    return t;
  }
  function codeMatch(user, part) {
    const u = code(user, part.code);
    return u !== "" && [part.a, ...(part.accept || [])].some(a => code(a, part.code) === u);
  }

  /* Full marking of one part: a listed common error is never accepted just for being close. */
  function mark(user, part, opts) {
    if (part.code) return {ok: codeMatch(user, part), mistake: null};
    const w = mistake(user, part);
    const exactHit = typeof part.a === "number" && number(user) !== null && Math.abs(number(user) - part.a) < 0.006;
    if (typeof part.tol === "number") opts = Object.assign({}, opts, {tol: part.tol});
    const ok = isCorrect(user, part.a, opts) && (!w || exactHit);
    return {ok, mistake: ok || !w ? null : w.m};
  }

  const api = {isCorrect, mistake, mark};
  if (typeof module !== "undefined") module.exports = api; else root.CHECK = api;
})(this);
