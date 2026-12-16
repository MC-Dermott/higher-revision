/* "Do it yourself" project planning: fill in a PERT chart (forward scan, backward scan, critical path) and draw a Gantt chart
   (bars, then float). Each is window.SIMS.<name>(box, network?) and marks itself. Without a network it makes a random one.
   A network is {tasks: [{id, dur, pre: [ids]}]}; parseNetwork(html) reads one from a question's table. */
(function () {
  const SIMS = window.SIMS = window.SIMS || {};
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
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

  /* ---------- the maths: forward scan, backward scan, float ---------- */
  function analyse(net) {
    const by = Object.fromEntries(net.tasks.map(t => [t.id, Object.assign({}, t, {succ: []})]));
    for (const t of net.tasks) for (const p of t.pre) by[p].succ.push(t.id);
    const order = [], seen = new Set();
    const visit = id => { if (seen.has(id)) return; seen.add(id); by[id].pre.forEach(visit); order.push(id); };
    net.tasks.forEach(t => visit(t.id));
    for (const id of order) by[id].est = Math.max(0, ...by[id].pre.map(p => by[p].est + by[p].dur));
    const end = Math.max(...net.tasks.map(t => by[t.id].est + by[t.id].dur));
    for (const id of [...order].reverse()) {
      const t = by[id];
      t.lft = t.succ.length ? Math.min(...t.succ.map(s => by[s].lft - by[s].dur)) : end;
      t.float = t.lft - t.dur - t.est;
      t.eft = t.est + t.dur;
      t.critical = t.float === 0;
    }
    for (const id of order) by[id].level = by[id].pre.length ? 1 + Math.max(...by[id].pre.map(p => by[p].level)) : 0;
    return {by, order, end, tasks: net.tasks.map(t => by[t.id])};
  }

  /* ---------- reading a network from a question's table ---------- */
  window.parseNetwork = html => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    for (const table of doc.querySelectorAll("table")) {
      const head = [...table.querySelectorAll("thead th")].map(h => h.textContent.trim().toLowerCase());
      const col = re => head.findIndex(h => re.test(h));
      const id = col(/^(task|activity)/), dur = col(/^duration/), pre = col(/^(preceding|predecessor)/);
      if (id < 0 || dur < 0 || pre < 0) continue;
      const tasks = [...table.querySelectorAll("tbody tr")].map(tr => {
        const c = [...tr.children].map(x => x.textContent.trim());
        return {id: c[id], dur: parseFloat(c[dur]), pre: /^(none|–|-|—)?$/i.test(c[pre]) ? [] : c[pre].split(/[,\s]+/).filter(Boolean)};
      });
      const ids = new Set(tasks.map(t => t.id));
      if (tasks.length >= 3 && tasks.every(t => t.dur > 0 && Number.isInteger(t.dur) && t.pre.every(p => ids.has(p)))) return {tasks, unit: (head[dur].match(/\(([^)]+)\)/) || [])[1] || "days"};
    }
    return null;
  };

  function randomNetwork() {
    const n = rnd(7, 8), ids = "ABCDEFGHIJ".slice(0, n).split("");
    const tasks = ids.map((id, i) => {
      let pre = [];
      if (i >= 1 && !(i === 1 && Math.random() < 0.4)) {
        const pool = ids.slice(Math.max(0, i - 3), i);
        pre = pool.filter(() => Math.random() < 0.55);
        if (!pre.length) pre = [pool[pool.length - 1]];
        if (pre.length > 2) pre = pre.slice(0, 2);
      }
      return {id, dur: rnd(2, 8), pre};
    });
    // every task must lead on to the last one: join the loose ends
    const last = tasks[tasks.length - 1];
    const used = new Set(tasks.flatMap(t => t.pre));
    for (const t of tasks.slice(0, -1)) if (!used.has(t.id) && !last.pre.includes(t.id)) last.pre.push(t.id);
    return {tasks, unit: "days"};
  }

  function lab(box, title, build, net) {
    box.classList.add("simbox", "lab");
    const run = n => {
      box.innerHTML = `<h3>${title}</h3>`;
      build(el(box, "div"), n, analyse(n));
      press(el(box, "p", "row"), "New network ↻", () => run(randomNetwork()));
    };
    run(net || randomNetwork());
  }

  const table = (net) => `<div class="scroll"><table><thead><tr><th>Task</th><th>Duration (${net.unit || "days"})</th><th>Preceding task(s)</th></tr></thead><tbody>${
    net.tasks.map(t => `<tr><td>${t.id}</td><td>${t.dur}</td><td>${t.pre.join(", ") || "–"}</td></tr>`).join("")}</tbody></table></div>`;

  /* ---------- PERT chart ---------- */
  SIMS.pertLab = (box, net) => lab(box, "🕸️ Fill in the PERT chart", (body, n, A) => {
    const unit = n.unit || "days";
    el(body, "p", "soft small", `Each box shows the task, its duration, its <strong>earliest start (ES)</strong> and its <strong>latest finish (LF)</strong>. Type the numbers in, then check.`);
    const W = 112, H = 84, GX = 52, GY = 18;
    const rows = {};
    for (const t of A.tasks) (rows[t.level] = rows[t.level] || []).push(t);
    const maxRows = Math.max(...Object.values(rows).map(r => r.length)), levels = Math.max(...A.tasks.map(t => t.level)) + 1;
    const wrap = el(body, "div", "net scroll");
    const stage = el(wrap, "div", "netstage");
    stage.style.width = levels * (W + GX) - GX + "px";
    stage.style.height = maxRows * (H + GY) - GY + "px";
    const pos = {};
    for (const [lv, list] of Object.entries(rows)) {
      const top = (maxRows * (H + GY) - GY - (list.length * (H + GY) - GY)) / 2;
      list.forEach((t, i) => { pos[t.id] = {x: lv * (W + GX), y: top + i * (H + GY)}; });
    }
    const NS = "http://www.w3.org/2000/svg";
    const svg = stage.appendChild(document.createElementNS(NS, "svg"));
    svg.setAttribute("class", "netlines");
    svg.setAttribute("width", stage.style.width);
    svg.setAttribute("height", stage.style.height);
    svg.innerHTML = `<defs><marker id="arr" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8z" fill="currentColor"/></marker></defs>` +
      A.tasks.flatMap(t => t.pre.map(p => `<path d="M${pos[p].x + W} ${pos[p].y + H / 2} L${pos[t.id].x} ${pos[t.id].y + H / 2}" marker-end="url(#arr)"/>`)).join("");
    const cells = {};
    for (const t of A.tasks) {
      const d = el(stage, "div", "netnode");
      d.style.cssText = `left:${pos[t.id].x}px;top:${pos[t.id].y}px;width:${W}px;height:${H}px`;
      d.innerHTML = `<div class="nh"><strong>${t.id}</strong><span>${t.dur}</span></div>
        <label>ES <input type="text" inputmode="numeric" autocomplete="off" aria-label="Earliest start of ${t.id}"></label>
        <label>LF <input type="text" inputmode="numeric" autocomplete="off" aria-label="Latest finish of ${t.id}"></label>`;
      d.addEventListener("click", e => { if (e.target.tagName !== "INPUT" && state.picking) { d.classList.toggle("pick"); } });
      cells[t.id] = {node: d, es: d.querySelectorAll("input")[0], lf: d.querySelectorAll("input")[1]};
    }
    const state = {picking: false};
    el(body, "p", "soft small", `Durations are in ${unit}. Task details: ` + A.tasks.map(t => `${t.id} (${t.dur}${t.pre.length ? ", after " + t.pre.join(" and ") : ""})`).join("; ") + ".");
    const msg = el(body, "div");
    const row = el(body, "p", "row");
    const grade = key => {
      let bad = [];
      for (const t of A.tasks) {
        const c = cells[t.id][key], ok = c.value.trim() !== "" && Math.abs(parseFloat(c.value) - t[key === "es" ? "est" : "lft"]) < 1e-9;
        c.classList.toggle("right", ok); c.classList.toggle("wrong", !ok);
        if (!ok) bad.push(t.id);
      }
      return bad;
    };
    press(row, "Check forward scan (ES)", () => {
      const bad = grade("es");
      say(msg, !bad.length, bad.length ? `Check ${bad.join(", ")}. A task starts when ALL of its preceding tasks have finished, so use the <strong>largest</strong> finish time where paths meet.` : "✓ The forward scan is correct. Now do the backward scan.");
    });
    press(row, "Check backward scan (LF)", () => {
      const bad = grade("lf");
      say(msg, !bad.length, bad.length ? `Check ${bad.join(", ")}. Start at the end: the last LF is the project time. Work back by taking away durations, and use the <strong>smallest</strong> value where paths split.` : `✓ The backward scan is correct. The minimum project time is <strong>${A.end} ${unit}</strong>. Now find the critical path.`);
    });
    press(row, "Pick the critical path", () => {
      state.picking = true;
      say(msg, true, "Click the boxes of the tasks on the critical path (the tasks with no float), then press Check critical path.");
      if (!crit.isConnected) row.appendChild(crit);
    }, "on");
    const crit = press(row, "Check critical path", () => {
      const chosen = A.tasks.filter(t => cells[t.id].node.classList.contains("pick")).map(t => t.id);
      const want = A.tasks.filter(t => t.critical).map(t => t.id);
      const ok = chosen.length === want.length && want.every(id => chosen.includes(id));
      for (const t of A.tasks) cells[t.id].node.classList.toggle("crit", ok && t.critical);
      say(msg, ok, ok ? `✓ The critical path is <strong>${want.join(" → ")}</strong>. These tasks have no float: a delay to any of them delays the whole project. The project takes ${A.end} ${unit}.` :
        "Not quite. The critical path is the route where the earliest start and the latest start are the same, from the first task to the last. Check your ES and LF values first.");
    }, "primary");
    crit.remove();
    press(row, "Show the answers", () => {
      for (const t of A.tasks) { cells[t.id].es.value = t.est; cells[t.id].lf.value = t.lft; cells[t.id].node.classList.toggle("crit", t.critical); }
      grade("es"); grade("lf");
      say(msg, true, `Critical path: <strong>${A.tasks.filter(t => t.critical).map(t => t.id).join(" → ")}</strong>. Minimum project time: <strong>${A.end} ${unit}</strong>.`);
    });
  }, net);

  /* ---------- Gantt chart ---------- */
  SIMS.ganttLab = (box, net) => lab(box, "📊 Draw the Gantt chart", (body, n, A) => {
    const unit = n.unit || "days", T = A.end;
    el(body, "p", "soft small", `Every task starts as early as it can. Click a square to shade it. Click again to mark <em>float</em> (the spare time), and a third time to clear it.`);
    el(body, "div", "", table(n));
    const mode = el(body, "p", "row");
    mode.innerHTML = `<label><input type="radio" name="gm${Math.random()}" value="bars" checked> Bars only</label> <label><input type="radio" name="gm${Math.random()}" value="float"> Bars and float</label>`;
    const radios = mode.querySelectorAll("input");
    radios[1].name = radios[0].name;
    const holder = el(body, "div", "scroll");
    const order = [...A.tasks].sort((a, b) => a.est - b.est || a.id.localeCompare(b.id));
    const tbl = el(holder, "table", "gantt");
    tbl.innerHTML = `<thead><tr><th>Task</th>${Array.from({length: T}, (_, i) => `<th>${i + 1}</th>`).join("")}</tr></thead><tbody>${
      order.map(t => `<tr data-id="${t.id}"><th>${t.id}</th>${Array.from({length: T}, (_, i) => `<td data-d="${i + 1}"></td>`).join("")}</tr>`).join("")}</tbody>`;
    el(body, "p", "soft small", `Day numbers are across the top. A task that starts at time 3 and lasts 2 ${unit} fills days 4 and 5.`);
    tbl.addEventListener("click", e => {
      const td = e.target.closest("td");
      if (!td) return;
      const next = {"": "shade", shade: "spare", spare: ""}[td.dataset.s || ""];
      td.dataset.s = next;
      td.className = next;
      td.closest("tr").classList.remove("right", "wrong");
    });
    const msg = el(body, "div");
    const want = t => {
      const set = {};
      for (let d = t.est + 1; d <= t.est + t.dur; d++) set[d] = "shade";
      if (radios[1].checked) for (let d = t.eft + 1; d <= t.eft + t.float; d++) set[d] = "spare";
      return set;
    };
    const paint = () => {
      for (const t of A.tasks) {
        const tr = tbl.querySelector(`tr[data-id="${t.id}"]`), w = want(t);
        tr.querySelectorAll("td").forEach(td => { const s = w[td.dataset.d] || ""; td.dataset.s = s; td.className = s; });
      }
    };
    const row = el(body, "p", "row");
    press(row, "Check my chart", () => {
      const bad = [];
      for (const t of A.tasks) {
        const tr = tbl.querySelector(`tr[data-id="${t.id}"]`), w = want(t);
        const ok = [...tr.querySelectorAll("td")].every(td => (td.dataset.s || "") === (w[td.dataset.d] || ""));
        tr.classList.toggle("right", ok); tr.classList.toggle("wrong", !ok);
        if (!ok) bad.push(t.id);
      }
      say(msg, !bad.length, bad.length ? `Check ${bad.join(", ")}. A task cannot start until all the tasks before it have finished, so find each earliest start with a forward scan. Make sure each bar is the right length.` :
        `✓ Correct. The project takes ${T} ${unit}. The tasks with no float are ${A.tasks.filter(t => t.critical).map(t => t.id).join(", ")}: these are the critical path.`);
    }, "primary");
    press(row, "Show the answer", () => { paint(); tbl.querySelectorAll("tr").forEach(tr => tr.classList.remove("wrong", "right")); say(msg, true, `Minimum project time: <strong>${T} ${unit}</strong>. Float = latest finish − earliest finish.`); });
    press(row, "Clear", () => { tbl.querySelectorAll("td").forEach(td => { td.dataset.s = ""; td.className = ""; }); tbl.querySelectorAll("tr").forEach(tr => tr.classList.remove("wrong", "right")); msg.innerHTML = ""; });
  }, net);

  window.networkAnalyse = analyse; window.randomNetwork = randomNetwork;
  window.NETWORK_LABS = [["planning-networks", "Networks", [["PERT", "pertLab"], ["Gantt", "ganttLab"], ["Delays and Float", "pertLab"]]]];
  // under the matching practice questions (and the lesson's check question, which uses the question's own table)
  window.SKILL_LABS = Object.assign(window.SKILL_LABS || {}, {"planning-networks/PERT": "pertLab", "planning-networks/Gantt": "ganttLab", "planning-networks/Delays and Float": "pertLab"});
})();
