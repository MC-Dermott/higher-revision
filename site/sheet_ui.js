/* The spreadsheet page, "#/sheet/<type>/<number>". Formulas and marking are in sheet_engine.js. */
(function () {
  "use strict";
  const S = window.SHEET;
  const el = (tag, attrs = {}, html = "") => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k.startsWith("on") ? node.addEventListener(k.slice(2), v) : node.setAttribute(k, v);
    node.innerHTML = html;
    return node;
  };
  const add = (parent, tag, attrs, html) => parent.appendChild(el(tag, attrs, html));
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const button = (parent, text, onclick, cls = "") => add(parent, "button", {type: "button", class: "btn " + cls, onclick}, text);

  const WHY = {
    empty: "is still empty.",
    value: "is not right yet. Check the formula, and check the $ signs if you filled it down.",
    typed: "has the right number, but it needs a formula. Start with =.",
    unrounded: "needs to be rounded to 2 decimal places. Type the rounded number.",
  };
  const ERRORS = {"#NAME?": "The spreadsheet does not know a word in it. Check the spelling.", "#CIRC!": "It uses its own answer (a circular reference).",
    "#DIV/0!": "It divides by zero.", "#ERROR!": "Check the brackets, commas and signs.", "#VALUE!": "It uses a cell that holds words.",
    "#REF!": "It points off the edge of the sheet.", "#NUM!": "The number is too big to work out."};

  const load = key => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; } };
  const save = (key, entries) => { try { localStorage.setItem(key, JSON.stringify(entries)); } catch (e) { /* storage off: keep going */ } };

  function format(v, fmt) {
    if (v === null) return "";
    if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
    if (typeof v !== "number") return v.error ? v.error : String(v);
    if (fmt === "percent") return (v * 100).toFixed(3) + "%";
    if (fmt === "money") return (Math.abs(v) < 0.005 ? 0 : v).toLocaleString("en-GB", {minimumFractionDigits: 2, maximumFractionDigits: 2});
    return String(Number(v.toPrecision(10)));
  }

  /* A page of its own, or with {embed: true} a block inside a lesson section. */
  function page(app, type, number, {embed = false} = {}) {
    const count = type.variations.length;
    const index = Math.min(Math.max(parseInt(number, 10) || 1, 1), count) - 1;
    const v = type.variations[index];
    const topicId = (window.BANK.topics.find(t => t.unit === type.unit && t.name === type.topic) || {}).id;
    const key = "haom-sheet-" + v.id;
    let entries = load(key), marks = {}, solution = false, history = [];
    let anchor = null, focus = null, dirty = false, dragging = false;
    const firstInput = Object.keys(v.cells).find(r => v.cells[r].input);

    app.innerHTML = "";
    if (embed) add(app, "div", {class: "kicker"}, `Have a go on the spreadsheet · question ${index + 1} of ${count}`);
    else {
      add(app, "p", {class: "crumb"}, `<a href="#/${topicId ? "topic/" + topicId : "practice"}">← ${esc(type.topic)}</a>`);
      add(app, "h1", {}, esc(type.title));
      add(app, "p", {class: "soft"}, `Question ${index + 1} of ${count}`);
    }
    add(app, "div", {class: "card q"}, v.text.split(/\n+/).map(p => `<p>${esc(p)}</p>`).join(""));
    add(app, "details", {class: "card q"}, `<summary>How to use this spreadsheet</summary><ul>
      <li>Click a yellow cell. Type. Press Enter. A formula starts with <b>=</b>.</li>
      <li>While you type a formula, click a cell to put its name in.</li>
      <li>To copy a row down: click the first cell, hold Shift and click the last cell of that row. Press <b>Fill down</b>. It fills to the bottom.</li>
      <li>A <b>$</b> keeps a cell name the same when you fill down, for example $C$6.</li>
      <li><b>Goal Seek</b> changes one cell until another cell has the value you want.</li></ul>`);

    const tools = add(app, "div", {class: "xl-tools"});
    const name = add(tools, "output", {class: "xl-name"});
    const bar = add(tools, "input", {type: "text", class: "xl-bar", "aria-label": "Formula bar", autocomplete: "off", autocapitalize: "off", spellcheck: "false"});
    const fillButton = button(tools, "Fill down", () => fillDown());
    const seekButton = button(tools, "Goal Seek", () => { seek.hidden = !seek.hidden; });
    const undoButton = button(tools, "Undo", () => undo());

    const seek = add(app, "div", {class: "card q xl-seek"});
    seek.hidden = true;
    const field = (label, value) => { const l = add(seek, "label", {}, label + " "); const i = add(l, "input", {type: "text", size: "7", autocapitalize: "characters"}); i.value = value; return i; };
    const setCell = field("Set cell", ""), toValue = field("To value", "0"), byCell = field("By changing cell", "");
    button(seek, "Seek", () => goalSeek(), "primary");
    const seekNote = add(seek, "p", {role: "status"});

    const wrap = add(app, "div", {class: "xl-wrap"});
    const table = add(wrap, "table", {class: "xl", role: "grid"});
    const letters = Array.from({length: v.cols}, (_, i) => S.colName(i + 1)).slice(1);      // column A is only a margin
    const tds = {};
    const top = add(add(table, "thead"), "tr");
    add(top, "th");
    for (const c of letters) add(top, "th", {style: `min-width:${Math.max((v.widths[c] || 10) * 7, 90)}px`}, c);
    const body = add(table, "tbody");
    for (let r = 3; r <= v.rows; r++) {
      const tr = add(body, "tr");
      add(tr, "th", {scope: "row"}, r);
      for (const c of letters) {
        const ref = c + r, td = add(tr, "td", {"data-ref": ref});
        tds[ref] = td;
      }
    }

    const actions = add(app, "div", {class: "row"});
    button(actions, "Check my answers", () => check(), "primary");
    const showButton = button(actions, "Show solution", () => toggleSolution());
    button(actions, "Start again", () => { if (!Object.keys(entries).length) return; remember(); entries = {}; marks = {}; save(key, entries); draw(); feedback.innerHTML = "Cleared. Press Undo to get your work back."; });
    const next = (index + 1) % count + 1;
    // inside a lesson the next question replaces this one, so the pupil stays in the lesson
    if (embed) button(actions, "Another question →", () => { page(app, type, next, {embed}); app.scrollIntoView({block: "start"}); });
    else add(actions, "a", {class: "btn", href: `#/sheet/${type.id}/${next}`}, "Another question →");
    add(actions, "a", {class: "btn", href: v.file, download: `${type.id}-${index + 1}.xlsx`}, "Download for Excel");
    const feedback = add(app, "div", {class: "xl-feedback", role: "status"});
    const worked = add(app, "div", {class: "card q"});
    worked.hidden = true;

    const inputCell = ref => v.cells[ref] && v.cells[ref].input;
    const rawOf = ref => {
      const c = v.cells[ref];
      if (!c) return "";
      const raw = c.input ? (solution ? c.sol : entries[ref]) : c.v;
      if (raw === undefined || raw === null) return "";
      return typeof raw === "number" ? String(c.fmt === "percent" ? Number((raw * 100).toPrecision(12)) + "%" : raw) : String(raw);
    };

    function draw() {
      const cells = solution ? S.solutionCells(v) : S.sheetCells(v, entries);
      const got = S.compute(cells);
      for (const [ref, td] of Object.entries(tds)) {
        const c = v.cells[ref] || {};
        const value = c.input || c.v !== undefined ? got.value(ref) : null;
        td.textContent = format(value, c.fmt);
        td.className = [c.input ? "in" : "", c.head ? "xl-h" : "", typeof value === "number" ? "xl-n" : "",
          value && value.error ? "err" : "", !solution && c.input && ref in marks ? (marks[ref] ? "wrong" : "right") : ""].join(" ").trim();
      }
      highlight();
    }

    function selected() {
      if (!anchor) return [];
      const a = S.splitRef(anchor), b = S.splitRef(focus), out = [];
      for (let r = Math.min(a.row, b.row); r <= Math.max(a.row, b.row); r++)
        for (let c = Math.min(a.col, b.col); c <= Math.max(a.col, b.col); c++) out.push(S.colName(c) + r);
      return out;
    }
    function highlight() {
      for (const td of Object.values(tds)) td.removeAttribute("aria-selected");
      for (const ref of selected()) if (tds[ref]) tds[ref].setAttribute("aria-selected", "true");
    }
    function select(ref, extend) {
      if (!tds[ref]) return;
      if (extend && anchor) focus = ref; else anchor = focus = ref;
      name.textContent = anchor === focus ? anchor : `${anchor}:${focus}`;
      bar.value = rawOf(anchor);
      bar.readOnly = solution || !inputCell(anchor);
      dirty = false;
      highlight();
    }
    function move(rows, cols) {
      const a = S.splitRef(anchor);
      const ref = S.colName(a.col + cols) + (a.row + rows);
      if (!tds[ref]) return;
      select(ref);
      bar.select();
      tds[ref].scrollIntoView({block: "nearest", inline: "nearest"});
    }
    function remember() { history.push(JSON.stringify(entries)); if (history.length > 50) history.shift(); }
    function changed() { marks = {}; feedback.innerHTML = ""; save(key, entries); draw(); }
    function commit() {
      if (!dirty || !anchor || solution || !inputCell(anchor)) { dirty = false; return; }
      remember();
      const text = bar.value.trim();
      if (text) entries[anchor] = text; else delete entries[anchor];
      dirty = false;
      changed();
    }
    function undo() {
      if (solution || !history.length) return;
      entries = JSON.parse(history.pop());
      changed();
      if (anchor) select(anchor);
    }

    /* A block: its top row is copied down it. A single row: copied to the last yellow row. */
    function fillDown() {
      commit();
      if (solution) return;
      const cells = selected();
      if (!cells.length) { feedback.textContent = "Select the cells you want to copy first."; return; }
      const rows = cells.map(r => S.splitRef(r).row), first = Math.min(...rows);
      let last = Math.max(...rows);
      const sources = cells.filter(r => S.splitRef(r).row === first && inputCell(r) && entries[r] !== undefined);
      if (!sources.length) { feedback.textContent = "The top cells you selected are empty. Type a formula there first."; return; }
      remember();
      for (const source of sources) {
        const {col} = S.splitRef(source);
        let end = last;
        if (end === first) while (inputCell(S.colName(col) + (end + 1))) end++;
        for (let r = first + 1; r <= end; r++) {
          const ref = S.colName(col) + r;
          if (inputCell(ref)) entries[ref] = S.shift(entries[source], r - first, 0);
        }
      }
      changed();
    }

    function goalSeek() {
      commit();
      const set = setCell.value.trim().toUpperCase().replace(/\$/g, ""), change = byCell.value.trim().toUpperCase().replace(/\$/g, "");
      const target = Number(toValue.value);
      if (solution) return;
      if (!tds[set] || !String(rawOf(set)).startsWith("=")) { seekNote.textContent = "'Set cell' must be a cell with a formula in it."; return; }
      if (!inputCell(change) || String(entries[change] || "").startsWith("=")) { seekNote.textContent = "'By changing cell' must be a yellow cell without a formula."; return; }
      if (toValue.value.trim() === "" || !Number.isFinite(target)) { seekNote.textContent = "'To value' must be a number."; return; }
      const found = S.goalSeek(S.sheetCells(v, entries), set, target, change);
      if (found === null) { seekNote.textContent = `No answer found. Check that changing ${change} changes ${set}.`; return; }
      remember();
      entries[change] = String(found);
      changed();
      select(change);
      seekNote.textContent = `Done. ${change} is now ${found.toFixed(4)}. Do you need to round it?`;
    }

    function check() {
      commit();
      if (solution) toggleSolution();
      const result = S.markSheet(v, entries);
      marks = result.cells;
      draw();
      const wrong = Object.entries(result.cells).filter(([, why]) => why);
      if (!wrong.length) { feedback.innerHTML = `<div class="fb good">All ${result.total} cells are right. Well done!</div>`; return; }
      // the first cell with a mistake in it matters most: later ones often follow from it
      const [ref, why] = wrong.find(([, w]) => w !== "empty") || wrong[0];
      feedback.innerHTML = `<div class="fb bad"><b>${result.right} of ${result.total} cells are right.</b> Start with ${ref}: it ${esc(WHY[why] || "shows " + why + ". " + (ERRORS[why] || ""))}</div>`;
      select(ref);
      tds[ref].scrollIntoView({block: "center", inline: "nearest"});
    }

    function toggleSolution() {
      commit();
      solution = !solution;
      showButton.textContent = solution ? "Back to my work" : "Show solution";
      for (const b of [fillButton, seekButton, undoButton]) b.disabled = solution;
      seek.hidden = true;
      worked.hidden = !solution;
      worked.innerHTML = solution ? `<div class="kicker">Worked solution</div><ol>${v.worked.map(w => `<li>${esc(w)}</li>`).join("")}</ol>` : "";
      feedback.innerHTML = solution ? "This is the finished sheet. Click a cell to see its formula. Your own work is safe." : "";
      draw();
      select(anchor || firstInput);
    }

    // ---- mouse, touch and keys
    const refAt = e => e.target.closest && e.target.closest("td[data-ref]") && e.target.closest("td[data-ref]").dataset.ref;
    table.addEventListener("mousedown", e => {
      const ref = refAt(e);
      if (!ref) return;
      e.preventDefault();
      // clicking a cell while writing a formula puts its name in
      const before = bar.value.slice(0, bar.selectionStart);
      if (dirty && bar.value.startsWith("=") && /[=+\-*/^(,:&<>]\s*$/.test(before) && ref !== anchor) {
        bar.setRangeText(ref, bar.selectionStart, bar.selectionEnd, "end");
        bar.focus();
        return;
      }
      commit();
      select(ref, e.shiftKey);
      dragging = true;
      bar.focus({preventScroll: true});
      bar.select();
    });
    table.addEventListener("mouseover", e => { const ref = refAt(e); if (dragging && e.buttons === 1 && ref && ref !== focus) select(ref, true); });
    table.addEventListener("mouseup", () => { dragging = false; });
    bar.addEventListener("input", () => { dirty = true; });
    bar.addEventListener("keydown", e => {
      const command = e.ctrlKey || e.metaKey;
      if (command && e.key.toLowerCase() === "d") { e.preventDefault(); fillDown(); }
      else if (command && e.key.toLowerCase() === "z" && !dirty) { e.preventDefault(); undo(); }
      else if (e.key === "Enter") { e.preventDefault(); commit(); move(e.shiftKey ? -1 : 1, 0); }
      else if (e.key === "Tab" && anchor) { e.preventDefault(); commit(); move(0, e.shiftKey ? -1 : 1); }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); commit(); move(e.key === "ArrowDown" ? 1 : -1, 0); }
      else if (e.key === "Escape") { select(anchor); bar.select(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && !dirty && !solution && selected().length > 1) {
        e.preventDefault();
        remember();
        for (const ref of selected()) delete entries[ref];
        changed();
        bar.value = "";
      }
    });
    // on a phone the keyboard's "done" leaves the box without pressing Enter
    bar.addEventListener("blur", () => commit());

    draw();
    select(firstInput);
  }

  window.sheetPage = page;
})();
