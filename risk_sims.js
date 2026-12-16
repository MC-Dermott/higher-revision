/* "Which measure should we buy?": two risks, two control measures. The main idea it teaches: a measure stops ONE risk, so what
   is left to pay is the expected cost of the OTHER one. 100 projects are drawn as squares, so pupils see which stay late.
   window.SIMS.mitigationLab(box). It also sits itself in the Risk lesson and under "Comparing Control Measures" questions. */
(function () {
  const SIMS = window.SIMS = window.SIMS || {};
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const one = list => list[rnd(0, list.length - 1)];
  const el = (parent, tag, cls, html) => {
    const e = parent.appendChild(document.createElement(tag));
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  };
  const press = (parent, label, run, cls = "") => {
    const b = el(parent, "button", ("btn " + cls).trim(), label);
    b.type = "button";
    b.addEventListener("click", run);
    return b;
  };
  const say = (box, good, text) => { box.innerHTML = `<div class="fb ${good ? "good" : "bad"}">${text}</div>`; };
  const money = n => "£" + n.toLocaleString("en-GB");

  const STORIES = [
    {who: "A building company", job: "build", late: "penalty", risks: ["a lorry breaks down", "materials run out"]},
    {who: "A wind farm company", job: "job", late: "penalty", risks: ["bad weather stops work", "a machine breaks"]},
    {who: "A software company", job: "launch", late: "penalty", risks: ["a key worker is off sick", "testing finds a big fault"]},
    {who: "An events company", job: "stage build", late: "penalty", risks: ["the supplier is late", "strong winds stop work"]}];

  /* Chances are in whole percent, picked so that "both go wrong" is a whole number of the 100 squares.
     Both measures are worth buying, and the two totals are never close. */
  function makeProject() {
    const PAIRS = [];
    for (let a = 10; a <= 40; a += 5) for (let b = 10; b <= 40; b += 5) if (a !== b && a * b % 100 === 0) PAIRS.push([a, b]);
    for (;;) {
      const [a, b] = one(PAIRS), penalty = rnd(12, 60) * 1000, p = [a, b];
      const none = (a + b - a * b / 100) * penalty / 100;
      // the most each measure can be worth is the fall in expected cost it gives
      const cost = [0, 1].map(i => Math.round((none - p[1 - i] * penalty / 100) * (0.2 + 0.7 * Math.random()) / 100) * 100);
      const total = [0, 1].map(i => cost[i] + p[1 - i] * penalty / 100);
      if (cost.every(c => c > 0) && Math.abs(total[0] - total[1]) >= 500) return {p, penalty, cost, story: one(STORIES)};
    }
  }

  /* The sums. Stopping risk i leaves only the other risk, 1 - i. */
  function work(project) {
    const {p, penalty, cost} = project, both = p[0] * p[1] / 100;
    const left = [0, 1].map(i => p[1 - i] * penalty / 100);
    return {both, late: p[0] + p[1] - both, none: (p[0] + p[1] - both) * penalty / 100,
            left, total: left.map((x, i) => cost[i] + x), stopped: [0, 1].map(i => p[i] * penalty / 100)};
  }

  /* 100 squares. stopped = null, 0 or 1. */
  function squares(parent, project, stopped) {
    const {both} = work(project), [a, b] = project.p;
    const kinds = [].concat(Array(a - both).fill("r1"), Array(both).fill("r12"), Array(b - both).fill("r2"));
    while (kinds.length < 100) kinds.push("ok");
    const grid = el(parent, "div", "risk-grid");
    grid.setAttribute("role", "img");
    const count = {r1: 0, r2: 0, r12: 0, ok: 0, saved: 0};
    for (let kind of kinds) {
      let extra = "";
      if (stopped !== null) {
        const gone = "r" + (stopped + 1), stays = "r" + (2 - stopped);
        if (kind === gone) { kind = "saved"; extra = " saved"; }
        else if (kind === "r12") { kind = stays; extra = " was-both"; }
      }
      count[kind]++;
      el(grid, "i", kind === "saved" ? "ok" + extra : kind + extra, {r1: "1", r2: "2", r12: "1 2", ok: "", saved: "✓"}[kind]);
    }
    const late = 100 - count.ok - count.saved;
    grid.setAttribute("aria-label", `${late} of 100 squares are late`);
    return late;
  }

  const name = (project, i) => `<span class="risk-tag r${i + 1}">Risk ${i + 1}</span> ${project.story.risks[i]}`;

  /* A box to type money into. wrong(value) gives the hint for a wrong answer. */
  function ask(parent, label, answer, wrong, onRight) {
    const form = el(parent, "form", "answer");
    el(form, "label", "", label);
    const box = el(form, "input");
    box.type = "text"; box.inputMode = "decimal"; box.autocomplete = "off"; box.placeholder = "£";
    box.setAttribute("aria-label", label.replace(/<[^>]+>/g, ""));
    el(form, "button", "btn primary", "Check").type = "submit";
    const out = el(parent, "div");
    out.setAttribute("aria-live", "polite");
    let tries = 0, done = false;
    const finish = shown => {
      done = true;
      box.value = money(answer); box.disabled = true;
      form.querySelectorAll("button").forEach(b => { b.disabled = true; });
      say(out, true, shown ? `The answer is ${money(answer)}.` : "✓ Correct");
      onRight();
    };
    form.addEventListener("submit", e => {
      e.preventDefault();
      const typed = box.value.replace(/[£,\s]/g, ""), value = Number(typed);
      if (done || !typed) return;
      if (Math.abs(value - answer) < 0.5) return finish(false);
      say(out, false, "✗ Not yet. " + wrong(value));
      if (++tries >= 2) press(out, "Show me", () => finish(true));
    });
  }

  /* One measure: which risk is left, then what it costs. */
  function measure(parent, project, i, onDone) {
    const s = work(project), other = 1 - i, {penalty, cost, p} = project;
    const card = el(parent, "div", "risk-stage");
    el(card, "h4", "", `Try measure ${i + 1}`);
    el(card, "p", "", `Measure ${i + 1} costs <strong>${money(cost[i])}</strong>. It stops <strong>Risk ${i + 1}</strong> completely.`);
    el(card, "p", "", "<strong>Which risk can still make you late?</strong>");
    const row = el(card, "p", "row"), out = el(card, "div"), rest = el(card, "div");
    out.setAttribute("aria-live", "polite");
    [0, 1].forEach(j => press(row, `Risk ${j + 1}`, () => {
      if (j === i) return say(out, false, `✗ You paid ${money(cost[i])} to stop Risk ${i + 1}. It cannot happen now. Which one is still there?`);
      row.querySelectorAll("button").forEach((b, k) => { b.disabled = true; b.classList.toggle("on", k === other); });
      say(out, true, `✓ Yes. Risk ${other + 1} is still there. Your measure does nothing to it.`);
      const late = squares(rest, project, i);
      el(rest, "p", "", `The ✓ squares are saved. <strong>${late} of 100</strong> are still late, all because of ${name(project, other)}.` +
        (s.both ? ` The ${s.both} squares that had both risks are still late.` : ""));
      ask(rest, `Expected penalty <strong>still left</strong>`, s.left[i], v =>
        Math.abs(v - s.stopped[i]) < 0.5 ? `That is Risk ${i + 1}. You stopped it! Use the chance of Risk ${other + 1}.`
          : Math.abs(v - s.none) < 0.5 ? "That is the cost with no measure. Look at the new squares."
            : `Do: chance of Risk ${other + 1} × penalty. The chance is ${p[other] / 100}.`, () => {
        ask(rest, `<strong>Total</strong> expected cost with measure ${i + 1}`, s.total[i], v =>
          Math.abs(v - s.left[i]) < 0.5 ? "You still have to pay for the measure. Add its price."
            : Math.abs(v - (cost[i] + s.stopped[i])) < 0.5 ? `You used Risk ${i + 1}. That one is stopped. Use Risk ${other + 1}.`
              : `Do: price of measure ${i + 1} + the expected penalty still left.`, () => {
          el(rest, "p", "risk-sum", `${money(cost[i])} + (${p[other] / 100} × ${money(penalty)}) = <strong>${money(s.total[i])}</strong>`);
          onDone();
        });
      });
    }));
  }

  /* The three choices side by side. The colour of each bar shows which risk is still being paid for. */
  function bars(parent, project) {
    const s = work(project), max = Math.max(s.none, ...s.total);
    const chart = el(parent, "div", "risk-bars");
    const bar = (label, pieces, total) => {
      el(chart, "div", "lab-name", label);
      const track = el(chart, "div", "risk-track");
      for (const [cls, value, text] of pieces) {
        const i = el(track, "i", cls, text);
        i.style.width = (100 * value / max) + "%";
        i.title = `${text}: ${money(value)}`;
      }
      el(chart, "div", "sum", money(total));
    };
    bar("No measure", [["r12", s.none, "Risk 1 or 2"]], s.none);
    [0, 1].forEach(i => bar(`Measure ${i + 1}`,
      [["price", project.cost[i], "price"], ["r" + (2 - i), s.left[i], `Risk ${2 - i}`]], s.total[i]));
    el(parent, "p", "small soft", "Grey = the price of the measure. Colour = the expected penalty from the risk that is left.");
  }

  function decide(parent, project) {
    const s = work(project), best = s.total[0] < s.total[1] ? 0 : 1;
    const card = el(parent, "div", "risk-stage");
    el(card, "h4", "", "Choose");
    bars(card, project);
    el(card, "p", "", "<strong>You can only use one measure. Which one should you use?</strong>");
    const row = el(card, "p", "row"), out = el(card, "div");
    out.setAttribute("aria-live", "polite");
    [0, 1].forEach(j => press(row, `Measure ${j + 1}`, () => {
      if (j !== best) return say(out, false, "✗ Not yet. Pick the measure with the lowest TOTAL expected cost.");
      const cheap = project.cost[0] <= project.cost[1] ? 0 : 1;
      say(out, true, `✓ Use measure ${best + 1}. It has the lowest expected cost: ${money(s.total[best])}, compared with ${money(s.total[1 - best])}.` +
        (cheap !== best && project.cost[0] !== project.cost[1] ? " It is not the cheapest to buy, but it costs less overall." : ""));
    }));
  }

  SIMS.mitigationLab = function (box) {
    box.classList.add("simbox", "lab", "risklab");
    const run = () => {
      const project = makeProject(), s = work(project), {p, penalty, story} = project;
      box.innerHTML = "<h3>Which measure should we buy?</h3>";
      el(box, "p", "", `${story.who} pays a <strong>${money(penalty)}</strong> ${story.late} if a ${story.job} is late. Two things can make it late.`);
      el(box, "ul", "", [0, 1].map(i => `<li>${name(project, i)}: chance <strong>${p[i] / 100}</strong></li>`).join(""));
      const before = el(box, "div", "risk-stage");
      el(before, "h4", "", "With no measure");
      el(before, "p", "", "Each square is one project like this one. Here are 100 of them.");
      squares(before, project, null);
      el(before, "p", "", `<strong>${s.late} of 100</strong> are late` + (s.both ? ` (${s.both} have both risks, but only pay once)` : "") +
        `. Expected cost = ${s.late / 100} × ${money(penalty)} = <strong>${money(s.none)}</strong>.`);
      const stages = el(box, "div");
      measure(stages, project, 0, () => measure(stages, project, 1, () => decide(stages, project)));
      press(el(box, "p", "row"), "New project ↻", run);
    };
    run();
  };

  // where it appears: two sections of the risk lesson, and a button on the matching practice questions
  window.SKILL_LABS = window.SKILL_LABS || {};
  window.SKILL_LABS["planning-risk-and-expected-value/Comparing Control Measures"] = "mitigationLab";
  window.EXTRAS = window.EXTRAS || {};
  window.EXTRAS["planning-risk-and-expected-value"] = {parts: [{section: 4, sim: "mitigationLab"}, {section: 5, sim: "mitigationLab"}]};
  SIMS.mitigationLab.maths = {makeProject, work};   // for the tests
})();
