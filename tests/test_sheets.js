// The site's spreadsheet (site/sheet_engine.js) against the app's own numbers (site/data/sheets.js).
const path = require("path"), fs = require("fs"), assert = require("assert");
const site = path.join(__dirname, "..", "site");
global.window = {};
require(path.join(site, "data", "sheets.js"));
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

// several sheets, and words
assert.strictEqual(S.compute({"A!B1": 2, "A!B2": "=B1*3", "S!C1": '=COUNTIF(A!B1:B2,">0")'}).value("S!C1"), 2);
assert.strictEqual(one('=IF(A1="Yes",1,0)', {A1: "yes"}), 1);

const checks = require("./sheet_checks.json");
require(path.join(site, "data", "bank.js"));
let cellsChecked = 0, variations = 0;
const pennyOff = [];
for (const type of window.SHEETS) {
  // the list on the site must point at real topics and lesson sections
  assert(window.BANK.topics.some(t => t.unit === type.unit && t.name === type.topic), `${type.id}: no topic ${type.topic}`);
  const lesson = window.BANK.lessons.find(l => l.id === type.lesson[0]);
  assert(lesson && lesson.sections.some(s => s.title === type.lesson[1]), `${type.id}: lesson section not found: ${type.lesson}`);
  require(path.join(site, "data", `sheet-${type.id}.js`));
  const list = window.SHEET_DATA[type.id];
  assert.strictEqual(list.length, type.count);
  assert(list.length >= 4, `${type.id}: only ${list.length} variations`);
  for (const q of list) {
    variations++;
    assert(fs.existsSync(path.join(site, q.file)), `${q.id}: download is missing`);
    const cells = S.layout(q, q.delete && q.delete.row);
    const got = S.compute(S.solutionCells(q));
    // the model answers give the same numbers as the app
    for (const [key, text] of Object.entries(checks[q.id])) {
      if (!cells[key] || cells[key].head || /[\/]/.test(text)) continue;
      const value = got.value(key);
      if (typeof value !== "number") {
        if (cells[key].input && cells[key].sol !== null) assert.strictEqual(String(value).toLowerCase(), text.toLowerCase(), `${q.id} ${key}`);
        continue;
      }
      const digits = text.replace(/[,£%\s]/g, ""), places = (digits.split(".")[1] || "").length;
      const want = Number(digits) / (text.endsWith("%") ? 100 : 1);
      if (Number.isNaN(want)) continue;
      assert(Math.abs(value - want) <= 0.51 * Math.pow(10, -places) / (text.endsWith("%") ? 100 : 1) + 1e-9,
             `${q.id} ${key}: site ${value}, app ${text}`);
      cellsChecked++;
    }
    const [sheetName, ref] = q.answerCell;
    const answer = got.value(S.keyOf(q, q.sheets.find(s => s.name === sheetName), ref)) * (q.answerPercent ? 100 : 1);
    assert(Math.abs(answer - q.answer) < 0.051, `${q.id}: answer ${answer}, app ${q.answer}`);

    // model answers mark as all right; nothing typed marks as all empty
    const model = Object.fromEntries(Object.entries(cells).filter(([, c]) => c.input && c.sol !== null).map(([k, c]) => [k, String(c.sol)]));
    const row = q.delete && q.delete.row;
    const marked = S.markSheet(q, model, row);
    assert(marked.total > 0, `${q.id}: nothing to mark`);
    assert.strictEqual(marked.right, marked.total, `${q.id}: model answer: ${JSON.stringify(Object.entries(marked.cells).filter(e => e[1]).slice(0, 4))}`);
    assert.strictEqual(S.markSheet(q, {}, row).right, 0);

    // typed numbers instead of formulas do not count
    const formula = Object.keys(model).find(k => model[k][0] === "=" && typeof got.value(k) === "number");
    assert.strictEqual(S.markSheet(q, {...model, [formula]: String(got.value(formula))}, row).cells[formula], "typed", `${q.id} ${formula}`);

    // fill down gives the model's formulas: every column of the schedule copies from its row above
    let copied = 0;
    for (const [key, c] of Object.entries(cells)) {
      const m = /^(.*?)([A-Z]+)(\d+)$/.exec(key), above = cells[m[1] + m[2] + (m[3] - 1)];
      if (c.input && above && above.input && typeof c.sol === "string" && S.shift(above.sol, 1, 0) === c.sol) copied++;
    }
    if (q.sheets[0].rows > 20) assert(copied >= 8, `${q.id}: fill down would not rebuild the schedule`);

    if (q.delete) {
      // the row has to be deleted, and it has to be the right one
      assert.strictEqual(S.markSheet(q, model).rowLeft, true);
      const wrongRow = S.markSheet(q, model, row - 3);
      assert(wrongRow.rowLeft);     // even when the counts happen to agree
    }

    if (q.seek) {
      // the pupil's Goal Seek: the last repayment the same as the others, seek, then round
      const [change, targetRef, rounding] = q.seek;
      const sheet = q.sheets[0];
      const last = Math.max(...Object.entries(sheet.cells).filter(([k, c]) => /^C\d+$/.test(k) && c.input && c.sol !== null).map(([k]) => +k.slice(1)));
      const trial = S.solutionCells(q);
      if (rounding !== null && sheet.cells["C" + last].sol !== sheet.cells["C" + (last - 1)].sol) trial["C" + last] = S.shift(trial["C" + (last - 1)], 1, 0);
      const target = targetRef ? got.value(targetRef) : 0;
      const app = got.value(change);
      trial[change] = "";
      const found = S.goalSeek(trial, "F" + last, target, change);
      assert(found !== null, `${q.id}: Goal Seek failed`);
      if (rounding === null) assert(Math.abs(found - app) < 0.000005, `${q.id}: Goal Seek rate ${found}, app ${app}`);
      else {
        const rounded = rounding === "up" ? Math.ceil(found * 100 - 1e-6) / 100 : S.excelRound(found, 2);
        const off = Math.abs(rounded - app);
        assert(off < (q.penny ? 0.0101 : 0.001), `${q.id}: Goal Seek gave ${found}, app ${app}`);
        if (off > 0.001) pennyOff.push(`${q.id} (${rounded} v ${app})`);
      }
    }
  }
}
console.log(`${window.SHEETS.length} types, ${variations} spreadsheet variations, ${cellsChecked} cells agree with the app`);
console.log(`Goal Seek lands 1p from the app in: ${pennyOff.join(", ") || "none"}`);
console.log("Spreadsheet checks passed");
