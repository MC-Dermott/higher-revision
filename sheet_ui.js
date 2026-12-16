/* The spreadsheet, as a page ("#/sheet/<type>/<number>") or inside a lesson section.
   Formulas and marking are in sheet_engine.js; each type's questions are in data/sheet-<type>.js. */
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
    typed: "has the right answer, but it needs a formula. Start with =.",
    unrounded: "needs to be rounded to 2 decimal places. Type the rounded number.",
  };
  const ERRORS = {"#NAME?": "The spreadsheet does not know a word in it. Check the spelling.", "#CIRC!": "It uses its own answer (a circular reference).",
    "#DIV/0!": "It divides by zero.", "#ERROR!": "Check the brackets, commas and signs.", "#VALUE!": "It uses a cell that holds words.",
    "#REF!": "It points off the edge of the sheet.", "#NUM!": "The number is too big to work out."};

  const load = key => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; } };
  const save = (key, state) => { try { localStorage.setItem(key, JSON.stringify(state)); } catch (e) { /* storage off: keep going */ } };

  function format(v, fmt) {
    if (v === null) return "";
    if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
    if (typeof v !== "number") return v.error ? v.error : String(v);
    if (fmt === "percent") return (v * 100).toFixed(3) + "%";
    if (fmt === "money") return (Math.abs(v) < 0.005 ? 0 : v).toLocaleString("en-GB", {minimumFractionDigits: 2, maximumFractionDigits: 2});
    return String(Number(v.toPrecision(10)));
  }

  /* The app writes the question with **bold** and "- " lists. */
  function prose(text) {
    const bold = s => esc(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    return text.split(/\n\s*\n/).map(block => {
      const lines = block.split("\n").filter(Boolean), items = lines.filter(l => l.startsWith("- "));
      const rest = lines.filter(l => !l.startsWith("- ")).map(l => `<p>${bold(l)}</p>`).join("");
      return rest + (items.length ? `<ul>${items.map(l => `<li>${bold(l.slice(2))}</li>`).join("")}</ul>` : "");
    }).join("");
  }

  /* A type's questions are only fetched when someone opens one. */
  const waiting = {};
  function fetchType(id) {
    if (window.SHEET_DATA && window.SHEET_DATA[id]) return Promise.resolve(window.SHEET_DATA[id]);
    return waiting[id] || (waiting[id] = new Promise((done, fail) => {
      const script = el("script", {src: `data/sheet-${id}.js`});
      script.onload = () => done(window.SHEET_DATA[id]);
      script.onerror = () => { delete waiting[id]; script.remove(); fail(new Error("not loaded")); };
      document.head.appendChild(script);
    }));
  }

  /* A page of its own, or with {embed: true} a block inside a lesson section. */
  function page(app, type, number, {embed = false} = {}) {
    const token = app.sheetToken = {};
    app.innerHTML = `<p class="soft">Loading the spreadsheet…</p>`;
    // the pupil may have moved on while it loaded
    const still = () => app.sheetToken === token && app.isConnected && (embed || location.hash.startsWith("#/sheet/" + type.id));
    fetchType(type.id).then(
      list => { if (still()) show(app, type, list, number, embed); },
      () => { if (still()) app.innerHTML = `<p class="fb bad">The spreadsheet did not load. Check the internet and try again.</p>`; });
  }

  function show(app, type, list, number, embed) {
    const count = list.length;
    const index = Math.min(Math.max(parseInt(number, 10) || 1, 1), count) - 1;
    const q = list[index];
    const topicId = (window.BANK.topics.find(t => t.unit === type.unit && t.name === type.topic) || {}).id;
    const key = "haom-xl-" + q.id;
    const stored = load(key);
    let entries = stored.entries || {}, deleted = stored.deleted || null;
    let marks = {}, solution = false, history = [], tab = 0;
    let at = null, to = null;            // the selected block, as plain cell names on the shown sheet
    let editing = null, dirty = false;   // the cell being written, which may be on another sheet
    let drag = null;                     // "select", or {start, end} while putting a range into a formula

    app.innerHTML = "";
    if (embed) add(app, "div", {class: "kicker"}, `${esc(type.title)} · question ${index + 1} of ${count}`);
    else {
      add(app, "p", {class: "crumb"}, `<a href="#/${topicId ? "topic/" + topicId : "practice"}">← ${esc(type.topic)}</a>`);
      add(app, "h1", {}, esc(type.title));
      add(app, "p", {class: "soft"}, `Question ${index + 1} of ${count}`);
    }
    add(app, "div", {class: "card q"}, prose(q.text));
    add(app, "details", {class: "card q"}, `<summary>How to use this spreadsheet</summary><ul>
      <li>Click a yellow cell. Type. Press Enter. A formula starts with <b>=</b>.</li>
      <li>While you type a formula, click a cell to put its name in. Drag to put in a block of cells.</li>
      <li>To copy a row down: click the first cell, hold Shift and click the last cell of that row. Press <b>Fill down</b>. It fills to the bottom. To stop sooner, select down to where you want to stop first.</li>
      <li>A <b>$</b> keeps a cell name the same when you fill down, for example $C$6.</li>
      <li>Filled too far? Select the extra cells and press Delete.</li>
      <li><b>Goal Seek</b> changes one cell until another cell has the value you want.</li></ul>`);

    const tools = add(app, "div", {class: "xl-tools"});
    const name = add(tools, "output", {class: "xl-name"});
    const bar = add(tools, "input", {type: "text", class: "xl-bar", "aria-label": "Formula bar", autocomplete: "off", autocapitalize: "off", spellcheck: "false"});
    const fillButton = button(tools, "Fill down", () => fillDown());
    const seekButton = button(tools, "Goal Seek", () => { seek.hidden = !seek.hidden; });
    const rowButton = q.delete ? button(tools, "Delete row", () => deleteRow()) : null;
    const undoButton = button(tools, "Undo", () => undo());

    const seek = add(app, "div", {class: "card q xl-seek"});
    seek.hidden = true;
    const field = (label, value) => { const l = add(seek, "label", {}, label + " "); const i = add(l, "input", {type: "text", size: "7", autocapitalize: "characters"}); i.value = value; return i; };
    const setCell = field("Set cell", ""), toValue = field("To value", "0"), byCell = field("By changing cell", "");
    button(seek, "Seek", () => goalSeek(), "primary");
    const seekNote = add(seek, "p", {role: "status"});

    const tabs = add(app, "div", {class: "row xl-tabs", role: "tablist"});
    tabs.hidden = q.sheets.length < 2;
    const tabButtons = q.sheets.map((s, i) => button(tabs, esc(s.name), () => showSheet(i)));
    const wrap = add(app, "div", {class: "xl-wrap"});
    let table, tds = {};

    const actions = add(app, "div", {class: "row"});
    button(actions, "Check my answers", () => check(), "primary");
    const showButton = button(actions, "Show solution", () => toggleSolution());
    button(actions, "Start again", () => {
      if (!Object.keys(entries).length && !deleted) return;
      remember(); entries = {}; deleted = null; marks = {}; dirty = false; keep(); draw(); select(at);
      feedback.innerHTML = "Cleared. Press Undo to get your work back.";
    });
    const next = (index + 1) % count + 1;
    // inside a lesson the next question replaces this one, so the pupil stays in the lesson
    if (embed) button(actions, "Another question →", () => { page(app, type, next, {embed}); app.scrollIntoView({block: "start"}); });
    else add(actions, "a", {class: "btn", href: `#/sheet/${type.id}/${next}`}, "Another question →");
    add(actions, "a", {class: "btn", href: q.file, download: `${q.id}.xlsx`}, "Download for Excel");
    const feedback = add(app, "div", {class: "xl-feedback", role: "status"});
    const worked = add(app, "div", {class: "card q"});
    worked.hidden = true;

    const sheet = () => q.sheets[tab];
    const keyOf = (ref, i = tab) => S.keyOf(q, q.sheets[i], ref);
    let cells = S.layout(q, deleted);    // what is in each place now
    const meta = k => cells[k] || {};
    const inputCell = k => !!meta(k).input;
    const keep = () => save(key, {entries, deleted});
    const rawOf = k => {
      const c = meta(k);
      const raw = c.input ? (solution ? c.sol : entries[k]) : c.v;
      if (raw === undefined || raw === null) return "";
      return typeof raw === "number" ? String(c.fmt === "percent" ? Number((raw * 100).toPrecision(12)) + "%" : raw) : String(raw);
    };

    function showSheet(i) {
      // half way through a formula, a tab switches sheet without finishing it
      const carry = dirty && bar.value.startsWith("=");
      if (!carry) commit();
      tab = i;
      build();
      draw();
      if (carry) bar.focus({preventScroll: true}); else select(firstInput());
    }
    const firstInput = () => Object.keys(sheet().cells).find(r => sheet().cells[r].input) || S.colName(sheet().left) + sheet().first;

    function build() {
      const s = sheet();
      wrap.innerHTML = "";
      tds = {};
      at = to = null;
      tabButtons.forEach((b, i) => { b.classList.toggle("on", i === tab); b.setAttribute("aria-selected", i === tab); });
      table = add(wrap, "table", {class: "xl", role: "grid"});
      const letters = Array.from({length: s.cols - s.left + 1}, (_, i) => S.colName(s.left + i));
      const top = add(add(table, "thead"), "tr");
      add(top, "th");
      // a narrow column in the workbook is only a margin
      for (const c of letters) {
        const width = s.widths[c] || 10, margin = width < 6;
        add(top, "th", {class: margin ? "xl-margin" : "", style: `min-width:${margin ? 24 : Math.min(Math.max(width * 7, 80), 260)}px`}, c);
      }
      const body = add(table, "tbody");
      for (let r = s.first; r <= s.rows; r++) {
        const tr = add(body, "tr");
        add(tr, "th", {scope: "row"}, r);
        // a title or a note on a row of its own runs across the sheet
        const used = letters.filter(c => s.cells[c + r]), one = used.length === 1 && s.cells[used[0] + r];
        const spans = one && used[0] === letters[0] && !one.input && typeof one.v === "string" && one.v.length > 20;
        for (const c of spans ? [letters[0]] : letters) {
          tds[c + r] = add(tr, "td", {"data-ref": c + r});
          if (spans) { tds[c + r].setAttribute("colspan", letters.length); tds[c + r].dataset.span = "1"; }
        }
      }
      table.addEventListener("mousedown", pointerDown);
      table.addEventListener("mouseover", pointerOver);
    }

    function draw() {
      cells = S.layout(q, solution && q.delete ? q.delete.row : deleted);
      const values = solution ? S.solutionCells(q) : S.sheetCells(q, entries, deleted);
      const got = S.compute(values);
      for (const [ref, td] of Object.entries(tds)) {
        const k = keyOf(ref), c = meta(k);
        const value = k in values ? got.value(k) : null;
        td.textContent = format(value, c.fmt);
        td.className = [c.input ? "in" : "", c.head ? "xl-h" : "", td.dataset.span ? "xl-span" : "", typeof value === "number" ? "xl-n" : "",
          value && value.error ? "err" : "", !solution && c.input && k in marks ? (marks[k] ? "wrong" : "right") : ""].join(" ").trim();
      }
      highlight();
    }

    function selected() {
      if (!at) return [];
      const a = S.splitRef(at), b = S.splitRef(to), out = [];
      for (let r = Math.min(a.row, b.row); r <= Math.max(a.row, b.row); r++)
        for (let c = Math.min(a.col, b.col); c <= Math.max(a.col, b.col); c++) out.push(S.colName(c) + r);
      return out;
    }
    function highlight() {
      for (const td of Object.values(tds)) td.removeAttribute("aria-selected");
      for (const ref of selected()) if (tds[ref]) tds[ref].setAttribute("aria-selected", "true");
    }
    const label = () => (q.sheets.length > 1 ? sheet().name + "!" : "") + (at === to ? at : `${at}:${to}`);
    function select(ref, extend) {
      if (!tds[ref]) ref = firstInput();
      if (extend && at) to = ref; else at = to = ref;
      name.textContent = label();
      editing = keyOf(at);
      bar.value = rawOf(editing);
      bar.readOnly = solution || !inputCell(editing);
      dirty = false;
      highlight();
    }
    function move(rows, cols) {
      const a = S.splitRef(at);
      const ref = S.colName(a.col + cols) + (a.row + rows);
      if (!tds[ref]) return;
      select(ref);
      bar.select();
      tds[ref].scrollIntoView({block: "nearest", inline: "nearest"});
    }
    function remember() { history.push(JSON.stringify({entries, deleted})); if (history.length > 40) history.shift(); }
    function changed() { marks = {}; feedback.innerHTML = ""; keep(); draw(); }
    function commit() {
      if (!dirty || !editing || solution || !inputCell(editing)) { dirty = false; return; }
      remember();
      const text = bar.value.trim();
      if (text) entries[editing] = text; else delete entries[editing];
      dirty = false;
      changed();
    }
    /* After Enter or Tab on a formula begun on another sheet, go back to that sheet. */
    function finish(rows, cols) {
      const [ref, sheetName] = editing.split("!").reverse();
      const home = sheetName ? q.sheets.findIndex(s => s.name === sheetName) : 0;
      commit();
      if (home !== tab) { showSheet(home); select(ref); }
      move(rows, cols);
    }
    function undo() {
      if (solution || !history.length) return;
      ({entries, deleted} = JSON.parse(history.pop()));
      dirty = false;
      changed();
      select(at);
    }

    /* A block: its top row is copied down it. A single row: copied to the last yellow row. */
    function fillDown() {
      commit();
      if (solution) return;
      const picked = selected();
      if (!picked.length) { feedback.textContent = "Select the cells you want to copy first."; return; }
      const rows = picked.map(r => S.splitRef(r).row), first = Math.min(...rows), last = Math.max(...rows);
      const sources = picked.filter(r => S.splitRef(r).row === first && inputCell(keyOf(r)) && entries[keyOf(r)] !== undefined);
      if (!sources.length) { feedback.textContent = "The top cells you selected are empty. Type a formula there first."; return; }
      remember();
      for (const source of sources) {
        const {col} = S.splitRef(source);
        let end = last;
        if (end === first) while (inputCell(keyOf(S.colName(col) + (end + 1)))) end++;
        for (let r = first + 1; r <= end; r++) {
          const k = keyOf(S.colName(col) + r);
          if (inputCell(k)) entries[k] = S.shift(entries[keyOf(source)], r - first, 0);
        }
      }
      changed();
    }

    /* The frequency table: take one participant out; the rows below move up. */
    function deleteRow() {
      commit();
      const d = q.delete, row = at && S.splitRef(at).row;
      if (solution) return;
      if (deleted) { feedback.textContent = "You have already deleted a row. Press Undo to put it back."; return; }
      if (!row || row < d.from || row > d.to) { feedback.textContent = "Click a cell in the participant's row first."; return; }
      remember();
      for (const col of d.cols) {
        for (let r = row; r < d.to; r++) {
          if (entries[col + (r + 1)] === undefined) delete entries[col + r];
          else entries[col + r] = entries[col + (r + 1)];
        }
        delete entries[col + d.to];
      }
      deleted = row;
      changed();
      select(at);
    }

    function goalSeek() {
      commit();
      const tidy = input => input.value.trim().toUpperCase().replace(/\$/g, "");
      const set = tidy(setCell), change = tidy(byCell), target = Number(toValue.value);
      if (solution) return;
      if (!tds[set] || !rawOf(keyOf(set)).startsWith("=")) { seekNote.textContent = "'Set cell' must be a cell with a formula in it."; return; }
      if (!tds[change] || !inputCell(keyOf(change)) || String(entries[keyOf(change)] || "").startsWith("=")) { seekNote.textContent = "'By changing cell' must be a yellow cell without a formula."; return; }
      if (toValue.value.trim() === "" || !Number.isFinite(target)) { seekNote.textContent = "'To value' must be a number."; return; }
      const found = S.goalSeek(S.sheetCells(q, entries, deleted), keyOf(set), target, keyOf(change));
      if (found === null) { seekNote.textContent = `No answer found. Check that changing ${change} changes ${set}.`; return; }
      remember();
      entries[keyOf(change)] = String(found);
      changed();
      select(change);
      const fmt = meta(keyOf(change)).fmt;
      const shown = fmt === "percent" ? (found * 100).toFixed(4) + "%" : found.toFixed(4);
      seekNote.textContent = `Done. ${change} is now ${shown}.` + (fmt === "money" ? " Do you need to round it?" : "");
    }

    function goTo(k) {
      const [ref, sheetName] = k.split("!").reverse();
      const i = sheetName ? q.sheets.findIndex(s => s.name === sheetName) : 0;
      if (i !== tab) showSheet(i);
      select(ref);
      tds[ref].scrollIntoView({block: "center", inline: "nearest"});
    }

    function check() {
      commit();
      if (solution) toggleSolution();
      const result = S.markSheet(q, entries, deleted);
      marks = result.cells;
      draw();
      if (result.rowLeft) {
        feedback.innerHTML = `<div class="fb bad">First delete the right row: participant ${q.delete.who}. Click a cell in that row, then press Delete row.` +
          (deleted ? " Press Undo to put the wrong row back." : "") + `</div>`;
        return;
      }
      const wrong = Object.entries(result.cells).filter(([, why]) => why);
      if (!wrong.length) { feedback.innerHTML = `<div class="fb good">All ${result.total} cells are right. Well done!</div>`; return; }
      // the first cell with a mistake in it matters most: later ones often follow from it
      const [k, why] = wrong.find(([, w]) => w !== "empty") || wrong[0];
      goTo(k);
      feedback.innerHTML = `<div class="fb bad"><b>${result.right} of ${result.total} cells are right.</b> Start with ${esc(k)}: it ${esc(WHY[why] || "shows " + why + ". " + (ERRORS[why] || ""))}</div>`;
    }

    function toggleSolution() {
      commit();
      solution = !solution;
      showButton.textContent = solution ? "Back to my work" : "Show solution";
      for (const b of [fillButton, seekButton, undoButton, rowButton]) if (b) b.disabled = solution;
      seek.hidden = true;
      worked.hidden = !solution;
      worked.innerHTML = solution ? `<div class="kicker">Worked solution</div><ol>${q.worked.map(w => `<li>${prose(w)}</li>`).join("")}</ol>` : "";
      feedback.innerHTML = solution ? "This is the finished sheet. Click a cell to see its formula. Your own work is safe." : "";
      draw();
      select(at);
    }

    // ---- mouse, touch and keys
    const refAt = e => e.target.closest && e.target.closest("td[data-ref]") && e.target.closest("td[data-ref]").dataset.ref;
    const inserted = ref => {          // how a clicked cell is written into the formula
      const home = editing.includes("!") ? editing.split("!")[0] : "";
      return (q.sheets.length > 1 && sheet().name !== home ? sheet().name + "!" : "") + ref;
    };
    function pointerDown(e) {
      const ref = refAt(e);
      if (!ref) return;
      e.preventDefault();
      // clicking a cell while writing a formula puts its name in
      const before = bar.value.slice(0, bar.selectionStart);
      if (dirty && bar.value.startsWith("=") && /[=+\-*/^(,:&<>]\s*$/.test(before) && keyOf(ref) !== editing) {
        const start = bar.selectionStart;
        bar.setRangeText(inserted(ref), start, bar.selectionEnd, "end");
        bar.focus();
        drag = {start, end: bar.selectionStart, from: ref};
        return;
      }
      commit();
      select(ref, e.shiftKey);
      drag = "select";
      bar.focus({preventScroll: true});
      bar.select();
    }
    function pointerOver(e) {
      const ref = refAt(e);
      if (!drag || e.buttons !== 1 || !ref) return;
      if (drag === "select") { if (ref !== to) { to = ref; name.textContent = label(); highlight(); } return; }
      bar.setRangeText(inserted(drag.from) + (ref === drag.from ? "" : ":" + ref), drag.start, drag.end, "end");
      drag.end = bar.selectionStart;
    }
    bar.addEventListener("input", () => { dirty = true; });
    bar.addEventListener("keydown", e => {
      const command = e.ctrlKey || e.metaKey;
      if (command && e.key.toLowerCase() === "d") { e.preventDefault(); fillDown(); }
      else if (command && e.key.toLowerCase() === "z" && !dirty) { e.preventDefault(); undo(); }
      else if (e.key === "Enter") { e.preventDefault(); finish(e.shiftKey ? -1 : 1, 0); }
      else if (e.key === "Tab" && at) { e.preventDefault(); finish(0, e.shiftKey ? -1 : 1); }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); finish(e.key === "ArrowDown" ? 1 : -1, 0); }
      else if (e.key === "Escape") { select(at); bar.select(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && !dirty && !solution && selected().length > 1) {
        e.preventDefault();
        remember();
        for (const ref of selected()) if (inputCell(keyOf(ref))) delete entries[keyOf(ref)];
        changed();
        bar.value = "";
      }
    });
    // on a phone the keyboard's "done" leaves the box without pressing Enter
    bar.addEventListener("blur", e => { if (!(e.relatedTarget && tabs.contains(e.relatedTarget))) commit(); });
    // a tab press must not take the cursor out of the formula being written
    tabs.addEventListener("mousedown", e => e.preventDefault());

    build();
    draw();
    select(firstInput());
  }

  /* A lesson section's spreadsheets: one at a time, with buttons when there is a choice. */
  function inLesson(block, types) {
    const card = add(block, "div", {class: "card q xl-embed"});
    add(card, "h3", {}, "Have a go on the spreadsheet");
    let pick = null;
    if (types.length > 1) pick = add(card, "div", {class: "row"});
    const slot = add(card, "div");
    const open = i => {
      if (pick) [...pick.children].forEach((b, k) => { b.classList.toggle("on", k === i); b.setAttribute("aria-pressed", k === i); });
      page(slot, types[i], 1, {embed: true});
    };
    if (pick) types.forEach((t, i) => button(pick, esc(t.title), () => open(i)));
    open(0);
  }

  window.sheetPage = page;
  window.sheetsInLesson = inLesson;
})();
