/* The "Outcomes" page: every learning outcome, linked to its lesson sections, practice question types and past paper
   questions, with the pupil's own red / amber / green rating (kept in this browser). app.js shows it on the Revise tab, "#/revise/outcomes/<unit>". */
(function () {
  "use strict";
  const KEY = "haom-outcomes-v1";
  const RATINGS = [["r", "Not yet"], ["a", "Getting there"], ["g", "Confident"]];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  function add(parent, tag, attrs, html) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (html !== undefined) e.innerHTML = html;
    return parent.appendChild(e);
  }
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };

  /* "credit-cards 1,2; vat-and-lbtt 4" -> [[id, number], ...]. Short names take the unit in front. */
  function refs(text, unit, ids) {
    return (text || "").split(";").map(x => x.trim()).filter(Boolean).flatMap(item => {
      const [name, numbers] = item.split(" ");
      const id = ids.find(x => x === name) || ids.find(x => x === `${unit.toLowerCase()}-${name}`) ||
        ids.find(x => x.endsWith("-" + name)) || name;
      return numbers.split(",").map(n => [id, +n]);
    });
  }
  function paperRefs(text) {
    return (text || "").split(" ").filter(Boolean).map(x => {
      const [, year, n, part] = /^(\d\d)-(\d+)([a-z]?)$/.exec(x);
      return {key: `20${year}-1-${n}`, part, label: `20${year} Q${n}${part ? `(${part})` : ""}`};
    });
  }

  function resolve(B) {
    const lessonIds = B.lessons.map(l => l.id), topicIds = B.topics.map(t => t.id);
    return window.OUTCOMES.map(u => ({unit: u.unit, topics: u.topics.map(([topic, rows]) => ({topic,
      outcomes: rows.map(([text, lessons, practice, papers]) => ({text,
        lessons: refs(lessons, u.unit, lessonIds), practice: refs(practice, u.unit, topicIds), papers: paperRefs(papers)}))}))}));
  }

  function links(parent, label, list) {
    if (!list.length) return;
    const row = add(parent, "div", {class: "lo-links"}, `<span>${label}</span>`);
    for (const [href, text] of list) add(row, "a", {href}, esc(text));
  }

  function page(app, unit) {
    const B = window.BANK, all = resolve(B), ratings = load();
    const shown = all.filter(u => !unit || u.unit === unit);
    const flat = u => u.topics.flatMap(t => t.outcomes);
    app.innerHTML = "";
    add(app, "h2", {}, "Learning outcomes");
    add(app, "p", {class: "soft"}, "These are the things you should be able to do. Rate each one. Then work on your red and amber ones.");
    const tabs = add(app, "div", {class: "row lo-tabs"});
    add(tabs, "a", {class: "btn" + (unit ? "" : " on"), href: "#/revise/outcomes"}, "Whole course");
    for (const u of all) add(tabs, "a", {class: "btn" + (u.unit === unit ? " on" : ""), href: "#/revise/outcomes/" + u.unit}, u.unit);
    const count = add(app, "p", {class: "pill"});
    const tally = () => {
      const texts = shown.flatMap(flat).map(o => o.text), n = v => texts.filter(t => ratings[t] === v).length;
      count.textContent = `${texts.length} outcomes: ${n("g")} confident, ${n("a")} getting there, ${n("r")} not yet`;
    };
    const print = add(app, "button", {type: "button", class: "btn lo-print"}, "Print this list");
    print.addEventListener("click", () => window.print());

    for (const u of shown) {
      add(app, "h2", {}, esc(u.unit));
      for (const t of u.topics) {
        add(app, "h3", {class: "lo-topic"}, esc(t.topic));
        for (const o of t.outcomes) {
          const card = add(app, "div", {class: "card lo"});
          add(card, "p", {class: "lo-text"}, "I can " + esc(o.text) + ".");
          links(card, "Lesson", o.lessons.map(([id, s]) =>
            [`#/learn/${id}/${s}`, B.lessons.find(l => l.id === id).sections[s - 1].title]));
          links(card, "Practise", o.practice.map(([id, i]) => {
            const topic = B.topics.find(x => x.id === id);
            return [`#/${topic.gym ? "gym" : "topic"}/${id}/s${i}`, `${topic.name}: ${topic.levels[i].name}`];
          }));
          links(card, "Past papers", o.papers.map(p => [`#/exams/q/${p.key}`, p.label]));
          const row = add(card, "div", {class: "lo-rate", role: "group", "aria-label": "My rating"});
          const buttons = RATINGS.map(([v, label]) => {
            const b = add(row, "button", {type: "button", class: "btn " + v}, label);
            b.addEventListener("click", () => {
              if (ratings[o.text] === v) delete ratings[o.text]; else ratings[o.text] = v;
              try { localStorage.setItem(KEY, JSON.stringify(ratings)); } catch (e) { /* private mode */ }
              paint(); tally();
            });
            return b;
          });
          const paint = () => buttons.forEach((b, i) => {
            const on = ratings[o.text] === RATINGS[i][0];
            b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
          });
          paint();
        }
      }
    }
    tally();
  }

  window.OUTCOMES_PAGE = {page, resolve, clear: () => { try { localStorage.removeItem(KEY); } catch (e) { /* private mode */ } }};
})();
