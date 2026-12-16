"""Writes site/never_miss.js (the never-miss topics and, for the lesson badges, how often every exam topic came up): the exam
topics that came up in EVERY Higher exam since 2022, with the site topics/skills that cover each one and how many marks it is
worth a year. Source: the past paper topic tags (.pipeline-tools/haom_pp_booklet/pp_data.py) and the marks in
site/data/papers.js. A part that tests two topics has its marks shared between them.
Run after adding a new year's paper: python3 build_never_miss.py"""
import json, pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(pathlib.Path.home() / "Library/CloudStorage/OneDrive-GlowScotland/Resources/Apps/.pipeline-tools/haom_pp_booklet"))
from pp_data import TOPICS, YEARS   # noqa: E402

OUT = HERE / "site" / "never_miss.js"
TAX = "finance-income-tax-and-national-insurance"
MODEL = "modelling-mathematical-modelling"

# exam topic (as named in pp_data) -> (short name for pupils, [(site topic id, [skill names]; [] = every skill)])
MAP = {
    "PERT charts, critical path and float": ("PERT charts and critical path", [("planning-networks", ["PERT", "Delays and Float", "Project Software Output"])]),
    "Gantt charts": ("Gantt charts", [("planning-networks", ["Gantt", "Comparing and Converting PERT and Gantt"])]),
    "Effective interest rates and accumulated values": ("Interest rates", [("finance-effective-interest-rates", []),
        ("finance-interest", ["Single Deposit", "Multiple Deposits", "Appreciation and Depreciation"])]),
    "Income tax, National Insurance and net pay": ("Income tax and National Insurance", [(TAX, [])]),
    "Types of model, variables and rates": ("Models, variables and rates", [(MODEL, ["Suggest a Model", "Choose Between Two Formulae", "Units Consistency"])]),
    "Graphs that model a situation": ("Graphs that model", [(MODEL, ["Reading a Model's Graph"])]),
    "Estimation": ("Estimation", [(MODEL, ["Estimation"])]),
}
# lesson id -> exam topic(s) shown in that lesson's "in the exam" badge
LESSONS = {
    "finance-credit-cards": ["Credit cards"],
    "finance-effective-interest-rates": ["Effective interest rates and accumulated values"],
    "finance-present-value": ["Present value and working backwards"],
    "finance-loan-schedules": ["Loan schedules"],
    "finance-mortgages": ["Mortgages"],
    "finance-savings-products-and-pensions": ["Savings products and pensions"],
    "finance-inflation-and-insurance": ["Inflation and the Consumer Price Index", "Insurance"],
    TAX: ["Income tax, National Insurance and net pay"],
    "planning-networks": ["PERT charts, critical path and float", "Gantt charts"],
    "planning-risk-and-expected-value": ["Risk and expected value"],
    "modelling-variables-units-and-rates-of-change": ["Types of model, variables and rates"],
    "modelling-linear-exponential-and-quadratic-models": ["Types of model, variables and rates"],
    "modelling-recurrence-relation-models": ["Recurrence relations (spreadsheet)"],
    "modelling-graphs-that-model-a-situation": ["Graphs that model a situation"],
    "modelling-errors-tolerance-and-limits": ["Error and tolerance"],
    "modelling-estimation-and-evaluating-models": ["Estimation", "Evaluating models, claims and predictions"],
    "statistics-data-and-distributions": ["Types of data, sampling and bias", "Statistical diagrams, summaries and spreadsheet data"],
    "statistics-correlation-and-regression": ["Correlation and regression"],
    "statistics-hypothesis-testing": ["Hypothesis testing"],
    "statistics-venn-and-tree-diagrams": ["Probability: Venn and tree diagrams"],
}

papers = json.loads((HERE / "site/data/papers.js").read_text().strip().removeprefix("window.PAPERS = ").removesuffix(";"))["questions"]
tags = {name: by_year for _unit, topics in TOPICS for name, by_year in topics}


def refs(by_year):
    """[(year, question number, part letter or "" for the whole question)]"""
    for year, labels in by_year.items():
        for label in labels:
            n = label.rstrip("abcdefghi")
            yield year, int(n), label[len(n):][:1]


shared = {}                      # (year, question, part) -> how many topics it is tagged with
for by_year in tags.values():
    for ref in set(refs(by_year)):
        shared[ref] = shared.get(ref, 0) + 1

marks = {}
for name, by_year in tags.items():
    for year, n, letter in set(refs(by_year)):
        parts = [m for label, m in papers[f"{year}-1-{n}"]["parts"] if not letter or label.startswith(letter)]
        assert parts, f"no marks for {year} Q{n}{letter} ({name})"
        marks[name] = marks.get(name, 0) + sum(parts) / shared[(year, n, letter)]

total = sum(m for q in papers.values() for _label, m in q["parts"])
freq = {}
for name, by_year in tags.items():
    years = sorted(y for y, v in by_year.items() if v)
    freq[name] = {"sittings": len(years), "marksPerYear": round(marks[name] / len(YEARS), 1), "pct": round(100 * marks[name] / total, 1), "years": years}

every = sorted((n for n in freq if freq[n]["sittings"] == len(YEARS)), key=lambda n: -marks[n])
missing = [n for n in every if n not in MAP]
assert not missing and set(MAP) <= set(every), f"MAP is out of date. Add: {missing}. Remove: {sorted(set(MAP) - set(every))}"
items = [{"name": MAP[n][0], "marksPerYear": freq[n]["marksPerYear"], "pct": freq[n]["pct"], "from": [list(s) for s in MAP[n][1]]} for n in every]
for names in LESSONS.values():
    for n in names:
        assert n in freq, n
exam = {"years": YEARS, "topics": freq, "lessons": LESSONS}
OUT.write_text("/* Made by build_never_miss.py from the past paper topic tags. Do not edit by hand. */\n"
               f"window.NEVER_MISS = {{years: {len(YEARS)}, first: {YEARS[0]}, items: {json.dumps(items, indent=1)}}};\n"
               f"window.EXAM_FREQ = {json.dumps(exam)};\n")
for i in items:
    print(f"{i['marksPerYear']:5}  {i['name']}")
print("share of all marks covered:", round(sum(i["pct"] for i in items), 1), "%")
