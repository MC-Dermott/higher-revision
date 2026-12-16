(function () {
  "use strict";
  const B = window.BANK, GAPS = window.GAPS, {mark, isCorrect} = window.CHECK;
  const app = document.getElementById("app");
  const COLOURS = {"Finance": "var(--fin)", "Planning": "var(--geo)", "Modelling": "var(--num)", "Statistics": "var(--fin)", "Project": "var(--geo)"};
  const UNITS = Object.keys(COLOURS);
  const COURSE = B.topics.filter(t => !t.gym);
  const GYM = B.topics.filter(t => t.gym);
  // app topic -> past paper topic, where the names differ
  const PP_ALIAS = {"National Insurance": "National Insurance and Net Pay", "Area of a Circle": "Area",
    "Decimal Places": "Significant Figures and Decimal Places", "Significant Figures": "Significant Figures and Decimal Places",
    "Rounding": "Significant Figures and Decimal Places"};

  // ---------------------------------------------------------------- storage (this browser only)
  const KEY = "haom-revision-v1";
  let store;
  try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { store = {}; }
  store.done = store.done || {};      // question id -> true (right) / false
  store.flags = store.flags || {};
  store.tests = store.tests || [];
  store.best = store.best || {};      // Skill Gym best streaks
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private mode */ } };

  // ---------------------------------------------------------------- index
  const BYID = {};
  for (const t of B.topics) for (const l of t.levels) for (const q of l.questions) BYID[q.id] = {q, t, l};
  const allOf = t => t.levels.flatMap(l => l.questions);
  const stats = qs => ({n: qs.length, tried: qs.filter(q => q.id in store.done).length, right: qs.filter(q => store.done[q.id]).length});

  // ---------------------------------------------------------------- helpers
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  function el(tag, attrs, html) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k.startsWith("on")) e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]);
    }
    if (html !== undefined) e.innerHTML = html;
    return e;
  }
  const add = (parent, tag, attrs, html) => parent.appendChild(el(tag, attrs, html));
  const button = (parent, label, onclick, cls = "") => add(parent, "button", {type: "button", class: "btn " + cls, onclick}, label);
  function shuffle(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  /* n questions spread across the skills: unanswered first, then wrong, then right. */
  function pick(levels, n) {
    const rank = q => !(q.id in store.done) ? 0 : store.done[q.id] ? 2 : 1;
    const queues = shuffle(levels).map(l => shuffle(l.questions).sort((a, b) => rank(a) - rank(b)));
    const out = [], seen = new Set();
    while (out.length < n && queues.some(x => x.length)) {
      for (const queue of queues) {
        if (out.length >= n) break;
        const q = queue.shift();
        if (q && !seen.has(q.id)) { seen.add(q.id); out.push(q); }
      }
    }
    return out;
  }
  const partsOf = q => q.parts || [q];
  const optsFor = (q, part) => ({exact: BYID[q.id].t.exact, simplest: /simplest|simplify/i.test(q.text + (part.text || ""))});
  function placeholder(part) {
    const a = String(part.a);
    if (part.code === "xl") return "Type the formula, e.g. =SUM(B2:B9)";
    if (part.code === "r") return "Type the R command";
    if (part.dur) return "e.g. 2 hours 15 minutes";
    if (/^\d{2}:\d{2}$/.test(a)) return "24-hour time, e.g. 09:05";
    if (/^\d+ \d+\/\d+$/.test(a)) return "e.g. 2 3/4";
    if (/^\d+\/\d+$/.test(a)) return "e.g. 3/4";
    return "Your answer";
  }
  function tally() {
    const right = Object.values(store.done).filter(Boolean).length;
    document.getElementById("tally").textContent = right ? `${right} questions right` : "";
  }

  // ---------------------------------------------------------------- question card
  function header(card, q, number) {
    const {t, l} = BYID[q.id];
    const head = add(card, "div", {class: "head"});
    add(head, "h3", {}, `${number} · ${esc(t.name)}`);
    const right = add(head, "div", {class: "row"});
    add(right, "span", {class: "pill"}, esc(l.name));
    const flag = button(right, store.flags[q.id] ? "⚑ Flagged" : "⚐ Flag", () => {
      if (store.flags[q.id]) delete store.flags[q.id]; else store.flags[q.id] = true;
      flag.innerHTML = store.flags[q.id] ? "⚑ Flagged" : "⚐ Flag";
      save();
    });
    const words = add(card, "div", {}, q.text);
    if (q.img) {
      const img = add(card, "img", {src: q.img.src, width: q.img.w, height: q.img.h, alt: "Diagram for this question", loading: "lazy"});
      if (/(chart|diagram|graph|plot)s? above/i.test(q.text)) words.before(img);
    }
  }

  /* An answer input; returns a function giving the current answer. */
  /* A sentence with blanks: literal text, and a drop-down wherever there is a list of choices. */
  function sentence(parent, frame, initial, onChange) {
    const box = add(parent, "div", {class: "frame"}), blanks = [];
    for (const piece of frame) {
      if (typeof piece === "string") { box.appendChild(document.createTextNode(piece)); continue; }
      const s = add(box, "select", {"aria-label": "Blank " + (blanks.length + 1)});
      add(s, "option", {value: ""}, "choose…");
      for (const o of piece) add(s, "option", {value: o}, esc(o));
      blanks.push(s);
    }
    const value = () => {
      if (blanks.some(b => !b.value)) return "";
      let i = 0;
      return frame.map(p => typeof p === "string" ? p : blanks[i++].value).join("");
    };
    if (initial) {   // put a saved sentence back (test mode)
      const lists = frame.filter(p => typeof p !== "string");
      const combos = lists.reduce((all, list) => all.flatMap(c => list.map(o => [...c, o])), [[]]);
      const found = combos.find(c => { let i = 0; return frame.map(p => typeof p === "string" ? p : c[i++]).join("") === initial; });
      if (found) found.forEach((v, i) => { blanks[i].value = v; });
    }
    blanks.forEach(b => b.addEventListener("change", () => onChange && onChange(value())));
    return value;
  }

  function input(parent, part, name, initial, onChange) {
    if (part.frame) return sentence(parent, part.frame, initial, onChange);
    if (part.opts) {
      const box = add(parent, "div", {class: "answer"});
      for (const o of part.opts) {
        const label = add(box, "label", {class: "opt"});
        const r = add(label, "input", {type: "radio", name, value: o});
        r.checked = initial === o;
        r.addEventListener("change", () => onChange && onChange(o));
        add(label, "span", {}, esc(o));
      }
      return () => (box.querySelector("input:checked") || {}).value || "";
    }
    const box = add(parent, "input", {type: "text", placeholder: placeholder(part), "aria-label": "Your answer", autocomplete: "off"});
    box.value = initial || "";
    box.addEventListener("input", () => onChange && onChange(box.value));
    return () => box.value;
  }

  function solution(parent, part) {
    const box = el("div", {class: "sol"}, (part.sol || [`<p>${esc(part.a)}</p>`]).join(""));
    parent.appendChild(box);
    return box;
  }

  /* One part in practice mode: answer, step-by-step help, worked solution. */
  function practicePart(parent, q, part, key, report) {
    const wrap = add(parent, "div", {class: q.parts ? "part" : ""});
    if (q.parts) add(wrap, "div", {}, `<strong>${esc(part.label)}</strong> ${part.text}`);
    if (part.explain) {
      const out = el("div");
      button(wrap, "Show a model answer", e => {
        e.target.disabled = true;
        add(out, "div", {class: "sol"}, `<p>${esc(part.a)}</p>`);
      });
      wrap.appendChild(out);
      return;
    }
    const form = add(wrap, "form", {class: "answer"});
    const get = input(form, part, key);
    add(form, "button", {class: "btn primary", type: "submit"}, "Check");
    const help = add(wrap, "div", {class: "row"});
    const feedback = add(wrap, "div", {"aria-live": "polite"});
    const stepsBox = add(wrap, "div");
    const solBox = add(wrap, "div");
    let first = true, shown = 0;

    form.addEventListener("submit", e => {
      e.preventDefault();
      const answer = get();
      if (!answer.trim()) return;
      const r = mark(answer, part, optsFor(q, part));
      feedback.innerHTML = "";
      if (r.ok) add(feedback, "div", {class: "fb good"}, "✓ Correct");
      else {
        add(feedback, "div", {class: "fb bad"}, "✗ Not yet. Check your working and try again, or use the steps.");
        if (r.mistake) add(feedback, "div", {class: "fb warn"}, `<strong>Common mistake:</strong> ${r.mistake}`);
      }
      if (first) { first = false; report(r.ok); }   // only the first try counts
    });

    const steps = part.steps || [];
    if (steps.length) {
      const b = button(help, "Step-by-step help", () => {
        const s = steps[shown++];
        const box = add(stepsBox, "div", {class: "step"}, `<strong>Step ${shown} of ${steps.length}</strong>${s.p}`);
        const f = add(box, "form", {class: "answer"});
        const g = input(f, {a: s.a, dur: s.dur, opts: s.opts}, key + "s" + shown);
        add(f, "button", {class: "btn", type: "submit"}, "Check step");
        const out = add(f, "span", {"aria-live": "polite"});
        f.addEventListener("submit", e => {
          e.preventDefault();
          const ok = isCorrect(g(), s.a, typeof s.tol === "number" ? {tol: s.tol} : {});
          out.innerHTML = ok ? "✓ Correct" : `✗ Not quite <button type="button" class="btn">Show it</button>`;
          const reveal = out.querySelector("button");
          if (reveal) reveal.addEventListener("click", () => { out.textContent = "Answer: " + s.a; });
        });
        if (shown >= steps.length) b.disabled = true; else b.innerHTML = "Next step";
      });
    }
    const sb = button(help, "Worked solution", () => {
      sb.disabled = true;
      solution(solBox, part);
      if (first) { first = false; report(false); }
    });
  }

  function practiceCard(q, number, where = {}) {
    const card = el("article", {class: "card q"});
    header(card, q, number);
    if (q.widget) {
      // in a lesson the tool is on the page; elsewhere it is one tap away
      if (where.lesson) widgetFrame(card, q);
      else {
        const slot = add(card, "div");
        const b = button(slot, "Interactive working tool", () => { b.remove(); widgetFrame(slot, q); });
      }
    }
    proportionTable(card, q);
    toolButtons(card, q);
    plotButton(card, q, !!where.lesson);
    const results = {}, needed = partsOf(q).filter(p => !p.explain).length;
    partsOf(q).forEach((part, i) => practicePart(card, q, part, `${q.id}-${i}`, ok => {
      results[i] = ok;
      if (!ok) store.done[q.id] = false;
      else if (Object.keys(results).length === needed && Object.values(results).every(Boolean)) store.done[q.id] = true;
      save(); tally();
      if (store.done[q.id] && where.onRight) where.onRight();
    }));
    if (where.lesson) return card;
    const {t, l} = BYID[q.id];
    const foot = add(card, "div", {class: "row", style: "margin-top:12px"});
    const taught = lessonLink(l.base || l.name, t.id);
    if (taught) add(foot, "a", {class: "btn", href: taught}, "Stuck? Read the lesson");
    button(foot, "Try another like this", () => {
      const others = l.questions.filter(x => x.id !== q.id);
      if (!others.length) return;
      const next = practiceCard(pick([{questions: others}], 1)[0], number, where);
      card.replaceWith(next);
    });
    return card;
  }

  function runSet(title, intro, makeQuestions, back) {
    app.innerHTML = "";
    add(app, "p", {}, `<a href="${back}">← Back</a>`);
    app.querySelector("a").addEventListener("click", () => { if (location.hash === back) route(); });
    add(app, "h1", {}, esc(title));
    if (intro) add(app, "p", {class: "soft"}, intro);
    const list = add(app, "div");
    const fill = () => { list.innerHTML = ""; makeQuestions().forEach((q, i) => list.appendChild(practiceCard(q, i + 1))); };
    fill();
    button(app, "New set", () => { fill(); window.scrollTo(0, 0); }, "primary");
    window.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------- learn
  // A lesson is one flowing page: for each section, the method, worked examples, any simulation,
  // then a check question that can be swapped for a new one.
  const sectionLevels = section => section.refs.map(([id, skill]) =>
    B.topics.find(t => t.id === id).levels.find(l => l.name === skill));
  const sectionDone = section => sectionLevels(section).some(l => l.questions.some(q => store.done[q.id]));
  /* Where a skill is taught: "#/learn/<lesson>/<section number>", or "" if nowhere. */
  function lessonLink(skill, topicId) {
    for (const lesson of B.lessons) {
      const j = lesson.sections.findIndex(s => s.refs.some(([id, name]) => id === topicId && name === skill));
      if (j >= 0) return `#/learn/${lesson.id}/${j + 1}`;
    }
    return "";
  }

  function learn() {
    app.innerHTML = `<h1>Learn</h1><p class="soft">Read how to do it. Look at an example. Then try one yourself.</p>`;
    for (const u of [...UNITS, "Skills Gym"]) {
      add(app, "h2", {}, u);
      const grid = add(app, "div", {class: "grid"});
      for (const lesson of B.lessons.filter(x => x.unit === u)) {
        const checkable = lesson.sections.filter(s => s.refs.length), done = checkable.filter(sectionDone).length;
        add(grid, "a", {class: "card", href: "#/learn/" + lesson.id, style: `--unit:${COLOURS[u] || "var(--accent)"}`},
          `<h3>${esc(lesson.title)}</h3><div class="soft small">${lesson.sections.length} section${lesson.sections.length > 1 ? "s" : ""}</div>
           <div class="bar"><i style="width:${100 * done / (checkable.length || 1)}%"></i></div><div class="soft small">${done}/${checkable.length} checked</div>`);
      }
    }
  }

  function speakButton(parent, element) {
    if (!window.speechSynthesis) return;
    const b = button(parent, "🔈 Listen", () => {
      if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
      const u = new SpeechSynthesisUtterance(element.innerText);
      u.lang = "en-GB";
      speechSynthesis.speak(u);
    });
    b.title = "Read this to me (press again to stop)";
  }

  function workedExample(parent, example, predict) {
    const card = add(parent, "div", {class: "card q example"});
    add(card, "div", {}, example.intro);
    if (predict && example.lines.length) {
      const box = add(card, "div", {class: "predict"});
      add(box, "p", {}, `<strong>Guess first:</strong> ${esc(predict.q)}`);
      const row = add(box, "div", {class: "row"});
      const out = add(box, "div", {"aria-live": "polite"});
      // shuffled so the right choice is not always first
      for (const j of shuffle(predict.options.map((_, k) => k))) {
        button(row, esc(predict.options[j]), () => {
          out.innerHTML = "";
          add(out, "div", {class: "fb " + (j === predict.answer ? "good" : "bad")},
            j === predict.answer ? `✓ Yes. ${esc(predict.note)}` : "✗ Not that one. Read the question again.");
        });
      }
    }
    if (!example.lines.length) return;
    // a boxplot example: the pupil clicks through the drawing, one line at a time
    const sdList = /^<p>Σx =/.test(example.lines[0] || "") && example.intro.replace(/<[^>]+>/g, " ").match(/\d+(?:\.\d+)?(?:, \d+(?:\.\d+)?){4,}/);
    if (sdList && window.SIMS.sdSteps) return window.SIMS.sdSteps(add(card, "div", {class: "sol"}), sdList[0].split(", ").map(Number));
    const listed = /^<p>Ordered:/.test(example.lines[0] || "") && example.intro.replace(/<[^>]+>/g, " ").match(/\d+(?:\.\d+)?(?:, \d+(?:\.\d+)?){5,}/);
    if (listed && window.SIMS.quartileSteps) return window.SIMS.quartileSteps(add(card, "div", {class: "sol"}), listed[0].split(", ").map(Number));
    const five = (example.lines[0] || "").match(/lowest ([\d.]+), Q1 ([\d.]+), median ([\d.]+), Q3 ([\d.]+), highest ([\d.]+)/i);
    if (five && window.SIMS.boxplotSteps) {
      add(card, "div", {class: "sol"}, example.lines[0]);
      const [low, q1, med, q3, high] = five.slice(1).map(Number);
      return window.SIMS.boxplotSteps(add(card, "div", {class: "sol"}), {low, q1, med, q3, high});
    }
    const out = add(card, "div", {class: "sol", "aria-live": "polite"});
    const row = add(card, "div", {class: "row"});
    let shown = 0;
    const reveal = () => {
      add(out, "div", {}, example.lines[shown++]);
      if (shown >= example.lines.length) row.remove();
    };
    button(row, "Show next line", reveal, "primary");
    button(row, "Show the whole answer", () => { while (shown < example.lines.length) reveal(); });
  }

  /* Underlines the first use of each glossary word; tapping it shows the meaning. */
  function glossary(element, words) {
    for (const [word, meaning] of Object.entries(words || {})) {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const at = node.textContent.toLowerCase().indexOf(word);
        if (at < 0 || node.parentElement.closest(".term")) continue;
        const rest = node.splitText(at);
        rest.splitText(word.length);
        const term = el("button", {type: "button", class: "term", "aria-expanded": "false"}, esc(rest.textContent));
        term.addEventListener("click", () => {
          const open = term.nextElementSibling && term.nextElementSibling.classList.contains("meaning");
          if (open) term.nextElementSibling.remove(); else term.after(el("span", {class: "meaning"}, ` (${esc(meaning)}) `));
          term.setAttribute("aria-expanded", String(!open));
        });
        rest.replaceWith(term);
        break;
      }
    }
  }

  /* The app's own interactive working tool for a question, in a frame of its own. */
  function widgetFrame(parent, q) {
    const frame = add(parent, "iframe", {src: q.widget.src, class: "widget", height: q.widget.h, title: "Interactive working tool"});
    // fit the frame to the tool, which grows as the pupil works through it
    frame.addEventListener("load", () => {
      try {
        const body = frame.contentDocument.body;
        const fit = () => { frame.height = Math.max(140, Math.ceil(body.getBoundingClientRect().height) + 40); };
        new frame.contentWindow.ResizeObserver(fit).observe(body);
        fit();
      } catch (e) { /* opened straight from a file: keep the set height */ }
    });
  }

  /* Buttons for the multiplication and division scaffolds: the pupil types in the numbers. */
  const TOOLS = {multiply: {label: "× Multiplication scaffold", h: 520}, divide: {label: "÷ Division scaffold", h: 460}};
  function toolButtons(parent, q) {
    if (!q.tools) return;
    const row = add(parent, "div", {class: "row tools"});
    q.tools.forEach(op => {
      const slot = add(parent, "div");
      const b = button(row, TOOLS[op].label, () => {
        const open = b.getAttribute("aria-expanded") !== "true";
        b.setAttribute("aria-expanded", open);
        if (!slot.firstChild) widgetFrame(slot, {widget: {src: `widgets/tool-${op}.html`, h: TOOLS[op].h}});
        slot.hidden = !open;   // closing keeps the pupil's working
      });
      b.setAttribute("aria-expanded", "false");
    });
  }

  /* "Value of 1" table to fill in, for direct and inverse proportion questions. */
  function proportionTable(parent, q) {
    const {l} = BYID[q.id];
    const tbl = window.PROPORTION.tableFor(q, l.base || l.name);
    if (tbl) window.PROPORTION.render(parent, tbl);
  }

  /* Do-it-yourself tools under a question; the boxplot and quartile ones use the question's own data. */
  function plotButton(parent, q, openNow) {
    const {t, l} = BYID[q.id], skill = l.base || l.name;
    const lab = window.SKILL_LABS[`${t.id}/${skill}`] || window.SKILL_LABS[skill];
    if (!lab) return;
    const listed = /quartileLab|boxplotLab/.test(lab) && q.text.replace(/<[^>]+>/g, " ").match(/\d+(?:\.\d+)?(?:, \d+(?:\.\d+)?){5,}/);
    const slot = el("div", {class: "card"});
    const b = button(add(parent, "div", {class: "row tools"}), lab === "compareLab" ? "🗣️ Practise writing comparisons"
      : /quartileLab|boxplotLab/.test(lab) ? "✏️ Plot it yourself"
      : lab === "pertLab" ? "✏️ Fill in a PERT chart yourself" : lab === "ganttLab" ? "✏️ Draw a Gantt chart yourself"
      : /scatterLab|lineLab/.test(lab) ? "✏️ Plot one yourself" : lab === "stemLeafLab" ? "✏️ Build the diagram yourself" : "🛠️ Practise the method step by step", () => {
      const open = b.getAttribute("aria-expanded") !== "true";
      b.setAttribute("aria-expanded", open);
      if (!slot.firstChild) window.SIMS[lab](slot, lab === "stemLeafLab" ? window.parseStemLeaf(q.text) : /pertLab|ganttLab/.test(lab) ? window.parseNetwork(q.text) || undefined : listed ? listed[0].split(", ").map(Number) : undefined);
      slot.hidden = !open;
    });
    b.setAttribute("aria-expanded", "false");
    slot.hidden = true;
    parent.appendChild(slot);
    if (openNow && /boxplotLab|scatterLab|lineLab|quartileLab|stemLeafLab|pertLab|ganttLab/.test(lab)) b.click();   // in a lesson's check question the tool is already open; the pupil can close it
  }

  function checkBlock(parent, section, onRight) {
    const levels = sectionLevels(section);
    const box = add(parent, "div", {class: "check"});
    const head = add(box, "div", {class: "parthead"});
    add(head, "div", {class: "kicker"}, "Check you've got it");
    const slot = add(box, "div");
    let last = null;
    const fill = () => {
      const pool = levels.flatMap(l => l.questions).filter(q => !last || q.id !== last.id);
      last = pick([{questions: pool}], 1)[0];
      slot.innerHTML = "";
      slot.appendChild(practiceCard(last, "Check", {lesson: true, onRight}));
    };
    button(head, "↻ New question", fill, "primary");
    fill();
  }

  /* "Never miss" topics: came up in every exam since 2022 (site/never_miss.js, made from the past papers). */
  const NM = (window.NEVER_MISS || {items: []}).items;
  const nmLevels = (item, units) => item.from.flatMap(([id, skills]) => {
    const t = COURSE.find(x => x.id === id);
    return t && (!units || units.has(t.unit)) ? t.levels.filter(l => !l.noncalc && (!skills.length || skills.includes(l.name))) : [];
  });
  /* Topics in a random order, the ones worth more marks tending to come first. */
  const nmOrder = units => NM.filter(i => nmLevels(i, units).length)
    .map(i => ({i, k: -Math.log(Math.random()) / i.marksPerYear})).sort((a, b) => a.k - b.k).map(x => x.i);
  const neverMissIds = () => new Set(NM.flatMap(i => i.from.map(([id]) => id)));

  /* "In the exam" badge for a lesson: how often its topic came up in the exams since 2022 (site/never_miss.js). */
  function examBadge(lessonId) {
    const E = window.EXAM_FREQ;
    const names = E && E.lessons[lessonId];
    if (!names) return "";
    const n = E.years.length;
    const lines = names.map(name => {
      const t = E.topics[name];
      const marks = t.marksPerYear >= 1 ? `About ${Math.round(t.marksPerYear)} mark${Math.round(t.marksPerYear) > 1 ? "s" : ""} a year.` : "Only a few marks.";
      const how = t.sittings === n ? `<strong>Came up in all ${n} exams</strong> since ${E.years[0]}.`
        : `Came up in <strong>${t.sittings} of ${n}</strong> exams since ${E.years[0]}.`;
      const tip = t.sittings === n ? "Learn this one well." : t.sittings >= n - 1 ? "It nearly always comes up." : "It does not come up every year, but it can.";
      const grid = E.years.map(y => `<span class="yr ${t.years.includes(y) ? "in" : ""}" title="${y}${t.years.includes(y) ? ": came up" : ": did not come up"}">${String(y).slice(2)}</span>`).join("");
      return `<div class="examline"><div>${names.length > 1 ? `<b>${esc(name)}</b><br>` : ""}${how} ${marks} ${tip}</div>
        <div class="years" aria-label="Years it came up">${grid}</div></div>`;
    }).join("");
    return `<div class="card examfreq"><div class="kicker">In the exam</div>${lines}<p class="soft small">Based on the ${n} Higher Applications exams from ${E.years[0]} to ${E.years[n - 1]}.</p></div>`;
  }

  function lessonPage(id, number) {
    const lesson = B.lessons.find(x => x.id === id);
    if (!lesson) return learn();
    const extra = window.EXTRAS[lesson.id] || {};
    const extraFor = (s, j) => (extra.parts || []).find(x =>
      x.section ? x.section === j + 1 : s.refs.some(([, skill]) => skill === x.skill)) || {};
    const n = lesson.sections.length;
    const topicIds = [...new Set(lesson.sections.flatMap(s => s.refs.map(r => r[0])))];
    const colour = COLOURS[lesson.unit] || "var(--accent)";

    // every section is a page of its own; Spot the Mistake, where there is one, is the last page
    const spot = lesson.spot && lesson.spot.length ? lesson.spot : null;
    const titles = lesson.sections.map(x => x.title).concat(spot ? ["Spot the Mistake"] : []);
    const pages = titles.length;
    const part = parseInt(number, 10), onSection = part >= 1 && part <= pages;
    const href = j => `#/learn/${lesson.id}/${j}`;
    const done = j => j < n && sectionDone(lesson.sections[j]);
    app.innerHTML = "";

    /* The lesson's front page: what it is, then one button per section. */
    if (!onSection) {
      const hero = add(app, "section", {class: "hero", style: `--unit:${colour}`});
      const words = add(hero, "div", {}, `<p class="crumb"><a href="#/learn">All lessons</a> / ${esc(lesson.unit)}</p><h1>${esc(lesson.title)}</h1>` +
        (extra.summary ? `<p class="lead">${esc(extra.summary)}</p>` : "") +
        (extra.realWorld ? `<div class="card realworld"><div class="kicker">When would I use this?</div>${esc(extra.realWorld)}</div>` : "") +
        `<p class="row"><span class="pill">${n} section${n > 1 ? "s" : ""}</span>${lesson.worksheet ? '<span class="pill">Same as your class sheet</span>' : ""}</p>`);
      const badge = examBadge(lesson.id);
      if (badge) words.insertAdjacentHTML("beforeend", badge);
      const actions = add(words, "div", {class: "row"});
      add(actions, "a", {class: "btn primary", href: href(1)}, "Start the lesson →");
      button(actions, "Teach this lesson", () => { document.body.classList.add("teaching"); location.hash = href(1); });
      if (extra.art) add(hero, "div", {class: "art"}, extra.art);
      const list = add(app, "div", {class: "sections"});
      add(list, "h2", {}, "Sections");
      titles.forEach((title, j) => add(list, "a", {class: "card secbtn", href: href(j + 1), style: `--unit:${colour}`},
        `<span class="num">${j + 1}</span><strong>${esc(title)}</strong><i>${done(j) ? "✓ done" : "Open →"}</i>`));
      const foot = add(app, "div", {class: "row foot"});
      add(foot, "a", {class: "btn", href: "#/learn"}, "← All lessons");
      for (const t of topicIds.slice(0, 1)) add(foot, "a", {class: "btn", href: "#/topic/" + t}, "Go straight to practice →");
      return;
    }

    /* One section on its own page. */
    add(app, "div", {class: "lessonbar"}, `<p class="crumb"><a href="#/learn">All lessons</a> / <a href="#/learn/${lesson.id}">${esc(lesson.title)}</a> / Section ${part} of ${pages}</p>`);
    const layout = add(app, "div", {class: "lesson"});
    const side = add(layout, "aside");
    add(side, "div", {class: "kicker"}, "In this lesson");
    const contents = add(side, "div", {class: "contents"});
    const links = titles.map((title, j) => add(contents, "button", {type: "button", class: j + 1 === part ? "on" : "", onclick: () => { location.hash = href(j + 1); }},
      `<span>${j + 1}</span>${esc(title)}<i>${done(j) ? " ✓" : ""}</i>`));
    add(side, "p", {class: "small"}, `<a href="#/learn/${lesson.id}">← All sections</a>`);
    add(side, "div", {class: "kicker"}, "Then");
    for (const t of topicIds) add(side, "p", {class: "small"}, `<a href="#/topic/${t}">Practise ${esc(B.topics.find(x => x.id === t).name)}</a>`);

    button(side, "Teach this lesson", () => document.body.classList.add("teaching"));

    const main = add(layout, "article");
    button(main, "Leave teaching view", () => document.body.classList.remove("teaching"), "leave");
    lesson.sections.forEach((section, j) => {
      if (j + 1 !== part) return;
      const x = extraFor(section, j);
      const block = add(main, "section", {id: "s" + (j + 1), class: "partblock"});
      const head = add(block, "div", {class: "parthead"});
      add(head, "h2", {}, `<span class="num">${j + 1}</span> ${esc(section.title)}`);
      const body = el("div", {class: "teach"}, section.teach);
      if (section.teach) speakButton(head, body);
      if (x.big) add(block, "div", {class: "bigidea"}, `<span>Main idea</span><p>${esc(x.big)}</p>`);
      if (section.teach) { block.appendChild(body); glossary(body, extra.glossary); }
      if (x.figure) add(block, "figure", {class: "card q"}, x.figure + `<figcaption class="soft small">${esc(x.caption || "")}</figcaption>`);
      // pictures come first; the "have a go yourself" tools come after the worked examples
      const labNames = new Set([...(window.STATS_LABS || []), ...(window.NUMERACY_LABS || []), ...(window.GEOMETRY_LABS || []), ...(window.NETWORK_LABS || [])]
        .flatMap(([, , list]) => list.map(item => item[1])));
      const sims = [].concat(x.sim || []);
      for (const name of sims.filter(s => !labNames.has(s))) window.SIMS[name](add(block, "div", {class: "card q"}));
      section.examples.forEach((e, k) => {
        add(block, "div", {class: "kicker"}, section.examples.length > 1 ? `Worked example ${k + 1}` : "Worked example");
        workedExample(block, e, (x.predict || [])[k]);
      });
      for (const name of sims.filter(s => labNames.has(s))) window.SIMS[name](add(block, "div", {class: "card q"}));
      const sheets = (window.SHEETS || []).filter(t => t.lesson[0] === lesson.id && t.lesson[1] === section.title);
      if (sheets.length) window.sheetsInLesson(block, sheets);
      if (x.keyIdea) add(block, "div", {class: "keyidea"}, `<div class="kicker">Remember</div>${esc(x.keyIdea)}`);
      if (x.why) add(block, "details", {class: "card q"}, `<summary>Why? ${esc(x.why[0])}</summary><p>${esc(x.why[1])}</p>`);
      if (section.warnings.length) {
        add(block, "details", {class: "card q tips"},
          `<summary>⚠ Watch out!</summary>` +
          section.warnings.map(w => `<div class="fb warn">${w}</div>`).join(""));
      }
      if (section.refs.length) checkBlock(block, section, () => { links[j].querySelector("i").textContent = " ✓"; });
    });
    if (spot && part === pages) {      // Spot the Mistake: the pupil finds the error first, then looks
      const sec = add(main, "section", {class: "lessonpart"});
      add(sec, "h2", {}, "Spot the Mistake");
      add(sec, "p", {class: "soft"}, "Each answer has one common mistake. Work out the question yourself, find the mistake, then check.");
      lesson.spot.forEach((item, k) => {
        const card = add(sec, "div", {class: "card q"});
        add(card, "div", {class: "kicker"}, `Spot the mistake ${k + 1}`);
        add(card, "div", {}, item.q);
        const out = add(card, "div");
        const b = button(add(card, "div", {class: "row"}), "Show the mistake and a correct answer", () => {
          b.disabled = true;
          add(out, "div", {class: "sol"}, `<p><strong>The mistake:</strong> ${item.mistake}</p><p><strong>A correct answer:</strong> ${item.fix}</p>`);
        });
      });
    }
    const foot = add(main, "div", {class: "row foot"});
    if (part > 1) add(foot, "a", {class: "btn", href: href(part - 1)}, `← ${esc(titles[part - 2])}`);
    else add(foot, "a", {class: "btn", href: `#/learn/${lesson.id}`}, "← All sections");
    if (part < pages) add(foot, "a", {class: "btn primary", href: href(part + 1)}, `Next: ${esc(titles[part])} →`);
    else for (const t of topicIds.slice(0, 1)) add(foot, "a", {class: "btn primary", href: "#/topic/" + t}, "Now practise →");
  }

  // ---------------------------------------------------------------- pages
  function topicCards(parent, topics, href, extra = () => "") {
    const grid = add(parent, "div", {class: "grid"});
    for (const t of topics) {
      const s = stats(allOf(t));
      add(grid, "a", {class: "card", href: href(t), style: `--unit:${COLOURS[t.unit] || "var(--accent)"}`},
        `<h3>${esc(t.name)}</h3><div class="soft small">${t.levels.length} skill${t.levels.length > 1 ? "s" : ""}</div>
         <div class="bar"><i style="width:${100 * s.right / s.n}%"></i></div><div class="soft small">${s.right}/${s.n} right</div>${extra(t)}`);
    }
  }

  function home() {
    const count = COURSE.reduce((n, t) => n + allOf(t).length, 0);
    app.innerHTML = `<h1>Revise Higher Applications of Maths</h1>
      <p class="soft">Learn it. Practise it. Then test yourself.</p>
      <p class="row"><span class="pill">${count} course questions</span><span class="pill">${COURSE.length} topics</span><span class="pill">${GAPS.length} common-error areas</span></p>
      <div class="grid">
        <a class="card" href="#/learn"><h3>Learn</h3><p class="soft">See how to do it, one step at a time.</p></a>
        <a class="card" href="#/practice"><h3>Practice</h3><p class="soft">Try questions. Get help if you are stuck.</p></a>
        <a class="card" href="#/gaps"><h3>Gap Buster</h3><p class="soft">Fix the mistakes people often make in the exam.</p></a>
        <a class="card" href="#/test"><h3>Test</h3><p class="soft">Timed, no help, marked at the end with what to revise.</p></a>
        <a class="card" href="#/exams"><h3>Past Papers</h3><p class="soft">Real exam questions, by year or topic. Mark them yourself.</p></a>
        <a class="card" href="#/gym"><h3>Skills Gym</h3><p class="soft">Quick practice with spreadsheet formulas and R code.</p></a>
      </div>
      <p class="soft small" style="margin-top:24px">Your work is saved on this device only. Nothing is sent away.</p>`;
  }

  const practiceFilter = {never: false};   // kept while the pupil moves between topics
  function practice() {
    app.innerHTML = `<h1>Practice</h1>`;
    const row = add(app, "div", {class: "row"});
    add(row, "span", {class: "soft"}, "Mixed set of 10:");
    for (const u of ["All units", ...UNITS]) {
      button(row, u, () => {
        const topics = COURSE.filter(t => u === "All units" || t.unit === u);
        runSet(`Mixed set: ${u}`, "10 questions from different topics.",
          () => shuffle(topics).slice(0, 10).concat(shuffle(topics)).slice(0, 10).map(t => pick([shuffle(t.levels)[0]], 1)[0]), "#/practice");
      }, u === "All units" ? "primary" : "");
    }
    const flagged = Object.keys(store.flags).filter(id => BYID[id]);
    const wrong = Object.keys(store.done).filter(id => !store.done[id] && BYID[id]);
    const row2 = add(app, "div", {class: "row", style: "margin-top:8px"});
    button(row2, `Not yet right (${wrong.length})`, () => runSet("Not yet right", "Questions you got wrong before.",
      () => shuffle(wrong.filter(id => !store.done[id])).slice(0, 10).map(id => BYID[id].q), "#/practice")).disabled = !wrong.length;
    button(row2, `Flagged (${flagged.length})`, () => runSet("Flagged", "",
      () => flagged.map(id => BYID[id].q), "#/practice")).disabled = !flagged.length;

    const nmOf = {};
    for (const item of NM) for (const [id] of item.from) (nmOf[id] = nmOf[id] || []).push(item.name);
    const filters = add(app, "div", {class: "row", style: "margin-top:8px"}), grid = add(app, "div");
    const draw = () => {
      filters.innerHTML = "";
      if (NM.length) {
        const nb = button(filters, "⭐ Never miss only", () => { practiceFilter.never = !practiceFilter.never; draw(); }, practiceFilter.never ? "primary" : "");
        nb.setAttribute("aria-pressed", practiceFilter.never);
        nb.title = `Topics that came up in every Higher exam since ${window.NEVER_MISS.first}`;
      }
      grid.innerHTML = "";
      if (practiceFilter.never) add(grid, "p", {class: "soft"}, `These topics came up in <strong>every</strong> Higher exam since ${window.NEVER_MISS.first} (${window.NEVER_MISS.years} exams). Learn these first.`);
      for (const u of UNITS) {
        const list = COURSE.filter(t => t.unit === u && (!practiceFilter.never || nmOf[t.id]));
        if (!list.length) continue;
        add(grid, "h2", {}, u);
        topicCards(grid, list, t => "#/topic/" + t.id, t => nmOf[t.id] ? `<div class="small nm"><span class="pill">⭐ Never miss</span> ${esc(nmOf[t.id].join(", "))}</div>` : "");
      }
    };
    draw();

    // past paper skills with no generated questions yet
    const covered = new Set(B.topics.map(t => PP_ALIAS[t.name] || t.name));
    const extra = Object.keys(B.pastPapers).filter(k => !covered.has(k.split("|")[1]));
    if (extra.length) {
      add(app, "h2", {}, "Past papers only");
      add(app, "p", {class: "soft"}, "No practice questions yet. Here are real exam questions with the answers.");
      for (const k of extra) papers(app, k.split("|")[1], B.pastPapers[k]);
    }
  }

  function papers(parent, name, links) {
    const d = add(parent, "details", {class: "card"});
    add(d, "summary", {}, `${esc(name)} <span class="soft small">· ${links.length} past paper questions</span>`);
    add(d, "div", {class: "links"}, links.map(l => `<a class="btn" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(""));
  }

  function topic(id) {
    const t = B.topics.find(x => x.id === id);
    if (!t) return practice();
    app.innerHTML = `<p><a href="#/practice">← All topics</a></p><h1>${esc(t.name)}</h1>`;
    const actions = add(app, "div", {class: "row"});
    button(actions, "A mix of everything", () => runSet(t.name, "", () => pick(t.levels, 8), "#/topic/" + t.id), "primary");
    const taught = lessonLink(t.levels[0].name, t.id);
    if (taught) add(actions, "a", {class: "btn", href: taught.replace(/\/\d+$/, "")}, "Read the lesson");
    add(app, "h2", {}, "Or one skill at a time");
    const grid = add(app, "div", {class: "grid"});
    for (const l of t.levels) {
      const s = stats(l.questions);
      const a = add(grid, "a", {class: "card", href: "#/topic/" + t.id, style: `--unit:${COLOURS[t.unit] || "var(--accent)"}`},
        `<h3>${esc(l.name)}</h3><div class="bar"><i style="width:${100 * s.right / s.n}%"></i></div><div class="soft small">${s.right}/${s.n} right</div>`);
      a.addEventListener("click", e => { e.preventDefault(); runSet(l.name, esc(t.name), () => pick([l], 6), "#/topic/" + t.id); });
    }
    const sheets = (window.SHEETS || []).filter(x => x.unit === t.unit && x.topic === t.name);
    if (sheets.length) {
      add(app, "h2", {}, "On a spreadsheet");
      const cards = add(app, "div", {class: "grid"});
      for (const type of sheets)
        add(cards, "a", {class: "card", href: "#/sheet/" + type.id, style: `--unit:${COLOURS[t.unit] || "var(--accent)"}`},
          `<h3>${esc(type.title)}</h3><div class="soft small">${type.count} questions</div>`);
    }
    const wanted = PP_ALIAS[t.name] || t.name;
    const key = [t.unit + "|" + wanted, ...Object.keys(B.pastPapers)].find(k => B.pastPapers[k] && k.split("|")[1] === wanted);
    if (key) { add(app, "h2", {}, "Real SQA questions"); papers(app, wanted, B.pastPapers[key]); }
  }

  const gapLevels = g => g.from.flatMap(([name, skills]) => {
    const t = COURSE.find(x => x.name === name);
    return t.levels.filter(l => !skills.length || skills.includes(l.name));
  });

  /* "#/gaps" lists the units; "#/gaps/<unit>" lists the gaps in that unit. */
  function gaps(unit) {
    const inUnit = u => GAPS.filter(x => x.unit === u);
    if (!UNITS.includes(unit) || !inUnit(unit).length) {
      app.innerHTML = `<h1>Gap Buster</h1><p class="soft">These are mistakes people often make. Choose a unit.</p>`;
      const list = add(app, "div", {class: "sections"});
      for (const u of UNITS.filter(u => inUnit(u).length))
        add(list, "a", {class: "card secbtn", href: "#/gaps/" + u, style: `--unit:${COLOURS[u] || "var(--accent)"}`},
          `<strong>${esc(u)}</strong><i>${inUnit(u).length} gaps →</i>`);
      return;
    }
    app.innerHTML = `<p class="crumb"><a href="#/gaps">Gap Buster</a> / ${esc(unit)}</p><h1>${esc(unit)} gaps</h1>` +
      `<p class="soft">Read the tip. Then try some questions.</p>`;
    for (const g of inUnit(unit)) {
      const levels = gapLevels(g), s = stats(levels.flatMap(l => l.questions));
      const card = add(app, "div", {class: "card q"});
      add(card, "h3", {}, esc(g.title));
      add(card, "p", {}, esc(g.tip));
      const row = add(card, "div", {class: "row"});
      button(row, "Bust this gap", () => runSet(g.title, `<strong>Tip:</strong> ${esc(g.tip)}`, () => pick(levels, 6), "#/gaps/" + unit), "primary");
      add(row, "span", {class: "soft small"}, `${esc(g.cite)} · ${s.right} right so far`);
    }
    add(add(app, "div", {class: "row foot"}), "a", {class: "btn", href: "#/gaps"}, "← All units");
  }

  // ---------------------------------------------------------------- timed test
  let clock = null, test = null;
  const stopClock = () => { clearInterval(clock); clock = null; };

  const testMode = {nm: false};
  function testSetup() {
    app.innerHTML = `<h1>Timed test</h1><p class="soft">There is no help. You get your marks at the end. Each part is worth 1 point.</p>`;
    const chosen = new Set(UNITS);
    add(app, "h2", {}, "Units");
    add(app, "p", {class: "soft"}, "Tick every unit you want in the test.");
    const row = add(app, "div", {class: "row"});
    for (const u of UNITS) {
      const label = add(row, "label", {class: "btn tick on"});
      const box = add(label, "input", {type: "checkbox"});
      label.append(" " + u);
      box.checked = true;
      box.addEventListener("change", () => {
        if (box.checked) chosen.add(u); else chosen.delete(u);
        label.classList.toggle("on", box.checked);
        warn.textContent = "";
      });
    }
    if (NM.length) {
      add(app, "h2", {}, "Never miss");
      const nmLabel = add(app, "label", {class: "btn tick" + (testMode.nm ? " on" : "")});
      const nmBox = add(nmLabel, "input", {type: "checkbox"});
      nmLabel.append(" ⭐ Never-miss topics only");
      nmBox.checked = testMode.nm;
      nmBox.addEventListener("change", () => { testMode.nm = nmBox.checked; nmLabel.classList.toggle("on", nmBox.checked); warn.textContent = ""; });
      add(app, "p", {class: "soft"}, `Only the topics from the units you ticked that came up in every exam since ${window.NEVER_MISS.first}. The topics that earn the most marks come up most often.`);
    }
    add(app, "h2", {}, "Length");
    const row2 = add(app, "div", {class: "row"});
    const warn = add(app, "p", {class: "soft"});
    for (const [label, n, mins] of [["Short: 10 questions, 20 minutes", 10, 20], ["Full: 20 questions, 45 minutes", 20, 45]]) {
      button(row2, label, () => {
        if (!chosen.size) { warn.textContent = "Choose at least one unit."; return; }
        if (!testMode.nm) return startTest(COURSE.filter(t => chosen.has(t.unit)), n, mins);
        const topics = NM.map(i => ({levels: nmLevels(i, chosen)}));
        if (!topics.some(t => t.levels.length)) { warn.textContent = "None of the ticked units has never-miss topics."; return; }
        let order = [];          // one question per topic first, then go round again
        while (order.length < n) order = order.concat(nmOrder(chosen).map(i => topics[NM.indexOf(i)]));
        startTest(order.slice(), n, mins, order);
      }, "primary");
    }
  }

  /* One question per topic where possible, from exam-style skills or the harder half of the skills. */
  function startTest(topics, n, mins, order = []) {
    while (order.length < n) order = order.concat(shuffle(topics));
    const used = new Set(), questions = [];
    for (const t of order) {
      if (questions.length >= n) break;
      const usual = t.levels.filter(l => !l.noncalc);   // the non-calculator copies are for practice
      const exam = usual.filter(l => l.exam);
      const levels = exam.length ? exam : usual.slice(Math.floor(usual.length / 2));
      const pool = levels.flatMap(l => l.questions).filter(q => !used.has(q.id) && partsOf(q).some(p => !p.explain));
      if (!pool.length) continue;
      const q = shuffle(pool)[0];
      used.add(q.id);
      questions.push(q);
    }
    test = {questions, answers: {}, ends: Date.now() + mins * 60000};
    app.innerHTML = "";
    const bar = add(app, "div", {class: "timer"});
    const time = add(bar, "b", {role: "timer"});
    const finish = button(bar, "Finish and mark", () => {
      if (finish.dataset.sure) return markTest();
      finish.dataset.sure = "1";
      finish.textContent = "Tap again to finish";
      setTimeout(() => { delete finish.dataset.sure; finish.textContent = "Finish and mark"; }, 4000);
    }, "primary");
    questions.forEach((q, i) => {
      const card = add(app, "article", {class: "card q"});
      header(card, q, i + 1);
      card.querySelector(".head .row").remove();      // no skill name or flag in a test
      partsOf(q).forEach((part, j) => {
        if (part.explain) return;
        const wrap = add(card, "div", {class: q.parts ? "part" : ""});
        if (q.parts) add(wrap, "div", {}, `<strong>${esc(part.label)}</strong> ${part.text}`);
        const box = add(wrap, "div", {class: "answer"});
        input(box, part, `t-${q.id}-${j}`, "", v => { test.answers[`${q.id}-${j}`] = v; });
      });
    });
    const tick = () => {
      const left = Math.max(0, Math.round((test.ends - Date.now()) / 1000));
      time.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
      time.classList.toggle("low", left < 120);
      if (!left) markTest();
    };
    stopClock();
    clock = setInterval(tick, 500);
    tick();
    window.scrollTo(0, 0);
  }

  function markTest() {
    stopClock();
    const {questions, answers} = test;
    let score = 0, total = 0;
    const byTopic = {};
    const cards = questions.map((q, i) => {
      const {t} = BYID[q.id];
      const card = el("article", {class: "card q"});
      header(card, q, i + 1);
      let all = true;
      partsOf(q).forEach((part, j) => {
        if (part.explain) return;
        const given = answers[`${q.id}-${j}`] || "";
        const r = mark(given, part, optsFor(q, part));
        total++; score += r.ok ? 1 : 0; all = all && r.ok;
        const s = byTopic[t.id] = byTopic[t.id] || {right: 0, n: 0};
        s.n++; s.right += r.ok ? 1 : 0;
        const wrap = add(card, "div", {class: q.parts ? "part" : ""});
        if (q.parts) add(wrap, "div", {}, `<strong>${esc(part.label)}</strong> ${part.text}`);
        add(wrap, "div", {class: "fb " + (r.ok ? "good" : "bad")},
          `${r.ok ? "✓" : "✗"} Your answer: ${given ? esc(given) : "<em>blank</em>"}${r.ok ? "" : ` · Correct answer: ${esc(part.a)}`}`);
        if (r.mistake) add(wrap, "div", {class: "fb warn"}, `<strong>Common mistake:</strong> ${r.mistake}`);
        const d = add(wrap, "details");
        add(d, "summary", {}, "Worked solution");
        solution(d, part);
      });
      store.done[q.id] = all;
      return card;
    });
    store.tests.push({when: new Date().toISOString().slice(0, 10), score, total});
    store.tests = store.tests.slice(-20);
    save(); tally();
    app.innerHTML = `<h1>${score} out of ${total}</h1><p class="soft">${Math.round(100 * score / total)}% on this test.</p>`;
    const weak = Object.entries(byTopic).filter(([, s]) => s.right < s.n);
    if (weak.length) {
      add(app, "h2", {}, "Revise next");
      const row = add(app, "div", {class: "row"});
      for (const [id] of weak) add(row, "a", {class: "btn", href: "#/topic/" + id}, esc(B.topics.find(t => t.id === id).name));
    }
    add(app, "h2", {}, "Your marking");
    cards.forEach(c => app.appendChild(c));
    add(app, "a", {class: "btn primary", href: "#/results"}, "See all results");
    test = null;
    window.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------- skill gym
  function gym() {
    app.innerHTML = `<h1>Skills Gym</h1><p class="soft">10 quick questions on spreadsheet formulas and R code. Type the formula or command, or choose an answer.</p>`;
    for (const t of GYM) {
      const card = add(app, "div", {class: "card q"});
      add(card, "h3", {}, esc(t.name));
      const row = add(card, "div", {class: "row"});
      const levels = t.levels.filter(l => !(l.questions[0] && l.questions[0].parts));   // the gym asks one quick question at a time
      for (const l of levels) button(row, esc(l.name), () => drill(t, l.name, [l]));
      if (levels.length > 1) button(row, "Mixed", () => drill(t, "Mixed", levels), "on");
      const best = store.best[t.id];
      if (best) add(card, "div", {class: "soft small", style: "margin-top:8px"}, `Best run in a row: ${best}`);
    }
  }

  function drill(t, label, levels) {
    const qs = shuffle(pick(levels, 10));
    let i = 0, right = 0, streak = 0;
    function next() {
      app.innerHTML = "";
      add(app, "p", {}, `<a href="#/gym" class="quit">← Skills Gym</a>`);
      app.querySelector(".quit").addEventListener("click", e => { e.preventDefault(); gym(); });
      if (i >= qs.length) {
        add(app, "h1", {}, `${right} out of ${qs.length}`);
        add(app, "p", {class: "soft"}, `${esc(t.name)} · ${esc(label)}`);
        button(add(app, "div", {class: "row"}), "Go again", () => drill(t, label, levels), "primary");
        return;
      }
      const q = qs[i], part = partsOf(q)[0];
      add(app, "p", {class: "row"}, `<span class="pill">${esc(t.name)}</span><span class="pill">Question ${i + 1} of ${qs.length}</span><span class="pill">In a row: ${streak}</span>`);
      const card = add(app, "article", {class: "card q"});
      add(card, "div", {}, q.text);
      if (q.img) add(card, "img", {src: q.img.src, width: q.img.w, height: q.img.h, alt: "Diagram for this question"});
      if (q.widget) {
        const slot = add(card, "div");
        const b = button(slot, "Interactive working tool", () => { b.remove(); widgetFrame(slot, q); });
      }
      toolButtons(card, q);
      const form = add(card, "form", {class: "answer"});
      const get = input(form, part, q.id);
      const go = add(form, "button", {class: "btn primary", type: "submit"}, "Check");
      const out = add(card, "div", {"aria-live": "polite"});
      let marked = false;
      form.addEventListener("submit", e => {
        e.preventDefault();
        if (marked) { i++; return next(); }
        if (!get().trim()) return;
        marked = true;
        const r = mark(get(), part, optsFor(q, part));
        store.done[q.id] = r.ok;
        if (r.ok) { right++; streak++; store.best[t.id] = Math.max(store.best[t.id] || 0, streak); } else streak = 0;
        save(); tally();
        add(out, "div", {class: "fb " + (r.ok ? "good" : "bad")}, r.ok ? "✓ Correct" : `✗ The answer is ${esc(part.a)}${typeof part.tol === "number" ? ` (anything from ${+(part.a - part.tol).toFixed(3)} to ${+(part.a + part.tol).toFixed(3)} is accepted)` : ""}`);
        if (!r.ok) solution(out, part);
        go.textContent = "Next";
        go.focus();
      });
      const first = form.querySelector("input");
      if (first) first.focus();
    }
    next();
    window.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------- results
  // ---------------------------------------------------------------- revise: checklist and planner
  const RATINGS = [["Not yet", "✗"], ["Nearly", "~"], ["Got it", "✓"]];
  const checkKey = (t, l) => t.id + "|" + l.name;
  const checkOf = (t, l) => (store.check || {})[checkKey(t, l)] || 0;
  const reviseLevels = t => t.levels.filter(l => !l.noncalc);
  const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const parseDay = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const nice = d => `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${d.toLocaleString("en-GB", {month: "short"})}`;

  function revise(sub, arg) {
    app.innerHTML = `<h1>Revise</h1>`;
    const tabs = add(app, "p", {class: "row rv-tabs"});
    for (const [id, label] of [["", "📅 Revision planner"], ["checklist", "✅ Revision checklist"], ["outcomes", "🎯 Learning outcomes"]])
      add(tabs, "a", {class: "btn" + ((sub || "") === id ? " primary" : ""), href: "#/revise" + (id ? "/" + id : "")}, label);
    add(tabs, "a", {class: "btn", href: "#/exams"}, "📄 Past papers");
    if (sub === "checklist") checklist();
    else if (sub === "outcomes") window.OUTCOMES_PAGE.page(add(app, "div"), arg);
    else planner();
  }

  /* A tick list of every skill. Pupils rate themselves; the results from Practice are shown beside it. */
  function checklist() {
    store.check = store.check || {};
    const all = COURSE.flatMap(t => reviseLevels(t).map(l => ({t, l})));
    const total = all.length, got = all.filter(({t, l}) => checkOf(t, l) === 2).length;
    add(app, "p", {class: "soft"}, "Rate each skill: ✗ Not yet, ~ Nearly, ✓ Got it. The planner gives the topics you have not got yet more sessions.");
    const sum = add(app, "div", {class: "card"});
    const summary = () => { sum.innerHTML = `<h3>${all.filter(({t, l}) => checkOf(t, l) === 2).length} of ${total} skills ticked</h3>
      <div class="bar"><i style="width:${100 * all.filter(({t, l}) => checkOf(t, l) === 2).length / total}%"></i></div>`; };
    summary();
    for (const u of UNITS) {
      add(app, "h2", {}, u);
      for (const t of COURSE.filter(x => x.unit === u)) {
        const levels = reviseLevels(t);
        const box = add(app, "details", {class: "card", style: `--unit:${COLOURS[u]}`});
        const head = add(box, "summary", {});
        const count = () => `${levels.filter(l => checkOf(t, l) === 2).length}/${levels.length} got it`;
        const label = add(head, "strong", {}, esc(t.name));
        const note = add(head, "span", {class: "soft small", style: "margin-left:10px"}, count());
        for (const l of levels) {
          const s = stats(l.questions), row = add(box, "div", {class: "row", style: "align-items:center;margin:6px 0"});
          add(row, "span", {style: "flex:1 1 220px"}, esc(l.name) + (s.tried ? ` <span class="soft small">· ${s.right}/${s.tried} right in practice</span>` : ""));
          const seg = add(row, "span", {class: "row"});
          const draw = () => {
            seg.innerHTML = "";
            RATINGS.forEach(([name, mark], v) => button(seg, `${mark} ${name}`, () => {
              store.check[checkKey(t, l)] = v; save(); draw(); note.textContent = count(); summary();
            }, checkOf(t, l) === v ? "on" : "").setAttribute("aria-pressed", checkOf(t, l) === v));
          };
          draw();
        }
        add(box, "p", {}, `<a class="btn" href="#/topic/${t.id}">Practise ${esc(t.name)}</a> ` + (lessonLink(t.levels[0].name, t.id) ? `<a class="btn" href="${lessonLink(t.levels[0].name, t.id).replace(/\/\d+$/, "")}">Read the lesson</a>` : ""));
      }
    }
  }

  /* The planner: from today to the exam, a session on each study day. Topics with skills not yet ticked come up more often. */
    function planWeights(units) {
    const nm = neverMissIds();
    return COURSE.filter(t => units.includes(t.unit)).map(t => {
      const ls = reviseLevels(t), left = ls.filter(l => checkOf(t, l) < 2).length / ls.length;
      return {t, w: Math.max(0.15, left * 3) + (nm.has(t.id) ? 0.6 : 0), weak: ls.filter(l => checkOf(t, l) < 2)};
    });
  }

  function makePlan(p) {
    const today = parseDay(dayKey(new Date())), exam = parseDay(p.exam), days = [];
    for (let d = new Date(today); d < exam; d.setDate(d.getDate() + 1))
      if (p.days.includes(d.getDay())) days.push(new Date(d));
    const items = planWeights(p.units);
    const credit = new Map(items.map(x => [x.t.id, 0])), visits = new Map(), plan = [];
    let last = null;
    days.forEach((d, i) => {
      const left = days.length - i;
      let session;
      if (left === 1 || (left === 2 && days.length > 3)) session = left === 1 ? {kind: "last"} : {kind: "test", full: true};
      else if (i > 0 && i % 6 === 5) session = {kind: "test", full: false};
      if (!session) {
        const total = items.reduce((a, x) => a + x.w, 0);
        items.forEach(x => credit.set(x.t.id, credit.get(x.t.id) + x.w));
        const pick1 = [...items].sort((a, b) => credit.get(b.t.id) - credit.get(a.t.id)).find(x => x.t.id !== last) || items[0];
        credit.set(pick1.t.id, credit.get(pick1.t.id) - total);
        const n = visits.get(pick1.t.id) || 0;
        visits.set(pick1.t.id, n + 1);
        last = pick1.t.id;
        session = {kind: "topic", id: pick1.t.id, n};
      }
      plan.push({date: dayKey(d), ...session});
    });
    return plan;
  }

  function planner() {
    const p = store.plan || (store.plan = {exam: "", days: [1, 2, 3, 4, 5], mins: 30, units: [...UNITS], done: {}});
    const form = add(app, "div", {class: "card"});
    add(form, "h3", {}, "Make a plan");
    const examInput = add(form, "p", {}, `<label>Exam date <input type="date" id="rv-exam"></label>`).querySelector("input");
    examInput.value = p.exam; examInput.min = dayKey(new Date());
    add(form, "p", {class: "soft", style: "margin-bottom:4px"}, "Days you can revise:");
    const dayRow = add(form, "div", {class: "row"});
    [1, 2, 3, 4, 5, 6, 0].forEach(d => {
      const lab = add(dayRow, "label", {class: "btn tick" + (p.days.includes(d) ? " on" : "")}), box = add(lab, "input", {type: "checkbox"});
      lab.append(" " + DAY_NAMES[d]); box.checked = p.days.includes(d);
      box.addEventListener("change", () => { p.days = box.checked ? [...new Set([...p.days, d])] : p.days.filter(x => x !== d); lab.classList.toggle("on", box.checked); });
    });
    add(form, "p", {class: "soft", style: "margin-bottom:4px"}, "Units to revise:");
    const unitRow = add(form, "div", {class: "row"});
    UNITS.forEach(u => {
      const lab = add(unitRow, "label", {class: "btn tick" + (p.units.includes(u) ? " on" : "")}), box = add(lab, "input", {type: "checkbox"});
      lab.append(" " + u); box.checked = p.units.includes(u);
      box.addEventListener("change", () => { p.units = box.checked ? [...new Set([...p.units, u])] : p.units.filter(x => x !== u); lab.classList.toggle("on", box.checked); });
    });
    add(form, "p", {}, `<label>Minutes a session <select id="rv-mins">${[20, 30, 45, 60].map(m => `<option value="${m}"${m === p.mins ? " selected" : ""}>${m}</option>`).join("")}</select></label>`);
    const warn = add(form, "p", {class: "soft"});
    add(form, "p", {class: "soft small"}, "Topics with skills you have not ticked in the checklist come up more often, and never-miss topics get extra sessions.");
    button(form, p.plan ? "Make my plan again" : "Make my plan", () => {
      p.exam = examInput.value; p.mins = +form.querySelector("#rv-mins").value;
      if (!p.exam || parseDay(p.exam) <= parseDay(dayKey(new Date()))) { warn.textContent = "Choose an exam date after today."; return; }
      if (!p.days.length) { warn.textContent = "Choose at least one day."; return; }
      if (!p.units.length) { warn.textContent = "Choose at least one unit."; return; }
      p.plan = makePlan(p);
      if (!p.plan.length) { warn.textContent = "There are no study days before the exam. Pick more days or a later date."; return; }
      p.done = p.done || {}; save(); revise();
    }, "primary");
    if (!p.plan) { save(); return; }
    save();
    drawPlan(p);
  }

  function drawPlan(p) {
    const today = dayKey(new Date()), done = n => p.plan.filter(s => p.done[s.date]).length;
    const days = Math.round((parseDay(p.exam) - parseDay(today)) / 86400000);
    const head = add(app, "div", {class: "card"});
    const sum = () => { head.innerHTML = `<h3>${days} day${days === 1 ? "" : "s"} to your exam · ${done()} of ${p.plan.length} sessions done</h3><div class="bar"><i style="width:${100 * done() / p.plan.length}%"></i></div>`; };
    sum();
    let week = "";
    for (const s of p.plan) {
      const d = parseDay(s.date), mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      const wk = dayKey(mon);
      if (wk !== week) { week = wk; add(app, "h2", {}, `Week of ${nice(mon)}`); }
      const t = s.kind === "topic" ? B.topics.find(x => x.id === s.id) : null;
      const row = add(app, "div", {class: "card q", style: `--unit:${t ? COLOURS[t.unit] : "var(--accent)"}` + (s.date === today ? ";outline:2px solid var(--accent)" : "")});
      const top = add(row, "label", {class: "row", style: "align-items:center;gap:10px"}), box = add(top, "input", {type: "checkbox", style: "width:20px;height:20px"});
      box.checked = !!p.done[s.date];
      box.addEventListener("change", () => { p.done[s.date] = box.checked; save(); sum(); row.style.opacity = box.checked ? .6 : 1; });
      row.style.opacity = box.checked ? .6 : 1;
      const tag = s.date === today ? " · today" : s.date < today && !p.done[s.date] ? " · missed" : "";
      add(top, "strong", {}, `${nice(d)}${tag}`);
      const links = add(row, "p", {class: "row", style: "margin:8px 0 0"});
      if (t) {
        const weak = reviseLevels(t).filter(l => checkOf(t, l) < 2).map(l => l.name);
        const lesson = lessonLink(t.levels[0].name, t.id);
        add(row, "div", {}, `<strong>${esc(t.name)}</strong> · ${p.mins} minutes<br>` + (s.n === 0
          ? `Read the lesson, then practise the skills you have not got yet${weak.length ? ": " + esc(weak.slice(0, 3).join(", ")) : ""}.`
          : s.n % 3 === 2 ? "Do a mixed set on this topic, then tick off what you can do in the checklist."
            : `Practise${weak.length ? " " + esc(weak.slice(0, 2).join(" and ")) : " this topic"} until you get them right without help.`));
        if (lesson) add(links, "a", {class: "btn", href: lesson.replace(/\/\d+$/, "")}, "Read the lesson");
        add(links, "a", {class: "btn", href: "#/topic/" + t.id}, "Practise");
      } else if (s.kind === "test") {
        add(row, "div", {}, `<strong>Timed test</strong> · ${s.full ? "Full: 20 questions, 45 minutes" : "Short: 10 questions, 20 minutes"}<br>Do it with no help, then look at what to revise.`);
        add(links, "a", {class: "btn", href: "#/test"}, "Start a test");
      } else {
        add(row, "div", {}, `<strong>Last look</strong><br>Go through the checklist, fix anything marked "Not yet", and have a look at the Gap Buster mistakes. Then rest.`);
        add(links, "a", {class: "btn", href: "#/revise/checklist"}, "Checklist");
        add(links, "a", {class: "btn", href: "#/gaps"}, "Gap Buster");
      }
    }
    button(add(app, "p", {}, ""), "Clear my plan", () => { delete p.plan; p.done = {}; save(); revise(); });
  }

  function results() {
    app.innerHTML = `<h1>Results</h1><p class="soft">Saved on this device only.</p>`;
    const rows = COURSE.map(t => ({t, s: stats(allOf(t))})).filter(r => r.s.tried)
      .sort((a, b) => a.s.right / a.s.tried - b.s.right / b.s.tried);
    if (!rows.length) add(app, "p", {}, `Nothing yet. <a href="#/practice">Start practising</a> and the topics you need to work on will show here.`);
    else {
      add(app, "h2", {}, "Topics, weakest first");
      for (const {t, s} of rows) {
        add(app, "a", {class: "card q", href: "#/topic/" + t.id, style: `--unit:${COLOURS[t.unit]}`},
          `<h3>${esc(t.name)}</h3><div class="bar"><i style="width:${100 * s.right / s.tried}%"></i></div>
           <div class="soft small">${s.right} right out of ${s.tried} tried</div>`);
      }
    }
    if (store.tests.length) {
      add(app, "h2", {}, "Tests");
      add(app, "table", {}, `<thead><tr><th>Date</th><th>Score</th></tr></thead><tbody>` +
        store.tests.slice().reverse().map(x => `<tr><td>${esc(x.when)}</td><td>${x.score}/${x.total}</td></tr>`).join("") + "</tbody>");
    }
    window.EXAMS.history(app);
    add(app, "h2", {}, "Start again");
    const clear = button(app, "Clear all my answers", () => {
      if (!clear.dataset.sure) { clear.dataset.sure = "1"; clear.textContent = "Tap again to delete everything"; return; }
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      window.EXAMS.clear();
      window.OUTCOMES_PAGE.clear();
      store = {done: {}, flags: {}, tests: [], best: {}};
      tally(); results();
    });
  }

  // ---------------------------------------------------------------- routing
  function route() {
    stopClock(); test = null;
    if (window.speechSynthesis) speechSynthesis.cancel();
    const [page = "", arg, sub] = location.hash.replace(/^#\/?/, "").split("/");
    const pages = {"": home, outcomes: () => location.replace("#/revise/outcomes" + (arg ? "/" + arg : "")), learn: () => arg ? lessonPage(arg, sub) : learn(), practice, topic: () => topic(arg), gaps: () => gaps(arg), sheet: () => {
      const type = (window.SHEETS || []).find(x => x.id === arg);
      return type ? window.sheetPage(app, type, sub) : practice();
    }, test: testSetup, revise: () => revise(arg, sub), exams: () => window.EXAMS.page(app, arg, sub), gym, results};
    const inLesson = page === "learn" && !!arg;
    document.body.classList.toggle("wide", inLesson || page === "sheet");
    if (!inLesson) document.body.classList.remove("teaching");
    // "#/topic/<id>/s2" or "#/gym/<id>/s2" (from the search box) goes straight to one skill
    const skill = /^s(\d+)$/.exec(sub || ""), found = skill && B.topics.find(t => t.id === arg), level = found && found.levels[+skill[1]];
    if (level && page === "topic") runSet(level.name, esc(found.name), () => pick([level], 6), "#/topic/" + found.id);
    else if (level && page === "gym") drill(found, level.name, [level]);
    else (pages[page] || home)();
    const here = page === "topic" || page === "sheet" ? "practice" : page === "exams" ? "revise" : page;
    document.querySelectorAll("#nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#/" + here));
    tally();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  window.addEventListener("keydown", e => { if (e.key === "Escape") document.body.classList.remove("teaching"); });
  // clicking the tab you are already on goes back to that tab's start
  document.getElementById("nav").addEventListener("click", e => {
    if (e.target.getAttribute("href") === (location.hash || "#/")) route();
  });
  window.addEventListener("beforeunload", e => { if (test) { e.preventDefault(); e.returnValue = ""; } });

  const root = document.documentElement;
  const setTheme = m => { root.dataset.theme = m; };
  setTheme(store.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  document.getElementById("themeBtn").addEventListener("click", () => {
    store.theme = root.dataset.theme === "dark" ? "light" : "dark";
    setTheme(store.theme); save();
  });
  document.getElementById("formulaeBtn").addEventListener("click", () => document.getElementById("formulae").showModal());
  route();
})();
