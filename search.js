/* Site search: units, topics, skills, lessons, common mistakes, past papers and pages.
   The same file is used by the N4, N5, N5 Numeracy and Higher sites. The index is built from the question bank in the page,
   so it stays up to date when the bank is rebuilt. Load it after app.js. */
(function () {
  "use strict";
  const B = window.BANK, GAPS = window.GAPS || [];
  const top = document.querySelector("header .top");
  if (!B || !top) return;
  const higher = /Higher/.test(document.title);

  const plain = s => String(s == null ? "" : s).replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/gi, " ");
  const norm = s => plain(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "").replace(/[^a-z0-9%£]+/g, " ").trim();
  const deep = v => typeof v === "string" ? v : v && typeof v === "object" ? Object.values(v).map(deep).join(" ") : "";
  const words = s => { const n = norm(s); return n ? n.split(" ") : []; };

  /* what pupils type -> what the site calls it */
  const ALIAS = {sd: "standard deviation", sdt: "speed distance time", ni: "national insurance", hp: "hire purchase",
    iqr: "quartile", pert: "network", bodmas: "order operations", pythag: "pythagoras", "%": "percentages",
    percent: "percentage", percents: "percentages", maths: "", revision: ""};

  const STOP = new Set(["a", "an", "the", "of", "and", "or", "to", "in", "on", "for", "how", "do", "i", "find", "work", "out", "with"]);

  // ---------------------------------------------------------------- index
  const items = [];
  const add = (kind, title, context, hash, extra, opts) => items.push(Object.assign({
    kind, title, context, hash, t: words(title), c: words(context + " " + kind), b: words(extra || "")}, opts));
  const course = B.topics.filter(t => !t.gym && !t.assess);
  const units = [...new Set(B.topics.filter(t => !t.assess).map(t => t.unit))];

  for (const u of units) {
    const list = B.topics.filter(t => t.unit === u && !t.assess);
    const gym = list.every(t => t.gym);
    add("Unit", u, `${list.length} topic${list.length > 1 ? "s" : ""}`, gym ? "#/gym" : "#/practice", list.map(t => t.name).join(" "), {find: gym ? "" : u});
  }

  for (const t of B.topics) {
    if (t.assess) continue;
    add("Topic", t.name, t.unit, t.gym ? "#/gym" : "#/topic/" + t.id, "", {find: t.gym ? t.name : ""});
    t.levels.forEach((l, i) => {
      const quick = t.gym && !(l.questions[0] && l.questions[0].parts);
      add("Skill", l.name, `${t.unit} · ${t.name}`, `#/${quick ? "gym" : "topic"}/${t.id}/s${i}`);
    });
  }

  for (const l of B.lessons || []) {
    const sections = l.sections.map(s => s.title).concat(l.spot && l.spot.length ? ["Spot the Mistake"] : []);
    add("Lesson", l.title, l.unit, "#/learn/" + l.id, sections.join(" "));
    sections.forEach((title, j) => {
      const s = l.sections[j];
      const plainNotes = window.PLAIN && window.PLAIN[l.id];
      add("Lesson section", title, `${l.unit} · ${l.title}`, `#/learn/${l.id}/${j + 1}`,
        s ? deep(s.teach) + " " + deep(s.examples) + " " + deep(plainNotes && plainNotes[j]) : "");
    });
  }

  for (const g of GAPS) {
    const topics = (g.from || []).map(([name]) => course.find(t => t.name === name)).filter(Boolean);
    if (!higher && !topics.length) continue;
    add("Common mistake", g.title, [g.unit, ...new Set(topics.map(t => t.name))].join(" · "),
      "#/gaps/" + (higher ? g.unit : topics[0].id), g.tip);
  }

  const covered = new Set();
  for (const [key, links] of Object.entries(B.pastPapers || {})) {
    if (!links || !links.length) continue;
    const [unit, name] = key.split("|");
    const topic = course.find(t => t.name === name);
    if (covered.has(name)) continue;
    covered.add(name);
    add("Past papers", name, `${unit} · ${links.length} SQA question${links.length > 1 ? "s" : ""}`,
      topic ? "#/topic/" + topic.id + (higher ? "" : "/papers") : "#/practice", "exam sqa past paper",
      {find: topic ? (higher ? name : "") : name});
  }

  const PAGES = {learn: "lessons how to notes examples", revise: "revision planner checklist learning outcomes past papers", practice: "questions topics", gaps: "common errors mistakes",
    test: "timed exam mock", exams: "past papers sqa exam year marking scheme mark it yourself", gym: "non calculator number skills mental", scaffolds: "lattice bus stop chimney sums multiply divide rounding",
    results: "progress score marks", assessments: "unit assessment practice paper"};
  for (const a of document.querySelectorAll("#nav a")) {
    const key = (a.getAttribute("href") || "").replace(/^#\/?/, "");
    if (PAGES[key]) add("Page", a.textContent.trim(), "Page", a.getAttribute("href"), PAGES[key]);
  }
  if ((B.assessments || []).length && !items.some(x => x.hash === "#/assessments")) add("Page", "Unit assessments", "Page", "#/assessments", PAGES.assessments);
  const formulae = document.getElementById("formulaeBtn");
  if (formulae) add("Page", formulae.textContent.trim(), "Opens here", "", deep([(document.getElementById("formulae") || {}).textContent]), {open: () => formulae.click()});

  // ---------------------------------------------------------------- matching
  /* one typo: a letter wrong, missing, extra or swapped */
  function near(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    if (i === a.length) return true;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) ||
      (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  const KIND = {"Topic": 6, "Unit": 5, "Lesson": 4, "Skill": 3, "Page": 3, "Lesson section": 2, "Common mistake": 1, "Past papers": 0};

  function score(item, tokens, typos) {
    let total = 0;
    for (const q of tokens) {
      const hit = (list, w) => list.some(x => x === q) ? w + 2 : list.some(x => x.startsWith(q)) ? w : 0;
      let s = hit(item.t, 20) || hit(item.c, 8);
      if (!s && q.length > 2) s = hit(item.b, 2);
      if (!s && typos && q.length > 3) {
        const close = x => near(q, x) || near(q, x.slice(0, q.length));
        s = item.t.some(close) ? 10 : item.c.some(close) ? 4 : 0;
      }
      if (!s) return 0;
      total += s;
    }
    if (item.t.join(" ").startsWith(tokens.join(" "))) total += 15;
    return total + KIND[item.kind] - item.t.length / 10;
  }

  function search(query) {
    let tokens = words(query.replace(/%/g, " % ")).flatMap(w => w in ALIAS ? words(ALIAS[w]) : [w]);
    const keyWords = tokens.filter(w => !STOP.has(w));
    if (keyWords.length) tokens = keyWords;
    if (!tokens.length) return [];
    const run = typos => items.map(item => [score(item, tokens, typos), item]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    const exact = run(false);
    return exact.length ? exact : run(true);
  }

  // ---------------------------------------------------------------- box and results
  const style = document.createElement("style");
  style.textContent = `.search{position:relative;flex:1 1 220px;max-width:340px}
.search input{width:100%;font:inherit;font-size:15px;padding:7px 14px;border:1px solid var(--line);border-radius:99px;background:var(--bg);color:var(--ink)}
.search input:focus{outline:2px solid var(--accent);outline-offset:1px}
.search ul{position:absolute;z-index:20;left:50%;transform:translateX(-50%);top:calc(100% + 6px);width:min(460px,calc(100vw - 36px));max-height:min(65vh,480px);overflow:auto;margin:0;padding:6px;list-style:none;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.18)}
.search li{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;cursor:pointer}
.search li[aria-selected=true]{background:var(--tint)}
.search li strong{display:block;font-size:15px;line-height:1.3}
.search li small{display:block;color:var(--soft);font-size:12.5px;line-height:1.3}
.search li em{flex:none;font-style:normal;font-size:11.5px;font-weight:600;color:var(--soft);border:1px solid var(--line);border-radius:99px;padding:1px 8px}
.search li.none{cursor:default;color:var(--soft)}
@media (max-width:640px){.search{order:3;flex-basis:100%;max-width:none}}`;
  document.head.appendChild(style);

  const box = document.createElement("div");
  box.className = "search";
  box.setAttribute("role", "search");
  box.innerHTML = `<input type="search" id="siteSearch" placeholder="Search topics or skills…" aria-label="Search units, topics, skills and lessons" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="siteResults" aria-autocomplete="list"><ul id="siteResults" role="listbox" hidden></ul>`;
  top.insertBefore(box, top.querySelector(".tools"));
  const input = box.querySelector("input"), list = box.querySelector("ul");
  const PAGE = 20;
  let found = [], shown = PAGE, active = 0;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const close = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); };

  function draw() {
    if (!input.value.trim()) return close();
    const rows = found.slice(0, shown).map((x, i) =>
      `<li role="option" id="sr${i}" data-i="${i}" aria-selected="${i === active}"><span><strong>${esc(plain(x.title))}</strong><small>${esc(plain(x.context))}</small></span><em>${x.kind}</em></li>`);
    if (found.length > shown) rows.push(`<li role="option" id="sr${shown}" data-i="${shown}" aria-selected="${shown === active}"><span><strong>Show more</strong><small>${found.length - shown} more results</small></span></li>`);
    list.innerHTML = rows.join("") || `<li class="none">Nothing found. Try a shorter word.</li>`;
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    const current = list.querySelector('[aria-selected="true"]');
    if (current) { input.setAttribute("aria-activedescendant", current.id); current.scrollIntoView({block: "nearest"}); }
  }

  /* after the page is drawn, open and scroll to the heading or past paper list that was asked for */
  function reveal(text) {
    const want = norm(text);
    const el = [...document.querySelectorAll("#app h2, #app h3, #app summary")].find(e => {
      const n = norm(e.textContent);
      return n === want || n.startsWith(want + " ") || n.endsWith(" " + want);
    });
    if (!el) return;
    if (el.tagName === "SUMMARY") el.parentElement.open = true;
    el.scrollIntoView({block: "start"});
  }

  function choose(i) {
    if (i === shown && found.length > shown) { shown += PAGE; return draw(); }
    const x = found[i];
    if (!x) return;
    close(); input.value = ""; input.blur();
    if (x.open) return x.open();
    let find = x.find;
    if (higher && x.kind === "Past papers" && x.hash !== "#/practice") find = "Real SQA questions";
    const after = () => { if (find) { reveal(find); if (find === "Real SQA questions") { const d = document.querySelector("#app details"); if (d) d.open = true; } } };
    window.addEventListener("hashchange", () => setTimeout(after, 0), {once: true});   // runs after app.js has drawn the page
    if (location.hash === x.hash) window.dispatchEvent(new HashChangeEvent("hashchange"));
    else location.hash = x.hash;
  }

  const update = () => { found = search(input.value); shown = PAGE; active = 0; draw(); };
  input.addEventListener("input", update);
  input.addEventListener("focus", () => { if (input.value) update(); });
  input.addEventListener("keydown", e => {
    const last = Math.min(found.length, shown + 1) - 1;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (list.hidden) return update();
      active = Math.max(0, Math.min(last, active + (e.key === "ArrowDown" ? 1 : -1)));
      draw();
    } else if (e.key === "Enter") { e.preventDefault(); if (!list.hidden) choose(active); }
    else if (e.key === "Escape") { e.preventDefault(); input.value = ""; close(); }
  });
  list.addEventListener("mousedown", e => e.preventDefault());   // keep the box focused while clicking a result
  list.addEventListener("click", e => { const li = e.target.closest("li[data-i]"); if (li) choose(+li.dataset.i); });
  input.addEventListener("blur", close);
  document.addEventListener("keydown", e => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    e.preventDefault(); input.focus();
  });

  window.SITE_SEARCH = {search, items};   // for the tests
})();
