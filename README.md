# Higher Applications of Maths revision site

Built 2026-12-10 as a separate copy of the National 5 site (`../n5-revision-site`), pointed at the app's Higher topics
(`QUAL_REGISTRY["Higher"]`: Finance, Statistics, Planning, Modelling). Own address and own saved progress; the N5 site is untouched.
Static site: open `site/index.html` or serve `site/`. **Published at https://mc-dermott.github.io/higher-revision/** (repo `MC-Dermott/higher-revision`, branch `gh-pages`). After changes: run the tests, commit to `main`, then `./deploy.sh`.

## Rebuild the questions after the app changes

    ~/Documents/Projects/Maths/N5apps/venv/bin/python export_bank.py
    node tests/test_site.js

## Never-miss topics (Practice, Test, lessons, planner)
`site/never_miss.js` lists the exam topics that came up in every Higher exam since 2022, with the marks each is worth a year and
which site skills cover it. It is made by `python3 build_never_miss.py` from the past paper tags in
`.pipeline-tools/haom_pp_booklet/pp_data.py` and the marks in `site/data/papers.js` (run it after adding a new year; it stops if
the list of every-year topics has changed, so edit `MAP`). It feeds the "Never miss only" filter on Practice, the never-miss
option on Test, the "In the exam" badge on lesson front pages and extra planner sessions.

## Spreadsheet questions
All 20 of the app's Higher spreadsheet question types can be worked on the site, in their lesson section and on the topic's
Practice page. `export_sheets.py` (run like `export_bank.py`) writes `site/data/sheets.js` (the list), `site/data/sheet-<id>.js`
(loaded when opened), blank workbooks in `site/sheets/` and `tests/sheet_checks.json` (the app's numbers). The grid is
`site/sheet_ui.js`; formulas, fill down, Goal Seek and marking are `site/sheet_engine.js`. To add a type, add a line to `TYPES`
in `export_sheets.py` and run the tests, which check every cell against the app. `penny` types accept a repayment 1p either side
(Goal Seek on a penny-rounded schedule can differ from the app's annuity answer). Charts are not asked for or drawn.

## What is in it
- Units, in order: **Finance, Planning, Modelling, Statistics**, then **Project** (lessons and a self-check quiz) and the **Skills Gym**.
- Learn, Practice, Gap Buster (14 areas from `Higher Apps/References/COMMON-ERRORS.md`, in `site/gaps.js`), Test, Skills Gym, Results; Higher
  past-paper links per topic, and a "Data booklet" note in place of the N5 formulae list.
- **Skills Gym** = spreadsheet formulas (8 levels) and R coding (5 levels), written in `gym_higher.py` (not the app): typed formulas/commands are marked by
  `check.js` (`part.code` = "xl" or "r": spaces ignored; formulas also ignore capitals and the leading `=`; `$`, brackets and R's capitals still matter).
  Numbers are computed in Python; `verify()` re-checks them and `tests/test_site.js` tests the marking.
- **Project**: six lesson sections (what it is, research question, data, graphs, additional statistics, conclusion and checklist) from the course specification and
  the course reports, plus 15 multiple-choice questions. `lesson_project()` and `PROJECT_Q` in `gym_higher.py`.
- **Interactive PERT and Gantt labs** (`site/networks_labs.js`, like the N5 boxplot lab): fill in ES and LF on a drawn network, pick the critical path; shade a Gantt chart
  (bars, then float). They use the question's own table when it has one, otherwise a random network ("New network"). The scans are tested in `tests/test_site.js`.
  The PERT chart widget from the app is still offered on PERT questions.

## Not done yet (in order of value)
1. **Lessons follow the app's notes, not Luke's worksheets.** `export_bank.py` has an empty `WORKSHEETS` map: map each Higher worksheet
   (`Higher Apps/Worksheets/<Unit>/Questions/*_Worksheet.docx`) to skills the way `worksheet_lessons.py` does for N5, so lessons get his worked examples.
2. **Plain-English lesson notes** (`window.PLAIN`, empty): the app-notes lessons still use the app's own wording (the new gym/project lessons are already plain).
3. **Spreadsheet questions are left out** (about 30 levels, e.g. Loan Schedules, Mortgages, Credit Cards, Savings Schedule, Modelling): the site cannot take an upload,
   so they stay in the app.
4. **More labs**: the N5 simulations are specific to N5 topics (stubs in `site/course.js`). Candidates: recurrence/loan table, tax bands, Venn, scatter and regression.
5. **Live class tools** (relay, passcode, 5-a-day): not copied. Reuse the N5 Worker; the Skills Gym is the natural source for a Higher 5-a-day.
6. The Project quiz and gym items are new writing: worth a read-through by Luke for wording and fit with how he teaches the project.

## Multiplication and division scaffolds

Non-calculator questions involving × or ÷ get buttons for the lattice and bus stop tools (pupils type in their own numbers).
The tools and the choice of questions come from N5apps `core/ui/working_tools.py`; the timed test has none.

Where the app's Non-calculator switch changes the numbers (ratio, percentages, gradient ...), the exporter adds a
second skill marked "(non-calculator)". These are for practice; the timed test does not draw on them.

## Ratio and proportion simulations

`site/ratio_sims.js` holds simple picture simulations (recipes; people and a clock for inverse proportion). They sit in the
Ratio, Direct Proportion and Indirect Proportion lessons, and all together on `site/sims.html` for projecting.

Finance pictures are in `site/finance_sims.js` (currency, percentage change, interest, hire purchase, pay), shown in the
matching lessons and on `site/sims.html?set=finance`. Tax bands use the app's own widget.

Statistics: `site/stats_sims.js` (pictures, lesson placement) and `site/stats_labs.js` (pupils order data, draw boxplot
lines, plot scatter and line graphs, build comparison sentences). Also on `site/sims.html?set=stats`, and as a
"Plot it yourself" button on the matching practice questions. Comparison questions use sentence blanks from the app.

Geometry and measure: `site/geometry_sims.js` (pictures, lesson placement) and `site/geometry_labs.js` (step-by-step
tools: tap the hypotenuse or the perimeter edges, split a shape, draw a gradient, pack boxes, reject bolts, time zones).
Also on `site/sims.html?set=geometry`.

Numeracy: `site/numeracy_sims.js` (pictures, lesson placement) and `site/numeracy_labs.js` (order of operations, fractions,
percentages, rounding, time, speed-distance-time, drawing a pie chart). Also on `site/sims.html?set=numeracy`.

## Reading level
Every explanation must suit pupils with a low reading age: short sentences, everyday words, numbered steps, a number example,
no abstract wording, no exam-report references. Lesson notes: `site/plain_lessons_*.js` (they replace the worksheet notes).
App feedback, hints, worked examples and worked solutions are reworded by `site/plain_feedback.js` (words only; the test fails if a number is lost). Question wording is left as in the exam.

## Live class questions (stage 1: runs on your own computer)
Set a question, pupils answer on their phones with a code and a PIN, you watch the answers arrive and download them to track weak skills.
Nothing is stored on a website: answers pass through a small relay that keeps them in memory only, and the teacher's page holds them
until you close it (download first).

Start it: `node relay/server.js` (or the `n5-live` launcher), then open http://localhost:8530/live/classes.html.
Phones on the same Wi-Fi: `LAN=1 node relay/server.js`, then open the teacher page at `http://<this Mac's address>:8530/live/teach.html`
so the QR code carries that address.

| Page (`site/live/`) | What it does |
|---|---|
| `classes.html` | Makes a 5-character PIN per pupil from a list of names; downloads the PIN list (class, name, pin) and prints slips. Names never leave the browser. |
| `teach.html` | Start a session (code + QR), pick unit / topic / question type, same question for all or different numbers for each pupil, see answers, wrong-answer notes and a 2-devices warning, download results. |
| `join.html` | Pupil page: code + PIN, then the question. Never sent the answers. |
| `track.html` | Drop in downloaded results files (and the PIN list). Class by topic with one column per lesson, week or month, trend arrows, and each topic opening into its question types and common mistakes. Pupils: topics and question types they often struggle with (under half right in at least 2 separate lessons), full detail per pupil, pupil-by-topic grid, and a suggested 5-question quiz for the class (worst types first, at most 2 per topic) that can be sent to the question page. All on your computer. The sums are in `analyse.js`. |

- `relay/server.js` is the whole back end (join, set question, send answer, collect, end; also serves the site for local use). Collecting removes answers
  from the relay; sessions end on End or after 24 hours. To go live later the same API will be run as a Cloudflare script (in memory only), with the site hosted.
- PINs: 4 random characters + 1 check character from an alphabet without look-alikes, always at least one digit; a mistyped PIN is refused. A PIN does not prove who is typing it.
- The results file has one row per pupil per part: date, class, session, round, topic, skill, question, part, pin, name (blank unless you choose to include names), answer, correct, mistake, seconds, attempts.
- Marking uses `check.js` on the teacher's page, so wrong answers are matched to the same common-error notes as the practice pages.
- Not in stage 1: scaffolds and working tools on pupils' screens, showing pupils their result, putting it online.
- Quizzes: on the question page, "Add to a quiz" collects up to 10 question types (or "Put all of these in a quiz" from the suggestion), then "Set the quiz".
  Pupils work through the questions one at a time (Back / Next), see a summary of what is answered, and send once; they can change answers and send again.
  The teacher sees a pupils-by-questions grid with each pupil's score, the percentage right per question and the most common mistakes. In the results file each
  question of a quiz is its own round (numbered in order), so the tracking page treats a quiz like any other questions. The relay carries a quiz as one round with `items`.
- Suggested quiz: the tracking page saves the five question types in this browser; the question page then shows them with a Set button for each (it picks a fresh question of that type). It holds no pupil data.
- Tests: `node tests/test_live.js` (PINs, files, relay, every question's payload has no answers, and the tracking sums against a class worked out by hand).

## Publishing (GitHub Pages)

Live at https://mc-dermott.github.io/n5-revision/ (repo `MC-Dermott/n5-revision`, public, served from the `gh-pages` branch).
To update after a change: `git add -A && git commit -m "..." && git push`, then `./deploy.sh`.
`deploy.sh` publishes `site/` without `live/` (the live-class pages need the local relay, so they are not public).
The GitHub login has no `workflow` scope, which is why this uses a branch rather than a GitHub Actions workflow.

## Live class questions online (stage 2: Cloudflare Worker) — deployed 2026-12-09 at https://n5-live.n5maths-live.workers.dev

Redeploy after any change to `site/live` or `worker/`: `./build_worker.sh && npx wrangler deploy`. Secrets PASSCODE and KEY_SECRET are already set on the Worker. The revision site itself stays on GitHub Pages; only the live tools go on Cloudflare.

- `worker/index.js` is the same relay as `relay/server.js`, as a Cloudflare Worker. Each class code is one Durable Object that holds the session **in memory only** (never written to storage). `wrangler.toml` sets it up (free plan: SQLite-backed Durable Objects, used as memory only).
- `build_worker.sh` copies just the live pages, the question bank, the answer checker, pictures and QR code into `dist/` (about 9 MB).
- **Teacher key**: not stored. It is `HMAC(KEY_SECRET, code)`, so the Worker can check it without remembering anything.
- **Restore**: if Cloudflare drops a quiet session from memory, the teacher's page notices on its next check and sends the current question back (rebuilt from the question ids), keeping the same class code and round. Pupil pages wait 20 seconds before saying "All done", so they carry on. Answers sent in the last couple of seconds before the drop are lost; pupils can send again.
- **Passcode**: starting a session needs the passcode (a Worker secret). The teacher page asks for it the first time. Pupils joining need no passcode. Failed passcode tries and code-guessing are throttled.
- Local tests: `npm run dev:worker` (needs a `.dev.vars` file with `PASSCODE=` and `KEY_SECRET=`, any text, 16+ characters) then `npm run test:worker`. Checked 2026-12-09: passcode, wrong keys, join, question, answers, collect-and-remove, quiz, restore, end, folder safety, plus a browser run (passcode prompt, question set, session dropped and restored).

### To put it online (you do these; I haven't touched any account)
1. Make a free Cloudflare account. Ask school IT that `*.workers.dev` isn't blocked for pupils.
2. In this folder: `npm install`, then `npx wrangler login`.
3. `npx wrangler secret put PASSCODE` (choose a long one), and `npx wrangler secret put KEY_SECRET` (any long random text; keep a copy, changing it breaks running sessions).
4. `./build_worker.sh && npx wrangler deploy`. It prints the address, like `https://n5-live.<your-name>.workers.dev`. Pupils open that address (it goes to the join page); you use `…/live/teach.html`.
5. Try it with a colleague's phones on the school wifi before a class.
- Free plan: about 100,000 Worker requests and 100,000 Durable Object requests a day (check the current limits). Each pupil device checks every 2.5 s, so one lesson of 30 pupils is very roughly 20,000 to 40,000 of each. If you hit the limit, slow the polling in `join.js` or change plan.
- The "Class tools" links at the top of the live pages point at the site's home (`../index.html`); on the Worker that goes to the join page.

### 5-a-day (Skill Gym), added 2026-12-10
- **Set a question page, "5-a-day" card:** five slots, each a Skill Gym question type (grouped by topic), with the drawn question and its answer shown. "Another question" swaps it, "Pick a spread for me" takes five different topics at random, "Use the suggested 5" fills from the tracking page. "Different numbers for each pupil" works as for single questions. "Set the 5-a-day" sends it as a quiz labelled "5-a-day" (pupils see "5-a-day · question 2 of 5", answer all, send once). It uses the same quiz machinery, so results, CSV, restore and the marks grid all work unchanged.
- **Tracking page, "Suggested 5-a-day" card:** `ANALYSE.suggestFive` uses Skill Gym results only: the question types this class gets wrong most first (same scoring as the suggested quiz), then types not tried yet (taken in turn across topics), then types above 90% that were practised longest ago, so there are always five, at most two from one topic. "Send to the question page" saves it in `localStorage["n5live-suggest5"]` (no pupil data).
- The main "Suggested quiz" card now leaves Skill Gym types out, so the two suggestions don't overlap.
- Tests: `tests/test_live.js` has the suggestion rules.

### Two-scale reading-scales questions and tolerance marking (added 2026-12-10)
- Three new Skill Gym levels under Reading Scales, from `N5apps/topics/numeracy/reading_dual_scales.py`: **Gauge with Two Scales** (tyre pressure psi/bar, kPa/psi, speedometer mph/km/h), **Thermometer with Two Scales** (°C/°F) and **Two Scales: Safe or Not?** (read the other unit, then decide). They copy the SQA questions (2018 Q4, 2019 Q4, 2021 Q4, 2022 Q1, 2023 Q2, 2024 Q1, 2026 Q1, Paper 1), where pupils mark a value on one scale and read the other.
- Readings fall between marks, so these answers have a tolerance of half a small gap on the scale being read (`"tol"` on the part or scaffold step in `bank.js`; `ToleranceAnswer` in the app). `check.js` accepts anything within the tolerance, and the wrong-answer message shows the accepted range. Ordinary answers are marked as before.
- The Skill Gym asks one question at a time, so it skips the two-part "Safe or Not?" level; that level appears in the live tools (5-a-day, Set a question).
- The Comparing Data Sets lesson now has the stem and leaf section (worksheet Section 8); its plain-English notes are in `plain_lessons_2.js`. Re-exporting the bank also picked up two N5apps fixes made since the last export.

## Past papers (site page "Past Papers", `#/exams`)
Pupils pick a whole paper or questions by topic, answer on paper, then mark themselves. Code: `site/exams.js` (the same file in the N5
and Higher sites). Data: `site/data/papers.js` and pictures in `site/papers/` (SQA questions and marking instructions, © SQA).
Check with `node tests/test_exams.js`.
Higher shows the SQA marking instructions and the pupil picks a mark for each part.
New year: add it to `.pipeline-tools/haom_pp_booklet/pp_data.py` (and `data_links.json`), run `papers/export_images.py` (N5apps venv
python), check the part letters it prints (fix any in its `NAMES`), then run the test.
