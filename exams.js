/* Past papers: pick real exam questions by paper or by topic, answer on paper, then mark yourself with the marking scheme.
   The same file is used by the N5 and Higher sites. Data: data/papers.js (built by the scripts in papers/).
   Load both before app.js, which routes "#/exams/..." to EXAMS.page. */
(function () {
  "use strict";
  const P = window.PAPERS;
  const higher = /Higher/.test(document.title);
  const KEY = higher ? "haom-exams-v1" : "n5apps-exams-v1";
  let store;
  const load = () => {
    try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { store = {}; }
    store.history = store.history || [];
    store.done = store.done || {};          // question -> last score
  };
  load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private mode */ } };

  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  function add(parent, tag, attrs, html) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k.startsWith("on")) e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]);
    }
    if (html !== undefined) e.innerHTML = html;
    return parent.appendChild(e);
  }
  const button = (parent, label, onclick, cls = "") => add(parent, "button", {type: "button", class: "btn " + cls, onclick}, label);

  // ---------------------------------------------------------------- questions
  const Q = P.questions;
  const total = q => (higher ? q.parts.map(p => p[1]) : q.marks).reduce((a, b) => a + b, 0);
  const sum = keys => keys.reduce((n, k) => n + total(Q[k]), 0);
  const paperName = q => higher ? `${q.year}` : `${q.year} Paper ${q.paper}`;
  const name = q => `${paperName(q)} Question ${q.n}`;
  const marksText = n => `${n} mark${n === 1 ? "" : "s"}`;
  const calc = q => higher ? "" : q.paper === 1 ? `<span class="pill warn">No calculator</span>` : `<span class="pill">Calculator</span>`;
  const years = [...new Set(Object.values(Q).map(q => q.year))].sort((a, b) => b - a);
  const inPaper = (y, p) => Object.keys(Q).filter(k => Q[k].year === y && Q[k].paper === p).sort((a, b) => Q[a].n - Q[b].n);
  const inTopic = t => Object.keys(Q).filter(k => Q[k].codes.some(c => t.codes.includes(c)))
    .sort((a, b) => Q[b].year - Q[a].year || Q[a].paper - Q[b].paper || Q[a].n - Q[b].n);
  const TOPICS = [];
  P.groups.forEach((g, i) => g.topics.forEach((t, j) => TOPICS.push({id: `${i}-${j}`, unit: g.unit, name: t.name, codes: t.codes})));
  const timeAllowed = (y, p) => higher ? "2 hours 5 minutes" :
    y >= 2022 ? (p === 1 ? "50 minutes" : "1 hour 40 minutes") : (p === 1 ? "1 hour 5 minutes" : "2 hours");

  let app;
  const redraw = () => { page(app, ...location.hash.replace(/^#\/?/, "").split("/").slice(1)); window.scrollTo(0, 0); };

  function start(title, keys) {
    if (!keys.length) return;
    store.set = {title, keys, marking: false, ticks: {}, saved: false};
    save();
    if (location.hash === "#/exams/set") redraw(); else location.hash = "#/exams/set";
  }

  // ---------------------------------------------------------------- choosing
  function home() {
    app.innerHTML = `<h1>Past papers</h1>
      <p class="soft">Real SQA exam questions. Do them on paper. Then mark them yourself with the marking scheme.</p>`;
    if (store.set && !store.set.saved) {
      const c = add(app, "div", {class: "card ex-carry"}, `<strong>You have a set on the go:</strong> ${esc(store.set.title)}`);
      button(c, store.set.marking ? "Carry on marking" : "Carry on", () => { location.hash = "#/exams/set"; }, "primary");
    }
    add(app, "h2", {}, "Pick a whole paper");
    const grid = add(app, "div", {class: "grid"});
    for (const y of years) {
      const card = add(grid, "div", {class: "card"}, `<h3>${y}</h3>`);
      for (const p of higher ? [1] : [1, 2]) {
        const keys = inPaper(y, p);
        if (!keys.length) continue;
        const row = add(card, "div", {class: "ex-paper"});
        const label = higher ? "Start the paper" : `Paper ${p} ${p === 1 ? "(no calculator)" : "(calculator)"}`;
        button(row, label, () => start(higher ? `${y} paper` : `${y} Paper ${p}`, keys));
        add(row, "span", {class: "soft small"}, `${marksText(sum(keys))} · ${timeAllowed(y, p)}`);
      }
    }
    add(app, "h2", {}, "Pick by topic");
    for (const g of P.groups) {
      add(app, "p", {class: "kicker"}, esc(g.unit));
      const row = add(app, "div", {class: "row"});
      for (const t of TOPICS.filter(t => t.unit === g.unit)) {
        const n = inTopic(t).length;
        if (n) add(row, "a", {class: "btn", href: "#/exams/t/" + t.id}, `${esc(t.name)} <span class="soft">${n}</span>`);
      }
    }
    if (store.history.length) {
      history(app);
      const wipe = button(app, "Delete my past paper scores", () => {
        if (!wipe.dataset.sure) { wipe.dataset.sure = "1"; wipe.textContent = "Tap again to delete them"; return; }
        clear(); redraw();
      });
    }
    add(app, "p", {class: "soft small", style: "margin-top:28px"}, "Exam questions and marking instructions © Scottish Qualifications Authority.");
  }

  function history(parent) {
    load();
    if (!store.history.length) return;
    add(parent, "h2", {}, "My past paper scores");
    const box = add(parent, "div", {class: "scroll"});
    add(box, "table", {}, `<thead><tr><th>Date</th><th>Questions</th><th>Score</th></tr></thead><tbody>` +
      store.history.slice().reverse().map(x => `<tr><td>${esc(x.when)}</td><td>${esc(x.title)}</td><td>${x.score}/${x.total}</td></tr>`).join("") + "</tbody>");
  }
  function clear() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } load(); }

  function topicPage(id) {
    const t = TOPICS.find(x => x.id === id);
    if (!t) return home();
    const keys = inTopic(t);
    app.innerHTML = `<p><a href="#/exams">← Past papers</a></p><h1>${esc(t.name)}</h1>
      <p class="soft">Tick the questions you want. Then press Start.${higher ? "" : " A question can test more than one topic."}</p>`;
    const picked = new Set();
    const bar = add(app, "div", {class: "row ex-pick"});
    const go = button(bar, "", () => start(t.name, keys.filter(k => picked.has(k))), "primary");
    button(bar, "Pick 3 I have not done", () => {
      const left = keys.filter(k => !store.done[k]);
      const pool = (left.length ? left : keys).map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(x => x[1]);
      picked.clear(); pool.forEach(k => picked.add(k)); update();
    });
    button(bar, "Pick all", () => { keys.forEach(k => picked.add(k)); update(); });
    button(bar, "Clear", () => { picked.clear(); update(); });
    const list = add(app, "div", {class: "ex-list"});
    const boxes = {};
    const update = () => {
      for (const k of keys) boxes[k].checked = picked.has(k);
      go.textContent = picked.size ? `Start ${picked.size} question${picked.size === 1 ? "" : "s"} (${marksText(sum([...picked]))})` : "Start";
      go.disabled = !picked.size;
    };
    for (const k of keys) {
      const q = Q[k], d = store.done[k];
      const row = add(list, "label", {class: "card ex-row"});
      boxes[k] = add(row, "input", {type: "checkbox"});
      boxes[k].addEventListener("change", () => { if (boxes[k].checked) picked.add(k); else picked.delete(k); update(); });
      add(row, "strong", {}, name(q));
      add(row, "span", {class: "soft small"}, marksText(total(q)));
      add(row, "span", {}, calc(q) + (q.software ? `<span class="pill">Needs a computer</span>` : ""));
      if (d) add(row, "span", {class: "pill ex-last"}, `Last time ${d.score}/${d.total}`);
    }
    update();
  }

  // ---------------------------------------------------------------- doing
  const pictures = (parent, list, alt) => list.forEach((im, i) => {     // tap a picture to open it full size
    const a = add(parent, "a", {href: im.src, target: "_blank", rel: "noopener"});
    add(a, "img", {class: "ex-img", src: im.src, width: im.w, height: im.h, loading: "lazy", alt: `${alt}, picture ${i + 1}`});
  });

  function questionBits(card, q, showPictures) {
    if (showPictures) pictures(card, q.qp, name(q));
    else {
      const d = add(card, "details", {}, "<summary>Show the question again</summary>");
      pictures(d, q.qp, name(q));
    }
    if (higher && q.files.length) add(card, "p", {class: "links"},
      "Files for this question: " + q.files.map(([n, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(n)} ↗</a>`).join(" "));
    if (higher && q.booklet) {
      const d = add(card, "details", {}, `<summary>${q.year} data booklet (you need it for this question)</summary>`);
      pictures(d, P.booklets[q.year], `${q.year} data booklet`);
    }
  }

  function doing(set) {
    app.innerHTML = `<p><a href="#/exams">← Past papers</a></p><h1>${esc(set.title)}</h1>`;
    add(app, "div", {class: "step"}, `<p><strong>1.</strong> Write your answers on paper. Show all your working.</p>
      <p><strong>2.</strong> Do not look anything up in your notes.</p>
      <p><strong>3.</strong> When you have finished, press <strong>Finish and mark</strong>. You then get the marking scheme.</p>`);
    const bar = add(app, "div", {class: "row"});
    add(bar, "span", {class: "pill"}, `${set.keys.length} question${set.keys.length === 1 ? "" : "s"} · ${marksText(sum(set.keys))}`);
    if (document.getElementById("formulae") && !higher) button(bar, "Formulae list", () => document.getElementById("formulae").showModal());
    button(bar, "Print", () => {
      app.querySelectorAll("img.ex-img").forEach(i => i.setAttribute("loading", "eager"));
      Promise.all([...app.querySelectorAll("img.ex-img")].map(i => i.decode().catch(() => {}))).then(() => window.print());
    });
    for (const k of set.keys) {
      const q = Q[k];
      const card = add(app, "article", {class: "card q ex-q"});
      add(card, "div", {class: "head"}, `<h2>${name(q)}</h2><span><span class="pill">${marksText(total(q))}</span> ${calc(q)}</span>`);
      questionBits(card, q, true);
    }
    const end = add(app, "div", {class: "row"});
    const finish = button(end, "Finish and mark", () => {
      if (!finish.dataset.sure) {
        finish.dataset.sure = "1"; finish.textContent = "Tap again to see the marking scheme";
        setTimeout(() => { delete finish.dataset.sure; finish.textContent = "Finish and mark"; }, 5000);
        return;
      }
      set.marking = true; save(); redraw();
    }, "primary");
  }

  // ---------------------------------------------------------------- marking
  const score = (set, k) => {
    const t = set.ticks[k] || {};
    return higher ? Object.values(t).reduce((a, b) => a + b, 0) : Object.values(t).filter(Boolean).length;
  };
  const partTitle = p => p ? `Part (${esc(p.replace(/^([a-h]) \((\w+)\)$/, "$1)($2"))})` : "";

  /* N5: one tick box for each mark, in plain words */
  function tickBoxes(card, set, k, changed) {
    const q = Q[k], ticks = set.ticks[k] = set.ticks[k] || {};
    let part = null, box;
    q.scheme.marks.forEach(([p, text, eg], i) => {
      if (p !== part) {
        part = p;
        box = add(card, "div", {class: p ? "part" : ""}, p ? `<strong>${partTitle(p)}</strong>` : "");
        for (const [tp, tip] of q.scheme.tips) if (tp === p) add(box, "div", {class: "fb warn"}, esc(tip));
      }
      const row = add(box, "label", {class: "ex-mark"});
      const tick = add(row, "input", {type: "checkbox"});
      tick.checked = !!ticks[i];
      tick.addEventListener("change", () => { ticks[i] = tick.checked; changed(); });
      add(row, "span", {}, `${esc(text)}${eg ? `<small>${esc(eg)}</small>` : ""}<small class="ex-one">1 mark</small>`);
    });
    for (const [tp, tip] of q.scheme.tips) if (!q.scheme.marks.some(m => m[0] === tp)) add(card, "div", {class: "fb warn"}, esc(tip));
    const d = add(card, "details", {}, "<summary>See the official SQA marking instructions</summary>");
    pictures(d, q.mi, `SQA marking instructions for ${name(q)}`);
  }

  /* Higher: the SQA marking instructions, then how many marks for each part */
  function partScores(card, set, k, changed) {
    const q = Q[k], ticks = set.ticks[k] = set.ticks[k] || {};
    pictures(card, q.mi, `Marking instructions for ${name(q)}`);
    q.parts.forEach(([p, max], i) => {
      const row = add(card, "div", {class: "ex-score"});
      add(row, "strong", {}, p ? partTitle(p) : "This question");
      add(row, "span", {class: "soft small"}, "My marks:");
      const buttons = [];
      for (let n = 0; n <= max; n++) buttons.push(button(row, String(n), () => {
        ticks[i] = n;
        buttons.forEach((b, j) => { b.classList.toggle("on", j === n); b.setAttribute("aria-pressed", j === n); });
        changed();
      }));
      buttons.forEach((b, j) => { b.classList.toggle("on", ticks[i] === j); b.setAttribute("aria-pressed", ticks[i] === j); });
      add(row, "span", {class: "soft small"}, `out of ${max}`);
    });
  }

  function marking(set) {
    app.innerHTML = `<p><a href="#/exams">← Past papers</a></p><h1>Mark it: ${esc(set.title)}</h1>`;
    add(app, "div", {class: "step"}, higher ?
      `<p><strong>1.</strong> Check your work against the marking scheme. Each • is one mark.</p>
       <p><strong>2.</strong> Only give a mark if your working shows it.</p>
       <p><strong>3.</strong> Made a mistake early on, then used your wrong number correctly? You can still get the later marks.</p>
       <p><strong>4.</strong> Press the number of marks you got for each part.</p>` :
      `<p><strong>1.</strong> Tick a box only if your working shows it.</p>
       <p><strong>2.</strong> A different method that is correct still gets the mark.</p>
       <p><strong>3.</strong> Made a mistake early on, then used your wrong number correctly? You can still tick the later boxes.</p>
       <p><strong>4.</strong> A right answer with no working often gets no marks.</p>`);
    const bar = add(app, "div", {class: "timer"});
    const running = add(bar, "b", {"aria-live": "polite"});
    const totals = {};
    const changed = () => {
      running.textContent = `${set.keys.reduce((n, k) => n + score(set, k), 0)} / ${sum(set.keys)} marks`;
      for (const k of set.keys) if (totals[k]) totals[k].textContent = `${score(set, k)} / ${total(Q[k])}`;
      set.saved = false;
      save();
    };
    const wasSaved = set.saved;
    for (const k of set.keys) {
      const q = Q[k];
      const card = add(app, "article", {class: "card q ex-q"});
      const head = add(card, "div", {class: "head"}, `<h2>${name(q)}</h2>`);
      totals[k] = add(head, "span", {class: "pill"});
      questionBits(card, q, false);
      (higher ? partScores : tickBoxes)(card, set, k, changed);
    }
    changed();
    set.saved = wasSaved; save();
    const end = add(app, "div", {class: "row"});
    const done = button(end, "Save my score", () => {
      const unmarked = higher ? set.keys.reduce((n, k) => n + Q[k].parts.filter((p, i) => !(i in (set.ticks[k] || {}))).length, 0) : 0;
      if (unmarked && !done.dataset.sure) {
        done.dataset.sure = "1";
        done.textContent = `${unmarked} part${unmarked === 1 ? " has" : "s have"} no mark yet. Tap again to save anyway`;
        return;
      }
      const when = new Date().toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"});
      const entry = {when, title: set.title, score: set.keys.reduce((n, k) => n + score(set, k), 0), total: sum(set.keys)};
      if (set.saved) store.history.pop();     // saving the same set again replaces its score
      store.history.push(entry);
      for (const k of set.keys) store.done[k] = {score: score(set, k), total: total(Q[k])};
      set.saved = true; save();
      summary(set, entry);
    }, "primary");
    button(end, "Back to the questions", () => { set.marking = false; save(); redraw(); });
    add(app, "div", {id: "exSummary"});
  }

  function summary(set, entry) {
    const out = document.getElementById("exSummary");
    const pc = Math.round(100 * entry.score / entry.total);
    out.innerHTML = `<div class="card ex-sum"><h2>Score saved: ${entry.score} / ${entry.total} (${pc}%)</h2></div>`;
    const card = out.firstChild;
    const by = TOPICS.map(t => {
      const keys = set.keys.filter(k => Q[k].codes.some(c => t.codes.includes(c)));
      return {t, got: keys.reduce((n, k) => n + score(set, k), 0), of: sum(keys)};
    }).filter(x => x.of && x.got < x.of).sort((a, b) => a.got / a.of - b.got / b.of).slice(0, 4);
    if (by.length) {
      add(card, "p", {}, "Work on these next:");
      const list = add(card, "ul");
      for (const x of by) add(list, "li", {}, `<a href="#/exams/t/${x.t.id}">${esc(x.t.name)}</a> <span class="soft">(${x.got}/${x.of} on questions that include it)</span>`);
      add(card, "p", {class: "soft small"}, `Learn it first on the <a href="#/learn">Learn page</a>. Then try more <a href="#/practice">practice questions</a>.`);
    } else add(card, "p", {}, "Full marks. Well done!");
    add(card, "p", {}, `<a href="#/exams">Choose more past paper questions →</a>`);
    out.scrollIntoView({block: "start"});
  }

  function page(root, arg, sub) {
    app = root;
    load();
    const set = store.set;
    if (set && !set.keys.every(k => Q[k])) delete store.set;
    if (arg === "set" && store.set) return store.set.marking ? marking(store.set) : doing(store.set);
    if (arg === "t") return topicPage(sub);
    if (arg === "q" && Q[sub]) {             // one question, from a link: "#/exams/q/<key>"
      location.replace("#/exams/set");
      return start(name(Q[sub]), [sub]);
    }
    home();
  }

  const style = document.createElement("style");
  style.textContent = `.ex-img{max-width:100%;height:auto;background:#fff;border-radius:8px;padding:4px;display:block;margin:8px auto}
.ex-q h2{margin:0}
.ex-q details{margin:8px 0}
.ex-q summary{cursor:pointer;font-weight:600;color:var(--accent)}
.ex-paper{display:flex;flex-direction:column;align-items:flex-start;gap:2px;margin-top:10px}
.ex-carry{display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between}
.ex-pick{position:sticky;top:0;z-index:4;background:var(--bg);padding:10px 0}
.ex-list{display:grid;gap:8px}
.ex-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;padding:10px 14px;cursor:pointer}
.ex-row input,.ex-mark input{width:20px;height:20px;flex:none;accent-color:var(--accent)}
.ex-last{margin-left:auto}
.ex-mark{display:flex;gap:12px;align-items:flex-start;padding:9px 10px;border:1px solid var(--line);border-radius:10px;margin:8px 0;cursor:pointer}
.ex-mark:has(input:checked){background:var(--good-bg);border-color:var(--good)}
.ex-mark small{display:block;color:var(--soft);font-size:14px}
.ex-mark small.ex-one{font-size:12px}
.ex-score{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:10px 0}
.ex-score strong{min-width:110px}
.ex-score .btn{padding:5px 0;min-width:38px}
.ex-sum{margin-top:18px;scroll-margin-top:70px}
@media print{.ex-q{break-inside:avoid;border:0;padding:0}.ex-q details,.step,#nav,.search{display:none}.ex-img{max-width:100%}}`;
  document.head.appendChild(style);

  window.EXAMS = {page, history, clear};
})();
