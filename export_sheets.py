#!/usr/bin/env python3
"""Export spreadsheet questions from N5apps for the site's own spreadsheet (site/sheet_engine.js).

    ~/Documents/Projects/Maths/N5apps/venv/bin/python export_sheets.py

Writes site/data/sheets.js (the list), site/data/sheet-<id>.js (each type's questions, loaded when
opened), a blank .xlsx for each in site/sheets/, and the app's own numbers for the tests in
tests/sheet_checks.json. Reads N5apps only. To add a question type, add it to TYPES and run the tests.
"""
import contextlib
import io
import json
import random
import re
import shutil
import sys
from datetime import date
from pathlib import Path

import openpyxl

HERE = Path(__file__).parent
SITE = HERE / "site"
sys.path.insert(0, str(HERE.parent / "N5apps"))
from core.engine import question_factory as factory  # noqa: E402

QUAL = "Higher"
VARIATIONS = 12
SEED = 2026
INPUT_FILLS = ("FFFF00", "FFF2CC")
HEAD_FILL = "1F3864"
INSTRUCTION = re.compile(r"yellow cells|save the file|^Complete the |^Enter |^Name:$|^Class:$")

LOAN, CARD, MORT = "Loan Schedules", "Credit Cards", "Mortgages"
L, C, M = "finance-loan-schedules", "finance-credit-cards", "finance-mortgages"
CHANGE = "Changes to a loan: overpaying and changing the rate"
MORE, TARGET = "Paying more each month to shorten the term", "Reaching a target balance by the end of a fixed rate"

# id, unit, topic, app level, title, lesson id, section title, options
#   penny: a repayment found by Goal Seek may be 1p either side of the app's figure
#   seek:  Goal Seek question, checked by tests/test_sheets.js: [cell changed, target cell or 0, rounding]
TYPES = [
    ("level-repayment", "Finance", LOAN, "Spreadsheet: Level Repayment", "Loan schedule: level repayment",
     L, "Finding the level repayment with a spreadsheet", {"penny": True, "seek": ["C7", 0, "round"]}),
    ("finance-deal", "Finance", LOAN, "Spreadsheet: Rate of a Finance Deal", "Finance deal: find the rate",
     L, "Finding the effective rate of a finance deal", {"seek": ["C6", 0, None]}),
    ("loan-overpay", "Finance", LOAN, "Spreadsheet: Increased Repayment", "Loan: paying more", L, CHANGE, {}),
    ("loan-holiday", "Finance", LOAN, "Spreadsheet: Payment Holiday", "Loan: payment holiday", L, CHANGE, {}),
    ("loan-rate-change", "Finance", LOAN, "Spreadsheet: Change of Interest Rate", "Loan: the rate changes",
     L, CHANGE, {"penny": True, "seek": ["I7", 0, "round"]}),
    ("card-min-fixed", "Finance", CARD, "Spreadsheet: Minimum vs Fixed Payments", "Credit card: minimum or fixed payments",
     C, "Minimum payments or fixed payments?", {}),
    ("card-pay-more", "Finance", CARD, "Spreadsheet: Payment Goes Up", "Credit card: the payment goes up",
     C, "A credit card schedule", {}),
    ("card-holiday", "Finance", CARD, "Spreadsheet: Payment Holiday", "Credit card: payment holiday",
     C, "A credit card schedule", {}),
    ("card-intro-rate", "Finance", CARD, "Spreadsheet: Introductory Rate Ends", "Credit card: introductory rate ends",
     C, "Comparing cards and balance transfers", {}),
    ("mortgage-level", "Finance", MORT, "Spreadsheet: Level Repayment", "Mortgage: level repayment",
     M, "The mortgage schedule", {"penny": True, "seek": ["C7", 0, "round"]}),
    ("mortgage-maximum", "Finance", MORT, "Spreadsheet: Paying the Maximum", "Mortgage: paying the maximum", M, MORE, {}),
    ("mortgage-overpay", "Finance", MORT, "Spreadsheet: Increased Repayment", "Mortgage: paying more", M, MORE, {}),
    ("mortgage-holiday", "Finance", MORT, "Spreadsheet: Payment Holiday", "Mortgage: payment holiday", M, MORE, {}),
    ("mortgage-target", "Finance", MORT, "Spreadsheet: Target Balance After a Fixed Rate", "Mortgage: reach a target balance",
     M, TARGET, {"seek": ["C7", "C10", "up"]}),
    ("mortgage-rate-change", "Finance", MORT, "Spreadsheet: Change of Interest Rate", "Mortgage: the rate changes",
     M, TARGET, {"penny": True, "seek": ["I7", 0, "round"]}),
    ("savings", "Finance", "Savings Schedule", "Spreadsheet", "Savings schedule",
     "finance-savings-products-and-pensions", "A savings schedule by hand", {}),
    ("frequency-table", "Statistics", "Data and Distributions", "Spreadsheet: Frequency Table", "Survey: frequency table",
     "statistics-data-and-distributions", "Statistical diagrams and tables", {"delete": True}),
    ("recurrence", "Modelling", "Mathematical Modelling", "Spreadsheet: Recurrence Relation Model", "Recurrence model",
     "modelling-recurrence-relation-models", "Recurrence relation models in a spreadsheet", {}),
    ("profit", "Modelling", "Mathematical Modelling", "Spreadsheet: Profit Function", "Profit model",
     "modelling-linear-exponential-and-quadratic-models", "Linear, exponential and quadratic models", {}),
    ("timesheet", "Modelling", "Mathematical Modelling", "Spreadsheet: Data and Functions", "Timesheet: IF, ROUND and totals",
     "modelling-modelling-further-question-types", "Good practice in spreadsheets", {}),
]


def rgb(cell):
    return str(cell.fill.fgColor.rgb)[-6:] if cell.fill.fill_type else ""


def number_kind(cell):
    fmt = cell.number_format or "General"
    if fmt.endswith("%"):
        return "percent"
    return "money" if ".00" in fmt else "plain"


def plain(value):
    return value.strftime("%d/%m/%Y") if isinstance(value, date) else value


def wording(text):
    """The app says download, complete and upload; here the pupil works on the page."""
    cap = lambda m: m[1].upper()
    text = re.sub(r"Download the spreadsheet below and use it to (\w)", r"Use the spreadsheet to \1", text)
    text = re.sub(r"Download the spreadsheet( below)?\.\s*", "", text)
    text = re.sub(r"Download the spreadsheet, (\w)", cap, text)
    text = re.sub(r",?\s*then save it and upload it( here)?", "", text)
    text = re.sub(r"\s*Save the file and upload it( here)?\.", "", text)
    text = re.sub(r"Upload your file; the answer checked is", "The answer checked is", text)
    if re.search(r"download|upload|save the file", text, re.I):
        raise RuntimeError("wording() missed a file instruction: " + text)
    return text


def sheet(blank, done):
    cells = {}
    for row in blank.iter_rows():
        for cell in row:
            ref, value = cell.coordinate, cell.value
            d = {}
            if rgb(cell) in INPUT_FILLS:
                d["input"] = True
                d["sol"] = plain(done[ref].value)
            elif isinstance(value, str) and INSTRUCTION.search(value):
                continue
            elif value is not None:
                d["v"] = plain(done[ref].value if str(value).startswith("=") else value)
            if rgb(cell) == HEAD_FILL:
                d["head"] = True
            if number_kind(cell) != "plain":
                d["fmt"] = number_kind(cell)
            if d:
                cells[ref] = d
    rows = sorted({openpyxl.utils.cell.coordinate_from_string(r)[1] for r in cells})
    columns = {openpyxl.utils.cell.column_index_from_string(openpyxl.utils.cell.coordinate_from_string(r)[0]) for r in cells}
    widths = {letter: round(dim.width) for letter, dim in blank.column_dimensions.items()}
    return {"name": blank.title, "cells": cells, "first": rows[0], "rows": rows[-1],
            "left": min(columns), "cols": max(columns), "widths": widths}


def removed_row(blank, done):
    """The frequency table: which participant's row the finished sheet has taken out."""
    ids = lambda ws: {ws.cell(r, 1).value: r for r in range(6, ws.max_row + 1) if isinstance(ws.cell(r, 1).value, int)}
    before, after = ids(blank), ids(done)
    (gone,) = set(before) - set(after)
    return {"row": before[gone], "who": gone, "from": 6, "to": max(before.values()), "cols": ["A", "B", "C", "D"]}


def build(question, options, name):
    meta = question.metadata
    blank = openpyxl.load_workbook(io.BytesIO(meta["spreadsheet_bytes"]))
    done = openpyxl.load_workbook(io.BytesIO(meta["spreadsheet_solution_bytes"]))
    views = meta["spreadsheet_solution_view"]
    views = views if isinstance(views, list) else [views]
    multi = len(blank.sheetnames) > 1
    # what the app shows for each cell of the finished workbook, to check the site's formulas against
    check = {(f"{view['sheet']}!" if multi else "") + f"{c}{r}": text
             for view in views for r, row in view["rows"] for c, text in zip(view["columns"], row) if text != ""}
    d = {"id": name, "text": wording(question.question_text), "answer": question.correct_answer,
         "answerCell": list(meta["spreadsheet_answer_cell"]), "file": f"sheets/{name}.xlsx",
         "worked": question.worked_solution, "sheets": [sheet(ws, done[ws.title]) for ws in blank]}
    if meta.get("spreadsheet_answer_percent"):
        d["answerPercent"] = True
    for key in ("penny", "seek"):
        if options.get(key):
            d[key] = options[key]
    if options.get("delete"):
        gone = d["delete"] = removed_row(blank.worksheets[0], done.worksheets[0])
        # the site moves the rows up itself, so hold each participant's answer on the row it starts on
        for r in range(gone["from"], gone["to"] + 1):
            cell = d["sheets"][0]["cells"].get(f"D{r}")
            if cell and cell.get("input"):
                moved = r if r < gone["row"] else r - 1
                cell["sol"] = None if r == gone["row"] else done.worksheets[0][f"D{moved}"].value
    for ws in blank:
        for row in ws.iter_rows():
            for cell in row:
                if isinstance(cell.value, str) and re.search(r"save the file|upload", cell.value):
                    cell.value = "Fill in the yellow cells."
    blank.save(SITE / "sheets" / f"{name}.xlsx")
    return d, check


def main():
    shutil.rmtree(SITE / "sheets", ignore_errors=True)
    (SITE / "sheets").mkdir(parents=True)
    for old in (SITE / "data").glob("sheet-*.js"):
        old.unlink()
    index, checks = [], {}
    for type_id, unit, topic, level, title, lesson, section, options in TYPES:
        random.seed(f"{SEED}-{type_id}")
        variations, seen = [], set()
        for _ in range(VARIATIONS * 20):
            if len(variations) == VARIATIONS:
                break
            with contextlib.redirect_stdout(io.StringIO()):
                q = factory.generate_question(unit, topic, level, qualification=QUAL)
            book = openpyxl.load_workbook(io.BytesIO(q.metadata["spreadsheet_bytes"]))
            key = (q.question_text, str([[c.value for c in row] for ws in book for row in ws.iter_rows()]))
            if key in seen:
                continue
            seen.add(key)
            name = f"{type_id}-{len(variations) + 1}"
            data, checks[name] = build(q, options, name)
            variations.append(data)
        (SITE / "data" / f"sheet-{type_id}.js").write_text(
            f"window.SHEET_DATA = window.SHEET_DATA || {{}};\nwindow.SHEET_DATA[{json.dumps(type_id)}] = "
            + json.dumps(variations, ensure_ascii=False, separators=(",", ":")) + ";\n")
        index.append({"id": type_id, "unit": unit, "topic": topic, "title": title,
                      "lesson": [lesson, section], "count": len(variations)})
        print(f"{type_id}: {len(variations)}")
    (SITE / "data" / "sheets.js").write_text("window.SHEETS = " + json.dumps(index, ensure_ascii=False) + ";\n")
    (HERE / "tests" / "sheet_checks.json").write_text(json.dumps(checks, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
