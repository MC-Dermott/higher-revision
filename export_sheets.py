#!/usr/bin/env python3
"""Export spreadsheet questions from N5apps for the site's own spreadsheet (site/sheet_engine.js).

    ~/Documents/Projects/Maths/N5apps/venv/bin/python export_sheets.py

Writes site/data/sheets.js and a blank .xlsx for each variation in site/sheets/. Reads N5apps only.
To add a question type, add it to TYPES (and check tests/test_sheets.js still passes).
"""
import contextlib
import io
import json
import random
import re
import shutil
import sys
from pathlib import Path

import openpyxl

SITE = Path(__file__).parent / "site"
sys.path.insert(0, str(Path(__file__).parent.parent / "N5apps"))
from core.engine import question_factory as factory  # noqa: E402

QUAL = "Higher"
VARIATIONS = 12
SEED = 2026
TYPES = [  # (site id, unit, topic, app level, title, [lesson id, section title] to sit in, or None)
    ("level-repayment", "Finance", "Loan Schedules", "Spreadsheet: Level Repayment", "Loan schedule: level repayment",
     ["finance-loan-schedules", "Finding the level repayment with a spreadsheet"]),
]
LIVE = {"level-repayment"}      # ids linked from their topic's Practice page; others are reachable only by their address


def number_kind(cell):
    fmt = cell.number_format or "General"
    if fmt.endswith("%"):
        return "percent"
    return "money" if ".00" in fmt else "plain"


def wording(text):
    """The app says download, complete and upload; here the pupil works on the page."""
    text = re.sub(r"Download the spreadsheet below\.\s*", "", text)
    return re.sub(r",?\s*then save it and upload it here", "", text)


def grid(question):
    meta = question.metadata
    blank = openpyxl.load_workbook(io.BytesIO(meta["spreadsheet_bytes"])).active
    done = openpyxl.load_workbook(io.BytesIO(meta["spreadsheet_solution_bytes"])).active
    cells = {}
    for row in blank.iter_rows():
        for cell in row:
            ref = cell.coordinate
            if cell.row < 3:          # the title and the file instructions are not part of the grid
                continue
            d = {}
            if cell.fill.fill_type and str(cell.fill.fgColor.rgb).endswith("FFFF00"):
                d["input"] = True
                d["sol"] = done[ref].value
            elif cell.value is not None:
                d["v"] = cell.value
                if isinstance(cell.value, str) and cell.value.startswith("="):
                    d["v"] = done[ref].value
            if cell.fill.fill_type and str(cell.fill.fgColor.rgb).endswith("1F3864"):
                d["head"] = True
            if number_kind(cell) != "plain":
                d["fmt"] = number_kind(cell)
            if d:
                cells[ref] = d
    widths = {letter: round(dim.width) for letter, dim in blank.column_dimensions.items()}
    return {"cells": cells, "rows": blank.max_row, "cols": blank.max_column, "widths": widths}


def download(question, path):
    wb = openpyxl.load_workbook(io.BytesIO(question.metadata["spreadsheet_bytes"]))
    wb.active["A2"] = "Fill in the yellow cells."
    wb.save(path)


def main():
    random.seed(SEED)
    shutil.rmtree(SITE / "sheets", ignore_errors=True)
    (SITE / "sheets").mkdir(parents=True)
    out = []
    for type_id, unit, topic, level, title, lesson in TYPES:
        variations, seen = [], set()
        while len(variations) < VARIATIONS:
            with contextlib.redirect_stdout(io.StringIO()):
                q = factory.generate_question(unit, topic, level, qualification=QUAL)
            if q.question_text in seen:
                continue
            seen.add(q.question_text)
            name = f"{type_id}-{len(variations) + 1}"
            download(q, SITE / "sheets" / f"{name}.xlsx")
            view = q.metadata["spreadsheet_solution_view"]
            columns = view["columns"]
            # what the app shows for each cell of the finished sheet, to check the site's formulas against
            check = {f"{c}{r}": text for r, row in view["rows"] for c, text in zip(columns, row) if text != ""}
            variations.append({"id": name, "text": wording(q.question_text), "answer": q.correct_answer,
                               "answerCell": q.metadata["spreadsheet_answer_cell"][1],
                               "file": f"sheets/{name}.xlsx", "worked": q.worked_solution, "check": check, **grid(q)})
        out.append({"id": type_id, "unit": unit, "topic": topic, "title": title, "live": type_id in LIVE, "lesson": lesson, "variations": variations})
    (SITE / "data" / "sheets.js").write_text("window.SHEETS = " + json.dumps(out, ensure_ascii=False) + ";\n")
    print(f"{len(out)} spreadsheet question type(s), {sum(len(t['variations']) for t in out)} variations")


if __name__ == "__main__":
    main()
