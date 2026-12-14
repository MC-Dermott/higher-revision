// The site's spreadsheet (site/sheet_engine.js) against the app's own numbers (site/data/sheets.js).
const path = require("path"), fs = require("fs"), assert = require("assert");
const site = path.join(__dirname, "..", "site");
global.window = {};
require(path.join(site, "data", "sheets.js"));
require(path.join(site, "data", "bank.js"));
// a spreadsheet set to sit in a lesson must name a section that exists
for (const type of window.SHEETS.filter(t => t.lesson)) {
  const lesson = window.BANK.lessons.find(l => l.id === type.lesson[0]);
  assert(lesson && lesson.sections.some(s => s.title === type.lesson[1]), `${type.id}: lesson section not found: ${type.lesson}`);
}
const S = require(path.join(site, "sheet_engine.js"));

// formulas behave as in Excel
const one = (f, cells = {}) => S.compute({...cells, Z1: f}).value("Z1");
assert.strictEqual(one("=2+3*4^2"), 50);
assert.strictEqual(one("=-2^2"), 4);
assert.strictEqual(one("=round(2.675, 2)"), 2.68);
assert.strictEqual(one("=ROUND(-2.5,0)"), -3);
assert.strictEqual(one("=MIN(A1,B1)+MAX(A1:B1)", {A1: 3, B1: "£1,000.50"}), 1003.5);
assert.strictEqual(one('=COUNTIF(A1:A3,">=2")', {A1: 1, A2: 2, A3: 3}), 2);
assert.strictEqual(one("=IF(A1>5,1,1/0)", {A1: 6}), 1);
assert.strictEqual(one("=5%*200"), 10);
assert.strictEqual(one("=1/0").error, "#DIV/0!");
assert.strictEqual(one("=SUMM(A1)").error, "#NAME?");
assert.strictEqual(one("=Z1+1").error, "#CIRC!");
assert.strictEqual(one("=2+").error, "#ERROR!");
assert.strictEqual(S.shift("=ROUND($C$6*F12,2)", 3, 0), "=ROUND($C$6*F15,2)");
assert.strictEqual(S.shift("=C$7+$B2+A1", 2, 1), "=D$7+$B4+B3");

const show = (v, fmt) => fmt === "percent" ? (v * 100).toFixed(3) + "%" : v.toFixed(2);
let cellsChecked = 0, variations = 0;
const pennyOff = [];
for (const type of window.SHEETS) {
  for (const v of type.variations) {
    variations++;
    assert(fs.existsSync(path.join(site, v.file)), `${v.id}: download is missing`);
    // the model answers give the same numbers as the app
    const got = S.compute(S.solutionCells(v));
    for (const [ref, text] of Object.entries(v.check)) {
      if (!v.cells[ref] || v.cells[ref].head) continue;
      const value = got.value(ref);
      if (typeof value !== "number") continue;
      const want = Number(text.replace(/[,£%]/g, "")) / (text.endsWith("%") ? 100 : 1);
      assert(Math.abs(value - want) < (v.cells[ref].fmt === "percent" ? 0.000006 : 0.0051),
             `${v.id} ${ref}: site ${show(value, v.cells[ref].fmt)}, app ${text}`);
      cellsChecked++;
    }
    assert(Math.abs(got.value(v.answerCell) - v.answer) < 0.005, `${v.id}: answer`);

    // model answers mark as all right; nothing typed marks as all empty
    const model = Object.fromEntries(Object.entries(v.cells).filter(([, c]) => c.input).map(([r, c]) => [r, String(c.sol)]));
    const marked = S.markSheet(v, model);
    assert.strictEqual(marked.right, marked.total, `${v.id}: model answer not fully right`);
    assert.strictEqual(S.markSheet(v, {}).right, 0);

    // typed numbers instead of formulas do not count
    const typed = {...model, D13: String(got.value("D13"))};
    assert.strictEqual(S.markSheet(v, typed).cells.D13, "typed");

    // the pupil's route: formulas in row 13, fill down, Goal Seek C7, round it, then the final repayment
    const last = 12 + v.cells.C9.v;
    const pupil = {C6: model.C6};
    for (const col of "CDEF")
      for (let r = 13; r <= last; r++) pupil[col + r] = S.shift({C: "=$C$7", D: "=ROUND($C$6*F12,2)", E: "=C13-D13", F: "=F12-E13"}[col], r - 13, 0);
    const found = S.goalSeek(S.sheetCells(v, pupil), "F" + last, 0, "C7");
    assert(found !== null, `${v.id}: Goal Seek failed`);
    const rounded = S.excelRound(found, 2);
    assert(Math.abs(rounded - v.answer) < 0.0101, `${v.id}: Goal Seek gave ${found}, app ${v.answer}`);
    if (Math.abs(rounded - v.answer) > 0.001) pennyOff.push(`${v.id} (${rounded} v ${v.answer})`);
    assert.strictEqual(S.markSheet(v, {...pupil, C7: String(found)}).cells.C7, "unrounded");
    Object.assign(pupil, {C7: rounded.toFixed(2), C8: model.C8, ["C" + last]: "=$C$8"});
    const end = S.markSheet(v, pupil);
    assert.strictEqual(end.right, end.total, `${v.id}: pupil route: ${JSON.stringify(Object.entries(end.cells).filter(e => e[1]).slice(0, 4))}`);

    // forgetting the $ signs is caught
    const slipped = {...pupil};
    for (let r = 13; r <= last; r++) slipped["D" + r] = S.shift("=ROUND(C6*F12,2)", r - 13, 0);
    assert(S.markSheet(v, slipped).right < end.total);
  }
}
console.log(`${variations} spreadsheet variations, ${cellsChecked} cells agree with the app`);
console.log(`Goal Seek lands 1p from the app in: ${pennyOff.join(", ") || "none"}`);
console.log("Spreadsheet checks passed");
