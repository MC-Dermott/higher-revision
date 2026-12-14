// node tests/test_exams.js — checks the past paper data: pictures exist, marks add up, every question has a marking scheme.
const fs = require("fs"), path = require("path");
const site = path.join(__dirname, "..", "site");
global.window = {};
require(path.join(site, "data/papers.js"));
const P = global.window.PAPERS, higher = !!P.booklets, fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };
const pics = list => list.every(im => im.w > 0 && im.h > 0 && fs.existsSync(path.join(site, im.src)));
const papers = {};
for (const [k, q] of Object.entries(P.questions)) {
  check(q.qp.length && pics(q.qp), `${k}: question pictures`);
  check(q.mi.length && pics(q.mi), `${k}: marking pictures`);
  check(P.groups.some(g => g.topics.some(t => t.codes.some(c => q.codes.includes(c)))), `${k}: in no topic`);
  const marks = higher ? q.parts.map(p => p[1]) : q.marks;
  const total = marks.reduce((a, b) => a + b, 0);
  check(total > 0, `${k}: no marks`);
  if (!higher) check(q.scheme && q.scheme.marks.length === total, `${k}: scheme lines do not match the marks`);
  const id = `${q.year}-${q.paper}`;
  papers[id] = (papers[id] || 0) + total;
}
for (const [id, total] of Object.entries(papers)) {
  const [y, p] = id.split("-").map(Number);
  const want = higher ? 65 : y >= 2022 ? (p === 1 ? 35 : 55) : (p === 1 ? 45 : 65);
  check(total === want, `${id}: ${total} marks, paper has ${want}`);
}
if (higher) for (const list of Object.values(P.booklets)) check(list.length && pics(list), "data booklet pictures");
if (fails.length) { console.log(fails.slice(0, 20).join("\n")); process.exit(1); }
console.log(`Past paper checks passed: ${Object.keys(P.questions).length} questions, ${Object.keys(papers).length} papers`);
