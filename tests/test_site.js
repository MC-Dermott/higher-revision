// node tests/test_site.js — checks the bank, the answer checker and the Gap Buster mapping.
const fs = require("fs");
const path = require("path");
const site = path.join(__dirname, "..", "site");
global.window = {};
require(path.join(site, "data/bank.js"));
require(path.join(site, "course.js"));
require(path.join(site, "gaps.js"));
global.window.SIMS = global.window.SIMS || {};
const working = bank => [
  ...bank.lessons.flatMap(l => l.sections.flatMap(sec => sec.examples.flatMap(e => e.lines))),
  ...bank.topics.flatMap(t => t.levels.flatMap(l => l.questions.flatMap(q => [q, ...(q.parts || [])].flatMap(p => p.sol || []))))];
const before = working(global.window.BANK);
require(path.join(site, "plain_feedback.js"));
const after = working(global.window.BANK);
const numbers = s => String(s).replace(/<[^>]+>/g, " ").match(/\d+(?:\.\d+)?/g) || [];
const lost = before.map((old, i) => [old, after[i]]).filter(([old, now]) => {
  if (/Paper \d|course report|marking instructions|\bscored\b/i.test(old)) return false;   // exam references are removed on purpose
  const got = numbers(now);
  let k = 0;
  return !numbers(old).every(n => { k = got.indexOf(n, k) + 1; return k > 0; });
});
if (before.length !== after.length || lost.length) { console.log("rewording lost numbers:", lost.slice(0, 5)); process.exit(1); }
console.log(`${before.filter((x, i) => x !== after[i]).length} of ${before.length} working lines reworded, numbers unchanged`);
const longSentences = [], noPlain = [];
for (const lesson of global.window.BANK.lessons) {
  const plain = global.window.PLAIN[lesson.id];
  if (!plain) { noPlain.push(lesson.id); continue; }      // Higher: plain-English notes are written lesson by lesson
  if (plain.length !== lesson.sections.length) { console.log(`plain notes wrong length: ${lesson.id}`); process.exit(1); }
  for (const sec of lesson.sections) for (const html of [sec.teach, ...sec.warnings])
    for (const s of String(html).replace(/<\/(p|li)>/g, ". ").replace(/<[^>]+>/g, "").split(/[.?!]\s+|\s{3,}/))
      if (s.split(/\s+/).filter(w => /[A-Za-z]{2}/.test(w)).length > 18) longSentences.push(`${lesson.id}: ${s.trim()}`);
}
if (noPlain.length) console.log(`lessons still using the app's own wording (plain-English notes to write): ${noPlain.length} of ${global.window.BANK.lessons.length}`);
if (longSentences.length) { console.log("sentences too long:\n" + longSentences.join("\n")); process.exit(1); }
require(path.join(site, "keyfacts.js"));
for (const [id, list] of Object.entries(global.window.KEYFACTS)) {
  const lesson = global.window.BANK.lessons.find(l => l.id === id);
  const lost = list.filter(([title]) => !lesson || !lesson.sections.some(x => x.title === title));
  if (lost.length) { console.log(`key boxes with no section: ${id}: ${lost.map(x => x[0]).join(", ")}`); process.exit(1); }
}
const {isCorrect, mark} = require(path.join(site, "check.js"));
const {BANK, GAPS} = global.window;

const fails = [];
const check = (cond, msg) => { if (!cond) fails.push(msg); };

// checker behaviour, including things that must be REJECTED
check(isCorrect("£1,250.50", 1250.5), "money");
check(isCorrect("34 m²", 34), "units");
check(isCorrect("452.16", 452.39), "3.14 for pi");
check(!isCorrect("460", 452.39), "reject 460 for 452.39");
check(!isCorrect("67.4", 67), "small whole numbers exact");
check(!isCorrect("75001", 75000, {exact: true}), "rounding exact");
check(isCorrect("2/4", "1/2") && !isCorrect("2/4", "1/2", {simplest: true}), "simplest form");
check(isCorrect("4 1/8", "4 1/8") && !isCorrect("33/8", "4 1/8"), "mixed number");
check(isCorrect("8.05", "08:05") && !isCorrect("08:50", "08:05"), "clock");
check(isCorrect("2h 5 mins", "2 hours 5 minutes") && !isCorrect("2.05", "2 hours 5 minutes"), "duration");
check(!isCorrect("", 0), "blank");
check(isCorrect("60 km/h", 60) && !isCorrect("17/3", 17), "units not confused with fractions");
check(mark("49/60", {a: "49/60", wrong: [{v: "49:60", m: "ratio"}]}).ok, "fraction not read as a ratio/time");

let questions = 0, wrongs = 0;
const ids = new Set();
for (const t of BANK.topics) for (const l of t.levels) {
  check(l.questions.length > 0, `no questions: ${t.name} / ${l.name}`);
  for (const q of l.questions) {
    questions++;
    check(!ids.has(q.id), "duplicate id " + q.id); ids.add(q.id);
    if (q.img) check(fs.existsSync(path.join(site, q.img.src)), "missing image " + q.img.src);
    for (const p of q.parts || [q]) {
      const where = `${t.name} / ${l.name} / ${q.id}`;
      const opts = {exact: t.exact, simplest: /simplest|simplify/i.test(q.text + (p.text || ""))};
      if (p.explain) continue;
      if (p.opts) check(p.opts.includes(String(p.a)), `answer not among options: ${where}: ${p.a}`);
      if (p.frame) {
        const made = p.frame.reduce((all, x) => all.flatMap(s => [].concat(x).map(o => s + o)), [""]);
        check(made.includes(p.a), `sentence cannot be built: ${where}: ${p.a}`);
      }
      for (const s of p.steps || []) if (s.opts) check(s.opts.includes(s.a), `step answer not among options: ${where}: ${s.a}`);
      check(mark(String(p.a), p, opts).ok, `own answer rejected: ${where}: ${p.a}`);
      for (const s of p.steps || []) check(isCorrect(String(s.a), s.a), `step answer rejected: ${where}: ${s.a}`);
      for (const w of p.wrong || []) {
        wrongs++;
        const r = mark(String(w.v), p, opts);
        check(!r.ok, `common error accepted as correct: ${where}: ${w.v} (answer ${p.a})`);
      }
    }
  }
}
for (const g of GAPS) for (const [name, skills] of g.from) {
  const t = BANK.topics.find(x => x.name === name && !x.gym);
  check(t, `gap ${g.id}: no topic ${name}`);
  for (const s of skills) check(t && t.levels.some(l => l.name === s), `gap ${g.id}: no skill ${s}`);
}

let parts = 0, examples = 0, widgets = 0;
const taught = new Set();
for (const lesson of BANK.lessons) {
  for (const sec of lesson.sections) {
    parts++; examples += sec.examples.length;
    const where = `${lesson.title} / ${sec.title}`;
    check(sec.teach || sec.examples.length, "empty section: " + where);
    for (const [id, skill] of sec.refs) {
      const t = BANK.topics.find(x => x.id === id);
      check(t && t.levels.some(l => l.name === skill), `unknown skill ${skill}: ${where}`);
      taught.add(id + "|" + skill);
    }
    for (const e of sec.examples) check(e.intro, "worked example with no question: " + where);
    const text = sec.teach + sec.examples.map(e => e.intro + e.lines.join("")).join("") + sec.warnings.join("");
    check(!/\[\[|\*\*/.test(text), "unconverted markup: " + where);
    for (const m of text.matchAll(/src="([^"]+)"/g)) check(fs.existsSync(path.join(site, m[1])), "missing lesson image: " + where);
  }
}
for (const t of BANK.topics) for (const l of t.levels) for (const q of l.questions) {
  if (!q.widget) continue;
  widgets++;
  check(fs.existsSync(path.join(site, q.widget.src)), "missing widget " + q.widget.src);
}
for (const [id, x] of Object.entries(global.window.EXTRAS)) {
  const lesson = BANK.lessons.find(y => y.id === id);
  check(lesson, "extras for unknown lesson " + id);
  for (const p of x.parts) {
    const sec = lesson && (p.skill ? lesson.sections.find(y => y.refs.some(r => r[1] === p.skill)) : lesson.sections[p.section - 1]);
    check(sec, `extras for unknown skill or section ${p.skill || p.section} in ${id}`);
    check((p.predict || []).length <= (sec ? sec.examples.length : 0), "more predictions than examples: " + p.skill);
    for (const q of p.predict || []) check(q.options[q.answer] !== undefined, "bad prediction answer: " + p.skill);
  }
}
for (const [key, name] of Object.entries(global.window.SKILL_LABS)) {
  if (!global.window.SIMS[name]) { console.log(`no lab ${name}`); process.exit(1); }
  const [topic, skill] = key.includes("/") ? key.split("/") : [null, key];
  if (!BANK.topics.some(t => (!topic || t.id === topic) && t.levels.some(l => l.name === skill))) { console.log(`tool offered on unknown skill ${key}`); process.exit(1); }
}
console.log(`${BANK.lessons.length} lessons, ${parts} sections, ${examples} worked examples, ${widgets} widgets checked`);

console.log(`${questions} questions, ${wrongs} common errors, ${GAPS.length} gap areas checked`);
// answers read off a scale are marked within a tolerance
{
  const C = require("../site/check.js"), part = {a: 7.65, tol: 0.1};
  const expect = (cond, msg) => { if (!cond) fails.push("tolerance: " + msg); };
  expect(C.mark("7.6", part, {}).ok && C.mark("7.7", part, {}).ok && C.mark("7.55", part, {}).ok, "readings within the tolerance are right");
  expect(!C.mark("7.8", part, {}).ok && !C.mark("7.4", part, {}).ok && !C.mark("", part, {}).ok && !C.mark("x", part, {}).ok, "readings outside it are not");
  expect(!C.mark("7.8", {a: 7.65}, {exact: true}).ok, "no tolerance on an ordinary answer");
}
// PERT / Gantt labs: the scans must be right (a hand-worked network, then properties of 2000 random ones)
require(path.join(site, "networks_labs.js"));
{
  const expect = (cond, msg) => { if (!cond) fails.push("networks: " + msg); };
  const known = global.window.networkAnalyse({tasks: [{id: "A", dur: 3, pre: []}, {id: "B", dur: 2, pre: ["A"]}, {id: "C", dur: 4, pre: ["A"]},
    {id: "D", dur: 2, pre: ["B", "C"]}, {id: "E", dur: 6, pre: ["C"]}, {id: "F", dur: 5, pre: ["D"]}, {id: "G", dur: 5, pre: ["D", "E"]}, {id: "H", dur: 2, pre: ["F", "G"]}]});
  const want = {A: [0, 3, 0], B: [3, 11, 6], C: [3, 7, 0], D: [7, 13, 4], E: [7, 13, 0], F: [9, 18, 4], G: [13, 18, 0], H: [18, 20, 0]};   // est, lft, float (worked by hand)
  expect(known.end === 20, "project time of the hand-worked network");
  for (const [id, [es, lf, fl]] of Object.entries(want)) { const t = known.by[id]; expect(t.est === es && t.lft === lf && t.float === fl, `task ${id}: ${t.est}/${t.lft}/${t.float}`); }
  for (let i = 0; i < 2000; i++) {
    const net = global.window.randomNetwork(), A = global.window.networkAnalyse(net);
    expect(net.tasks.every(t => t.pre.every(p => net.tasks.findIndex(x => x.id === p) < net.tasks.findIndex(x => x.id === t.id))), "predecessors come first");
    expect(A.tasks.every(t => t.float >= 0 && t.lft >= t.est + t.dur), "float is never negative");
    const crit = A.tasks.filter(t => t.critical);
    expect(crit.length >= 2 && crit.some(t => t.est === 0) && crit.some(t => t.lft === A.end), "a critical path runs from the start to the end");
    expect(A.tasks.filter(t => !A.tasks.some(o => o.pre.includes(t.id))).length === 1, "one final task");
  }
}
// typed code: spaces and (for formulas) capitals and the leading = are ignored; brackets, commas, $ and R's capitals are not
{
  const xl = {a: "=SUM(B2:B9)", code: "xl"}, r = {a: "mean(x)", code: "r"}, ab = {a: "=B2*$F$1", code: "xl"};
  const expect = (cond, msg) => { if (!cond) fails.push("code marking: " + msg); };
  expect(mark("= sum( b2:b9 )", xl).ok && mark("SUM(B2:B9)", xl).ok, "spaces, capitals and a missing = are fine in a formula");
  expect(!mark("=SUM(B2:B8)", xl).ok && !mark("=SUM(B2,B9)", xl).ok && !mark("=AVERAGE(B2:B9)", xl).ok && !mark("", xl).ok, "wrong range or function is not accepted");
  expect(mark("=B2*$F$1", ab).ok && !mark("=B2*F1", ab).ok && !mark("=B2*$F1", ab).ok, "dollar signs matter");
  expect(mark("mean( x )", r).ok && !mark("Mean(x)", r).ok && !mark("mean(x", r).ok && !mark("mean(X)", r).ok, "R: spaces fine, capitals and brackets matter");
  expect(mark("c(1,2)", {a: "c(1, 2)", code: "r"}).ok && mark("x = c(1,2)", {a: "x <- c(1, 2)", code: "r"}).ok, "R: commas spacing and = for <-");
}
// the mitigation simulation: whole squares, and what is left is always the OTHER risk
require(path.join(site, "risk_sims.js"));
const riskMaths = global.window.SIMS.mitigationLab.maths;
for (let i = 0; i < 2000; i++) {
  const pr = riskMaths.makeProject(), w = riskMaths.work(pr);
  check(Number.isInteger(w.both) && Number.isInteger(w.none) && w.left.every(Number.isInteger), "risk sim: not whole");
  check(w.left[0] === pr.p[1] * pr.penalty / 100 && w.left[1] === pr.p[0] * pr.penalty / 100, "risk sim: wrong risk left");
  check(w.total.every(t => t < w.none) && Math.abs(w.total[0] - w.total[1]) >= 500, "risk sim: choice not clear");
}
const riskLesson = BANK.lessons.find(l => l.id === "planning-risk-and-expected-value");
for (const part of global.window.EXTRAS["planning-risk-and-expected-value"].parts)
  check(/Control Measure/.test(riskLesson.sections[part.section - 1].title), "risk sim: wrong lesson section");

// learning outcomes: every lesson, question type and past paper link must exist
require(path.join(site, "outcomes_data.js"));
require(path.join(site, "outcomes.js"));
require(path.join(site, "data/papers.js"));
let outcomeCount = 0;
for (const u of global.window.OUTCOMES_PAGE.resolve(BANK)) for (const t of u.topics) for (const o of t.outcomes) {
  outcomeCount++;
  for (const [id, s] of o.lessons) check(((BANK.lessons.find(l => l.id === id) || {}).sections || [])[s - 1], `outcome lesson ${id} ${s}`);
  for (const [id, i] of o.practice) check(((BANK.topics.find(x => x.id === id) || {}).levels || [])[i], `outcome practice ${id} ${i}`);
  for (const p of o.papers) {
    const q = global.window.PAPERS.questions[p.key];
    check(q && (!p.part || q.parts.some(x => x[0].startsWith(p.part))), `outcome past paper ${p.label}`);
  }
  check(o.lessons.length, `outcome with no lesson: ${o.text}`);
}
console.log(`${outcomeCount} learning outcomes checked`);

// never-miss topics (site/never_miss.js): every topic id and skill must exist and give questions; badges must name real lessons
require(path.join(site, "never_miss.js"));
const NMI = global.window.NEVER_MISS.items, EXAM = global.window.EXAM_FREQ;
check(NMI.length >= 5, `never-miss: only ${NMI.length} topics`);
for (const item of NMI) {
  let count = 0;
  for (const [id, skills] of item.from) {
    const t = BANK.topics.find(x => x.id === id);
    check(t, `never-miss "${item.name}": no topic ${id}`);
    if (!t) continue;
    for (const sk of skills) check(t.levels.some(l => l.name === sk), `never-miss "${item.name}": no skill "${sk}" in ${id}`);
    count += t.levels.filter(l => !l.noncalc && (!skills.length || skills.includes(l.name))).flatMap(l => l.questions).length;
  }
  check(count >= 10, `never-miss "${item.name}": only ${count} questions`);
}
for (const [id, names] of Object.entries(EXAM.lessons)) {
  check(BANK.lessons.some(l => l.id === id), `exam badge: no lesson ${id}`);
  for (const n of names) check(EXAM.topics[n], `exam badge: no exam topic ${n}`);
}

if (fails.length) {
  console.log(`${fails.length} FAILURES`);
  console.log(fails.slice(0, 40).join("\n"));
  process.exit(1);
}
console.log("All checks passed");

