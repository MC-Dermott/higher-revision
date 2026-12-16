#!/usr/bin/env python
"""Export a Higher Applications of Mathematics question bank from the N5apps generators for the static revision site.

Run with the app's own Python (it has streamlit and matplotlib):

    ~/Documents/Projects/Maths/N5apps/venv/bin/python export_bank.py

Writes site/data/bank.js (questions and lessons) and site/img/*.webp. The app repo is only read, never changed.
"""
import contextlib
import hashlib
import html
import io
import json
import random
import re
import shutil
import sys
import warnings
from pathlib import Path

warnings.filterwarnings("ignore")
sys.dont_write_bytecode = True

HERE = Path(__file__).resolve().parent
APP = HERE.parent / "N5apps"
SITE = HERE / "site"
sys.path.insert(0, str(APP))
sys.path.insert(1, str(HERE))

import matplotlib
matplotlib.use("Agg")
import streamlit.components.v1 as components
from PIL import Image

from core.engine import question_factory as factory
from core.ui import question_ui, scaffold_ui, working_tools
import gym_higher
import worksheet_lessons
from lessons import lesson, parse

PER_LEVEL = 14        # questions kept for each skill
TRIES = 90            # attempts to find that many different ones
SEED = 2027

QUAL = "Higher"
COURSE_UNITS = ["Finance", "Planning", "Modelling", "Statistics"]
SKILL_UNITS = []          # Higher has no Skill Gym
SKIP = set()
EXACT_UNITS = set()
# Levels that need a spreadsheet upload: the static site cannot mark them, so they stay in the app.
def needs_spreadsheet(level):
    return bool(level) and level.startswith("Spreadsheet")


# ---------------------------------------------------------------- diagrams

class _Capture:
    """Stands in for `st` inside question_ui so diagram functions hand us their pictures."""

    def __init__(self):
        self.images = []
        self.missed = []

    def image(self, data, *a, **k):
        self.images.append(bytes(data))

    def pyplot(self, fig, *a, **k):
        buf = io.BytesIO()
        fig.savefig(buf, format="png", dpi=110, bbox_inches="tight", facecolor="white")
        self.images.append(buf.getvalue())

    def __getattr__(self, name):
        return lambda *a, **k: None


def save_image(png):
    im = Image.open(io.BytesIO(png)).convert("RGB")
    if im.width > 900:
        im = im.resize((900, round(im.height * 900 / im.width)), Image.LANCZOS)
    out = io.BytesIO()
    im.save(out, "WEBP", quality=85, method=4)
    data = out.getvalue()
    name = hashlib.sha1(data).hexdigest()[:14] + ".webp"
    (SITE / "img" / name).write_bytes(data)
    return {"src": "img/" + name, "w": im.width, "h": im.height}


def diagram_of(question):
    """The question's picture, drawn by the app's own renderer; None if it has none."""
    kind = question.metadata.get("diagram")
    if not kind:
        return None
    capture = _Capture()
    real = question_ui.st
    question_ui.st = capture
    try:
        bare = type(question)(question_text="", correct_answer="", topic="", question_type="",
                              metadata={k: v for k, v in question.metadata.items()
                                        if k not in ("table", "reference_sheet")})
        question_ui.render_question_header(bare)
    finally:
        question_ui.st = real
        matplotlib.pyplot.close("all")
    return save_image(capture.images[0]) if capture.images else None


# Widget keys that are input helpers rather than pictures: no static diagram is expected.
WIDGET_ONLY = {"time_bar", "bus_stop_division", "lattice_multiplication", "column_calculation",
               "rounding_number_line", "fraction_simplifier", "frequency_table_angles",
               "decimal_column", "decimal_mul_div", "tax_bands"}


class _Expander(_Capture):
    def expander(self, *a, **k):
        return contextlib.nullcontext()


def header_widget_of(question):
    """A diagram the app draws as an HTML widget in the question itself (the PERT chart)."""
    if question.metadata.get("diagram") != "pert_chart":
        return None
    got = []
    real_st, real_html = question_ui.st, components.html
    question_ui.st = _Expander()
    components.html = lambda code, height=400, **k: got.append((code, height))
    try:
        bare = type(question)(question_text="", correct_answer="", topic="", question_type="",
                              metadata={k: v for k, v in question.metadata.items()
                                        if k not in ("table", "reference_sheet")}, qid=question.qid)
        question_ui.render_question_header(bare)
    finally:
        question_ui.st, components.html = real_st, real_html
    if not got:
        return None
    return _save_widget(*got[0])


def _save_widget(code, height):
    code = re.sub(r"@import url\(['\"]https?://[^)]*\);?", "", code)
    code = re.sub(r"<link[^>]+https?://[^>]*>", "", code)
    code = ('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            "<style>html{padding:10px 12px}</style>" + code)
    name = hashlib.sha1(code.encode()).hexdigest()[:14] + ".html"
    (SITE / "widgets" / name).write_text(code)
    return {"src": "widgets/" + name, "h": height}


def widget_of(question):
    """The app's interactive widget for this question, saved as its own small page; None if none."""
    got = []
    real_st, real_html = scaffold_ui.st, components.html
    scaffold_ui.st = _Expander()
    components.html = lambda code, height=400, **k: got.append((code, height))
    try:
        scaffold_ui.render_simulation(question)
    finally:
        scaffold_ui.st, components.html = real_st, real_html
    if not got:
        return None
    code, height = got[0]
    # no calls to outside services from the pupil's browser
    code = re.sub(r"@import url\(['\"]https?://[^)]*\);?", "", code)
    code = re.sub(r"<link[^>]+https?://[^>]*>", "", code)
    code = ('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            "<style>html{padding:10px 12px}</style>" + code)
    name = hashlib.sha1(code.encode()).hexdigest()[:14] + ".html"
    (SITE / "widgets" / name).write_text(code)
    return {"src": "widgets/" + name, "h": height}


# ---------------------------------------------------------------- text

def inline(text):
    t = html.escape(str(text).replace("&#124;", "|"), quote=False)
    t = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"(?<![\w*])\*(?!\s)([^*\n]+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", t)
    return t.replace("\\$", "$")


def md(text):
    """The small subset of Markdown the generators use: paragraphs, lists, tables, code, headings."""
    lines = str(text or "").strip("\n").split("\n")
    out, i = [], 0
    while i < len(lines):
        line = lines[i]
        s = line.strip()
        if not s:
            i += 1
        elif s.startswith("```"):
            j = i + 1
            while j < len(lines) and not lines[j].strip().startswith("```"):
                j += 1
            out.append("<pre>" + html.escape("\n".join(lines[i + 1:j])) + "</pre>")
            i = j + 1
        elif s.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-+:?", c or "-") for c in cells):
                    rows.append(cells)
                i += 1
            if rows:
                head = "".join(f"<th>{inline(c)}</th>" for c in rows[0])
                body = "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>"
                               for r in rows[1:])
                out.append(f'<div class="scroll"><table><thead><tr>{head}</tr></thead>'
                           f"<tbody>{body}</tbody></table></div>")
        elif re.match(r"([-*•]|\d+\.)\s+", s):
            tag = "ol" if s[0].isdigit() else "ul"
            items = []
            while i < len(lines) and re.match(r"([-*•]|\d+\.)\s+", lines[i].strip()):
                items.append(re.sub(r"^([-*•]|\d+\.)\s+", "", lines[i].strip()))
                i += 1
            out.append(f"<{tag}>" + "".join(f"<li>{inline(x)}</li>" for x in items) + f"</{tag}>")
        elif s.startswith("#"):
            out.append(f"<h4>{inline(s.lstrip('# '))}</h4>")
            i += 1
        elif s in ("---", "***"):
            i += 1
        else:
            para = []
            while i < len(lines) and lines[i].strip() and not re.match(
                    r"(\||```|#|([-*•]|\d+\.)\s)", lines[i].strip()):
                para.append(inline(lines[i].strip()))
                i += 1
            out.append("<p>" + "<br>".join(para) + "</p>")
    return "".join(out)


# ---------------------------------------------------------------- questions

def plain(value):
    if isinstance(value, float):
        return int(value) if value.is_integer() else round(value, 6)
    return value if isinstance(value, int) else str(value)


def part_data(q):
    d = {"a": plain(q.correct_answer)}
    if getattr(q.correct_answer, "tol", None) is not None:      # read off a scale: accept anything within this distance
        d["tol"] = round(q.correct_answer.tol, 6)
    if q.metadata.get("options"):
        d["opts"] = [str(o) for o in q.metadata["options"]]
    if q.metadata.get("frame"):
        d["frame"] = q.metadata["frame"]
    if q.metadata.get("type") == "explain":
        d["explain"] = True
    if q.metadata.get("answer_type") == "duration":
        d["dur"] = True
    if q.scaffold_steps:
        d["steps"] = [{"p": md(s["prompt"]), "a": plain(s["answer"]),
                       **({"tol": round(s["answer"].tol, 6)} if getattr(s["answer"], "tol", None) is not None else {}),
                       **({"dur": True} if s.get("answer_type") == "duration" else {}),
                       **({"opts": s["options"]} if s.get("options") else {})}
                      for s in q.scaffold_steps]
    if q.worked_solution:
        d["sol"] = [md(x) for x in q.worked_solution]
    if q.distractors:
        d["wrong"] = [{"v": plain(x["value"]), "m": inline(x["mistake"])} for x in q.distractors]
    return d


def tool_pages():
    """The multiplication and division scaffolds the app offers, as two pages shared by every question."""
    for op in working_tools.TOOLS:
        code = working_tools.build_tool_html(op)
        (SITE / "widgets" / f"tool-{op}.html").write_text(code)


def question_data(q):
    meta = q.metadata
    context = "".join(md(meta[k]) for k in ("reference_sheet", "table") if meta.get(k))
    d = {"text": context + md(q.question_text)}
    img = diagram_of(q)
    if img:
        d["img"] = img
    elif meta.get("diagram") and meta["diagram"] not in WIDGET_ONLY and meta["diagram"] != "pert_chart":
        raise RuntimeError(f"diagram {meta['diagram']!r} produced no picture")
    widget = widget_of(q) or header_widget_of(q)
    if widget:
        d["widget"] = widget
    elif meta.get("diagram") in WIDGET_ONLY or meta.get("simulation"):
        raise RuntimeError(f"widget {meta.get('diagram') or meta.get('simulation')!r} did not render")
    tools = working_tools.operations(q)
    if tools:
        d["tools"] = tools
    if q.parts:
        d["parts"] = [{"label": p.metadata.get("label", ""), "text": md(p.question_text),
                       **part_data(p)} for p in q.parts]
    else:
        d.update(part_data(q))
    return d


def slug(*bits):
    return re.sub(r"[^a-z0-9]+", "-", " ".join(bits).lower()).strip("-")


def export_level(unit, topic, level, calc_mode=False):
    seen, questions, notes = set(), [], ""
    for _ in range(TRIES):
        if len(questions) >= PER_LEVEL:
            break
        q = factory.generate_question(unit, topic, level, qualification=QUAL, calc_mode=calc_mode)
        if q.metadata.get("spreadsheet_bytes") or any(p.metadata.get("spreadsheet_bytes") for p in q.parts):
            continue
        notes = notes or q.notes or ""
        key = (q.question_text, str(q.correct_answer),
               json.dumps(q.metadata.get("diagram_params"), sort_keys=True, default=str),
               tuple((p.question_text, str(p.correct_answer)) for p in q.parts))
        if key in seen:
            continue
        seen.add(key)
        data = question_data(q)
        data["id"] = slug(unit, topic, level or "", "nc" if calc_mode else "") + "-" + hashlib.sha1(repr(key).encode()).hexdigest()[:8]
        questions.append(data)
    return questions, notes


def add_non_calculator(topics):
    return 0   # no non-calculator work at Higher


def _add_non_calculator_n5(topics):
    """A second, non-calculator skill wherever the app's Non-calculator switch changes the numbers.
    Run after every ordinary skill, so adding these leaves the other questions (and saved progress) alone."""
    total = 0
    for t in topics:
        levels = factory.get_levels(t["unit"], t["name"])
        extra = []
        for l in t["levels"]:
            func = levels[l["name"]] if levels else factory.QUAL_REGISTRY["National 5"][t["unit"]][t["name"]]
            if func not in factory._CALC_MODE_AWARE:
                continue
            with contextlib.redirect_stdout(io.StringIO()):
                qs, _ = export_level(t["unit"], t["name"], l["name"] if levels else None, calc_mode=True)
            extra.append({"name": f"{l['name']} (non-calculator)", "base": l["name"], "noncalc": True,
                          "questions": qs, "exam": False})
            total += len(qs)
        # some topics (gradient) only have a non-calculator version of the whole mix
        mix = factory.QUAL_REGISTRY["National 5"][t["unit"]][t["name"]]
        if levels and not extra and mix in factory._CALC_MODE_AWARE:
            with contextlib.redirect_stdout(io.StringIO()):
                qs, _ = export_level(t["unit"], t["name"], None, calc_mode=True)
            extra.append({"name": "Mixed (non-calculator)", "base": t["levels"][0]["name"], "noncalc": True,
                          "questions": qs, "exam": False})
            total += len(qs)
        t["levels"] += extra
    return total


def build_lessons(topics, notes):
    """Lessons that follow the worksheets, then app-notes lessons for topics with no worksheet."""
    by_name = {t["name"]: t for t in topics}
    out, covered = [], set()
    for file, (title, unit, mapping) in worksheet_lessons.WORKSHEETS.items():
        sections = worksheet_lessons.read(worksheet_lessons.LIBRARY / file, save_image,
                                          worksheet_lessons.ANSWER_PICTURES.get(title, ()))
        sections = worksheet_lessons.LESSON_CHANGES.get(title, lambda s: s)(sections)
        if {s["number"] for s in sections} != set(mapping):
            raise RuntimeError(f"{title}: the worksheet's sections no longer match worksheet_lessons.py")
        shown, built = set(), []
        for s in sections:
            refs, teach = [], ""
            for topic, skills in mapping[s["number"]]:
                known = [l["name"] for l in by_name[topic]["levels"]]
                for skill in skills:
                    if skill not in known:
                        raise RuntimeError(f"{title}: no skill {skill!r} in {topic}")
                    refs.append([by_name[topic]["id"], skill])
                    covered.add(topic)
                    text = notes[(topic, skill)]
                    method = parse(text, md, inline)["teach"] if text else ""
                    if method and method not in shown:
                        shown.add(method)
                        teach += method
            if not teach and not s["examples"]:
                teach = "<p>Use the methods from the sections above, then try the check questions.</p>"
            built.append({"title": s["title"], "teach": teach, "examples": s["examples"],
                          "warnings": s["warnings"], "refs": refs})
        solutions = worksheet_lessons.LIBRARY / file.replace("/Questions/", "/Solutions/").replace("_Worksheet.docx", "_Worksheet_Solutions.docx")
        spot = worksheet_lessons.read_spot(worksheet_lessons.LIBRARY / file, solutions, save_image) if solutions.exists() else []
        out.append({"id": slug(unit, title), "title": title, "unit": unit, "worksheet": True, "sections": built,
                    **({"spot": spot} if spot else {})})
    for file, (title, unit) in worksheet_lessons.SPOT_ONLY.items():
        solutions = worksheet_lessons.LIBRARY / file.replace("/Questions/", "/Solutions/").replace("_Worksheet.docx", "_Worksheet_Solutions.docx")
        spot = worksheet_lessons.read_spot(worksheet_lessons.LIBRARY / file, solutions, save_image)
        out.append({"id": slug(unit, title), "title": title, "unit": unit, "worksheet": True, "spot": spot,
                    "sections": [{"title": "Spot the Mistake", "examples": [], "warnings": [], "refs": [],
                                  "teach": "<p>Each answer below has a mistake. Work the question out yourself first. Then name the mistake and write a correct answer.</p>"}]})
    for t in topics:
        if t["name"] in covered:
            continue
        sections = [{"title": p["skills"][0] if len(p["skills"]) == 1 else t["name"],
                     "teach": p["teach"], "examples": p["examples"], "warnings": p["warnings"],
                     "refs": [[t["id"], s] for s in p["skills"]]}
                    for p in lesson([(l["name"], notes[(t["name"], l["name"])]) for l in t["levels"]
                                     if not l.get("noncalc")], md, inline)]
        unit = "Number skills" if t["gym"] else t["unit"]
        out.append({"id": t["id"], "title": t["name"], "unit": unit, "worksheet": False, "sections": sections})
    return out


def past_papers():
    index = json.loads((APP / "core/data/past_papers.json").read_text())
    out = {}
    for unit, topics in index["topics"][QUAL].items():
        for topic, entries in topics.items():
            links = []
            for e in entries:
                q = index["questions"][e["id"]]
                label = f"{q['year']} Paper {q['paper']} Q{q['qnum']}"
                if e.get("parts"):
                    label += f" ({e['parts']})"
                links.append({"label": label,
                              "url": f"https://drive.google.com/file/d/{q['drive_id']}/view"})
            out[f"{unit}|{topic}"] = sorted(links, key=lambda x: x["label"], reverse=True)
    return out


def main():
    random.seed(SEED)
    shutil.rmtree(SITE / "img", ignore_errors=True)
    (SITE / "img").mkdir(parents=True)
    shutil.rmtree(SITE / "widgets", ignore_errors=True)
    (SITE / "widgets").mkdir()
    tool_pages()
    (SITE / "data").mkdir(parents=True, exist_ok=True)
    topics, total, all_notes = [], 0, {}
    for unit in COURSE_UNITS + SKILL_UNITS:
        for name in factory.QUAL_REGISTRY[QUAL][unit]:
            if (unit, name) in SKIP:
                continue
            levels = {k: v for k, v in (factory.get_levels(unit, name, QUAL) or {None: None}).items() if not needs_spreadsheet(k)}
            entry = {"id": slug(unit, name), "unit": unit, "name": name,
                     "gym": False, "exact": unit in EXACT_UNITS, "levels": []}
            for level in levels:
                with contextlib.redirect_stdout(io.StringIO()):
                    qs, notes = export_level(unit, name, level)
                if not qs:      # every question needs a spreadsheet upload: left to the app
                    continue
                all_notes[(name, level or name)] = notes
                entry["levels"].append({"name": level or name, "questions": qs,
                                        "exam": bool(level and level.startswith("Exam Style"))})
                total += len(qs)
            if name == "Income Tax and National Insurance":      # pensions are taught before tax
                order = ["Gross Annual Pay", "Overtime and Bonus", "Pension Contributions"]
                entry["levels"].sort(key=lambda l: order.index(l["name"]) if l["name"] in order else len(order))
            topics.append(entry)
            print(f"{unit} / {name}: {sum(len(l['questions']) for l in entry['levels'])}")
    extra = add_non_calculator(topics)
    total += extra
    print(f"non-calculator versions: {extra}")
    extra_topics, extra_lessons = gym_higher.build(SEED)
    print(f"gym and project: {gym_higher.verify(extra_topics)} questions")
    total += sum(len(l["questions"]) for t in extra_topics for l in t["levels"])
    bank = {"course": "Higher Applications of Mathematics", "topics": topics + extra_topics,
            "lessons": build_lessons(topics, all_notes) + extra_lessons, "pastPapers": past_papers()}
    (SITE / "data/bank.js").write_text(
        "window.BANK = " + json.dumps(bank, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(f"\n{total} questions, {len(list((SITE / 'img').iterdir()))} pictures")


if __name__ == "__main__":
    main()
