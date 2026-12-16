"""Lessons that follow Luke's worksheets: the same sections, in the same order, with the worksheet's
own worked examples and common-error notes. The worksheets are only read."""
import html
import io
import re
from pathlib import Path

import docx
from docx.oxml.ns import qn

LIBRARY = Path.home() / ("Library/CloudStorage/OneDrive-GlowScotland/Resources/Apps/"
                         "Higher Apps/Worksheets")
M = "{http://schemas.openxmlformats.org/officeDocument/2006/math}"

# worksheet file -> (lesson title, unit, {section: [(app topic, [skills])]}). Sections are numbered 1, 2, 3 or lettered A, B, C.
# Spot the Mistake and Further Practice sections are left out: they hold questions only (their error types feed the Gap Buster
# and each skill's common-error notes). A section's skills supply its method notes and its check questions.
def one(topic, *skills):
    return [(topic, list(skills))]


EIR, INT, PV, LS, MORT, CC = "Effective Interest Rates", "Interest", "Present Value", "Loan Schedules", "Mortgages", "Credit Cards"
SPP, ITNI, VAT, INF, RP = "Savings Products and Pensions", "Income Tax and National Insurance", "VAT and LBTT", "Inflation and Insurance", "Reverse Percentages"
NET, RISK, MM = "Networks", "Risk and Expected Value", "Mathematical Modelling"
CR, DD, HT, VT = "Correlation and Regression", "Data and Distributions", "Hypothesis Testing", "Probability"

WORKSHEETS = {
    "Finance/Questions/Credit_Cards_Worksheet.docx": ("Credit Cards", "Finance", {
        1: one(CC, "Calculator Questions"), 2: one(CC, "Calculator Questions"), 3: one(CC, "Calculator Questions"),
        4: one(CC, "Loans in All Forms"), 5: one(CC, "Purpose and Risks of Credit Cards")}),
    "Finance/Questions/Effective_Interest_Rates_Worksheet.docx": ("Effective Interest Rates", "Finance", {
        1: one(EIR, "Annual to Monthly", "Monthly to Annual", "Quarterly Rates"),
        2: one(INT, "Single Deposit", "Appreciation and Depreciation") + one(EIR, "Part-Year Growth"),
        3: one(EIR, "Rates That Change"),
        4: one(INT, "Multiple Deposits") + one(EIR, "Loan Before Repayments", "Comparing Products")}),
    "Finance/Questions/Present_Value_Worksheet.docx": ("Present Value", "Finance", {
        1: one(PV, "Single Amount"),
        2: one(INT, "Minimum Deposit for a Goal") + one(EIR, "Part-Year Growth"),
        3: one(PV, "Working Backwards"),
        4: one(PV, "Series of Payments", "Growing Payments", "Payment Patterns", "Payments at Several Times", "Payments in Another Currency"),
        5: one(PV, "Finding the Rate")}),
    "Finance/Questions/Loan_Schedules_Worksheet.docx": ("Loan Schedules", "Finance", {
        1: one(LS, "Single, Interest-only and Level Repayments", "Decreasing Repayments"),
        2: one(LS, "Calculator Questions"),
        3: one(EIR, "Loan Before Repayments", "Comparing Products"),
        4: one(LS, "Repayment Holiday", "Change of Term"),
        5: one(LS, "Purpose and Risks of Borrowing")}),
    "Finance/Questions/Mortgages_Worksheet.docx": ("Mortgages", "Finance", {
        1: one(MORT, "Calculator Questions"), 2: one(MORT, "Calculator Questions", "Repayment Holiday"),
        3: one(MORT, "Calculator Questions"), 4: one(MORT, "Rate Rise and Affordability"),
        5: one(LS, "Purpose and Risks of Borrowing")}),
    "Finance/Questions/Savings_Products_and_Pensions_Worksheet.docx": ("Savings Products and Pensions", "Finance", {
        1: one(SPP, "Lifetime ISA"), 2: one(SPP, "Savings Schedule by Hand"), 3: one(SPP, "Pension Contributions"),
        4: one(SPP, "Deposit for a Goal", "Time to Reach a Goal"),
        5: one(SPP, "Spend or Save, Loan or Savings", "Saving Earlier or Later", "Purpose and Risks of Savings")}),
    "Finance/Questions/Inflation_and_Insurance_Worksheet.docx": ("Inflation and Insurance", "Finance", {
        1: one(INF, "Price Index and Purchasing Power"), 2: one(INF, "Adjusting a Price with CPI"),
        3: one(INF, "Keeping Up with Inflation", "Rate of Inflation"),
        4: one(INF, "Insurance Payout", "Premium and Excess", "Expected Cost of Insurance", "Purpose and Risks of Insurance")}),
    "Finance/Questions/Income_Tax_and_National_Insurance_Worksheet.docx": ("Income Tax and National Insurance", "Finance", {
        "A": one(ITNI, "Gross Annual Pay", "Overtime and Bonus"), "P": one(ITNI, "Pension Contributions"),
        "B": one(ITNI, "Income Tax", "Comparing Tax Systems"), "C": one(ITNI, "National Insurance"),
        "D": one(ITNI, "Net Monthly Income", "Net Annual Salary, Tax Given")}),
    "Finance/Questions/VAT_and_LBTT_Worksheet.docx": ("VAT and LBTT", "Finance", {
        "A": one(VAT, "VAT-Inclusive Price"), "B": one(VAT, "Price Before VAT"), "C": one(VAT, "VAT Percentage of a Shop"),
        "D": one(VAT, "LBTT", "Stamp Duty and LBTT")}),
    "Finance/Questions/Reverse_Percentages_Worksheet.docx": ("Reverse Percentages", "Finance", {
        "A": one(RP, "Reverse Percentages"), "B": one(RP, "Reverse Percentages"), "C": one(RP, "Reverse Percentages")}),
    "Planning/Questions/Networks_Worksheet.docx": ("Networks", "Planning", {
        1: one(NET, "PERT"), 2: one(NET, "PERT"), 3: one(NET, "Gantt"),
        4: one(NET, "Delays and Float", "Comparing and Converting PERT and Gantt"), 5: one(NET, "PERT", "Gantt", "Project Software Output")}),
    "Planning/Questions/Risk_and_Expected_Value_Worksheet.docx": ("Risk and Expected Value", "Planning", {
        1: one(RISK, "Expected Cost of a Single Risk"), 2: one(RISK, "Expected Cost of a Single Risk"),
        3: one(RISK, "Combining Two Independent Risks"), 4: one(RISK, "Comparing Control Measures"),
        5: one(RISK, "Comparing Control Measures", "Expected Value Decisions", "Cost-Benefit of a Project", "Managing a Project")}),
    "Modelling/Questions/Variables_Units_and_Rates_of_Change_Worksheet.docx": ("Variables, Units and Rates of Change", "Modelling", {
        1: one(MM, "Units Consistency")}),
    "Modelling/Questions/Linear_Exponential_and_Quadratic_Models_Worksheet.docx": ("Linear, Exponential and Quadratic Models", "Modelling", {
        1: one(MM, "Suggest a Model", "Choose Between Two Formulae")}),
    "Modelling/Questions/Recurrence_Relation_Models_Worksheet.docx": ("Recurrence Relation Models", "Modelling", {
        1: one(MM, "Calculator Questions")}),
    "Modelling/Questions/Graphs_That_Model_a_Situation_Worksheet.docx": ("Graphs That Model a Situation", "Modelling", {
        1: one(MM, "Reading a Model's Graph")}),
    "Modelling/Questions/Errors_Tolerance_and_Limits_Worksheet.docx": ("Errors, Tolerance and Limits", "Modelling", {
        1: one(MM, "Tolerance", "Precision and Accuracy")}),
    "Modelling/Questions/Estimation_and_Evaluating_Models_Worksheet.docx": ("Estimation and Evaluating Models", "Modelling", {
        1: one(MM, "Estimation", "Implausible Predictions", "Misrepresented Data")}),
    "Modelling/Questions/Modelling_Further_Question_Types_Worksheet.docx": ("Modelling: Further Question Types", "Modelling", {
        1: one(MM, "Suggest a Model"), 2: one(MM, "Choose Between Two Formulae"), 3: one(MM, "Implausible Predictions"),
        4: one(MM, "Improving a Model"), 5: one(MM, "Precision and Accuracy"), 6: one(MM, "Units Consistency"),
        7: one(MM, "Good Spreadsheet Practice")}),
    "Statistics/Questions/Data_and_Distributions_Worksheet.docx": ("Data and Distributions", "Statistics", {
        1: one(DD, "Counts and Proportions"), 2: one(DD, "Calculator Questions"), 3: one(DD, "Median and IQR for Skewed Data"),
        4: one(DD, "Median and IQR for Skewed Data"), 5: one("Standard Deviation", "Standard Deviation")}),
    "Statistics/Questions/Correlation_and_Regression_Worksheet.docx": ("Correlation and Regression", "Statistics", {
        1: one(CR, "Scatter Plots and Describing Correlation"), 2: one(CR, "The Correlation Coefficient"),
        3: one(CR, "Calculating r and the Regression Line from Data", "Interpreting Slope and Intercept"),
        4: one(CR, "Making Predictions"), 5: one(CR, "Trends and Seasonality")}),
    "Statistics/Questions/Hypothesis_Testing_Worksheet.docx": ("Hypothesis Testing", "Statistics", {
        1: one(HT, "Research Questions and Choosing a Test"), 2: one(HT, "Writing Hypotheses"),
        3: one(HT, "Interpreting p-values and Conclusions"), 4: one(HT, "Calculating a Test from Data"),
        5: one(HT, "Confidence Intervals", "Reading Confidence Intervals"), 6: one(HT, "Errors and Confounding", "Size of an Effect")}),
    "Statistics/Questions/Venn_and_Tree_Diagrams_Worksheet.docx": ("Venn and Tree Diagrams", "Statistics", {
        1: one(VT, "Two-Set Venn Diagrams"), 2: one(VT, "Three-Set Venn Diagrams"), 3: one(VT, "Combining Events from a Venn Diagram"),
        4: one(VT, "Two-Way Tables"), 5: one(VT, "Tree Diagrams: Independent Events"),
        6: one(VT, "Tree Diagrams: Without Replacement and Conditional")}),
}
ANSWER_PICTURES = {}


# ---------------------------------------------------------------- pensions before tax
def _worked(intro, *lines):
    return {"intro": f"<p>{intro}</p>", "lines": [f"<p>{line}</p>" for line in lines]}


def pensions_first(sections):
    """The income tax worksheet teaches pensions last and its tax example has none. Pupils then forget to take the
    pension off. So the lesson gets a pension section before income tax, and its examples all have a pension."""
    by = {s["number"]: s for s in sections}
    pension = {"number": "P", "title": "Pension Contributions: Take Them Off First", "examples": [
        _worked("Seonaid earns £30,000 a year. She pays 4% of her salary into a pension. "
                "What salary is her income tax worked out on?",
                "Pension: 4% of £30,000 = £1,200",
                "Taxable income: £30,000 − £1,200 = £28,800",
                "Her income tax is worked out on £28,800, not £30,000."),
        _worked("Zara earns £32,000 a year. She pays 6.5% into a pension. Her employer pays in 18%. "
                "What goes into the pension? What salary is taxed?",
                "Zara pays: 6.5% of £32,000 = £2,080",
                "Her employer pays: 18% of £32,000 = £5,760",
                "Total into the pension: £2,080 + £5,760 = £7,840",
                "Only the £2,080 Zara pays herself comes off her salary.",
                "Do NOT take off the employer's £5,760. It was never part of her salary.",
                "Taxable income: £32,000 − £2,080 = £29,920")],
        "warnings": ["<p>Taking off the employer's contribution. Only take off what the person pays in.</p>",
                     "<p>Working out tax on the full salary. Take your own pension contribution off first.</p>"]}
    by["B"]["examples"] = [_worked(
        "Fionnlagh's gross annual salary is £48,000. He pays 5% of his salary into a pension. "
        "Calculate the total income tax he pays in a year.",
        "Pension first: 5% of £48,000 = £2,400",
        "Taxable income: £48,000 − £2,400 = £45,600",
        "Personal Allowance:  £12,570 taxed at 0%  =  £0",
        "Starter rate:  £15,397 − £12,570 = £2,827 taxed at 19%  =  £537.13",
        "Basic rate:  £27,491 − £15,397 = £12,094 taxed at 20%  =  £2,418.80",
        "Intermediate rate:  £43,662 − £27,491 = £16,171 taxed at 21%  =  £3,395.91",
        "Higher rate:  £45,600 − £43,662 = £1,938 taxed at 42%  =  £813.96",
        "Total tax = £537.13 + £2,418.80 + £3,395.91 + £813.96 = £7,165.80")]
    by["B"]["warnings"].insert(0, "<p>Forgetting the pension. Take it off the salary before you use the tax bands.</p>")
    by["C"]["examples"] = [_worked(
        "Mòrag's gross monthly salary is £4,800. She pays 5% into a pension. "
        "Calculate how much National Insurance she pays in a month.",
        "Do NOT take the pension off for National Insurance. Use the full £4,800.",
        "8% band:  £4,189 − £1,048 = £3,141 at 8%  =  £251.28",
        "2% band:  £4,800 − £4,189 = £611 at 2%  =  £12.22",
        "Total National Insurance = £251.28 + £12.22 = £263.50")]
    order = sections[:]
    order.insert(order.index(by["B"]), pension)
    return order


LESSON_CHANGES = {"Income Tax and National Insurance": pensions_first}
SPOT_ONLY = {"Modelling/Questions/Modelling_Spot_the_Mistake_Worksheet.docx": ("Modelling: Spot the Mistake", "Modelling")}


SECTION = re.compile(r"^(?:Section (\d+|[A-Z])|(★)[^—]*?)\s*—\s*(.+)$")
BOX = re.compile(r"^\s*(★ More advanced)?\s*(worked )?example", re.I)
ASKS = re.compile(r"\?\s*(\([^)]*\))?\s*$|^(Calculate|Work out|Find|How|Determine|What|Which|Compare|Construct|"
                  r"Show that|Give your|Is |Does |Do )|^(\([a-d]\) )?(Draw|Estimate) |"
                  r"^(Write down |Write [£\d]|Convert [£\d]|Round [£\d])|"
                  r"\b(Calculate|Work out|Give your answer|Determine|Find the)\b[^=]*[.)]\s*$")


def omml(el):
    """The little maths markup the worksheets use: fractions, powers, roots and plain runs."""
    tag = el.tag.replace(M, "")
    kids = lambda name: "".join(omml(c) for c in el.findall(M + name))
    if tag == "t":
        return html.escape(el.text or "")
    if tag == "f":
        return f'<span class="frac"><span>{kids("num")}</span><span>{kids("den")}</span></span>'
    if tag == "sSup":
        return f"{kids('e')}<sup>{kids('sup')}</sup>"
    if tag == "sSub":
        return f"{kids('e')}<sub>{kids('sub')}</sub>"
    if tag == "rad":
        return f'{kids("deg")}√<span class="root">{kids("e")}</span>'
    if tag == "d":
        return "(" + kids("e") + ")"
    return "".join(omml(c) for c in el)


def paragraph(p):
    """(html, plain text) of one paragraph, keeping superscripts and equations."""
    out, plain = [], []
    for el in p.iter(qn("w:r"), M + "oMath"):
        if el.tag == M + "oMath":
            out.append(omml(el))
            plain.append("=")
            continue
        text = "".join((c.text or "") if c.tag == qn("w:t") else " " for c in el
                       if c.tag in (qn("w:t"), qn("w:tab"), qn("w:br")))
        if not text:
            continue
        plain.append(text)
        piece = html.escape(text, quote=False)
        align = el.find(f"{qn('w:rPr')}/{qn('w:vertAlign')}")
        if align is not None and align.get(qn("w:val")) in ("superscript", "subscript"):
            tag = "sup" if align.get(qn("w:val")) == "superscript" else "sub"
            piece = f"<{tag}>{piece}</{tag}>"
        out.append(piece)
    return "".join(out).strip(), "".join(plain).strip()


def pictures(doc, el, save_image):
    out = []
    for blip in el.iter(qn("a:blip")):
        part = doc.part.related_parts.get(blip.get(qn("r:embed")))
        if part is None:
            continue
        width = 360
        drawing = blip
        while drawing is not None and drawing.tag != qn("w:drawing"):
            drawing = drawing.getparent()
        if drawing is not None:
            extent = next(drawing.iter(qn("wp:extent")), None)
            if extent is not None:
                width = min(520, round(int(extent.get("cx")) / 9525))
        image = save_image(part.blob)
        out.append(f'<img src="{image["src"]}" alt="Diagram" style="width:{width}px" loading="lazy">')
    return "".join(out)


def table(doc, tbl, save_image):
    rows = []
    for tr in tbl.findall(qn("w:tr")):
        cells = []
        for tc in tr.findall(qn("w:tc")):
            inner = "<br>".join(filter(None, (paragraph(p)[0] for p in tc.iter(qn("w:p")))))
            cells.append(f"<td>{inner}{pictures(doc, tc, save_image)}</td>")
        rows.append("<tr>" + "".join(cells) + "</tr>")
    return f'<div class="scroll"><table>{"".join(rows)}</table></div>'


def is_layout(tbl):
    """A table used to place a diagram beside text (flatten it), not a table of data (keep it)."""
    return len(tbl.findall(qn("w:tr"))) == 1 or next(tbl.iter(qn("a:blip")), None) is not None


def contents(cell):
    """The paragraphs and data tables of a box, in reading order, looking through layout tables."""
    for child in cell.iterchildren():
        if child.tag == qn("w:p"):
            yield child
        elif child.tag == qn("w:tbl"):
            if is_layout(child):
                for inner in child.iter(qn("w:tc")):
                    if next(inner.iterancestors(qn("w:tbl"))) is child:
                        yield from contents(inner)
            else:
                yield child


def example(doc, box, save_image, answer_pictures=False):
    """Split a worked example box into the question (shown), the working (revealed line by line) and
    any common-error note printed inside the box."""
    blocks, warnings = [], []                       # blocks: (kind, html, plain)
    cells = [tc for tr in box.findall(qn("w:tr")) for tc in tr.findall(qn("w:tc"))]      # a box may have a header row and a body row
    for child in (c for tc in cells for c in contents(tc)):
        if child.tag == qn("w:tbl"):
            blocks.append(("table", table(doc, child, save_image), ""))
            continue
        markup, text = paragraph(child)
        pics = pictures(doc, child, save_image)
        label = re.match(r"^\s*(★ More advanced)?\s*(Worked )?Example(\s*\d+)?\s*(—[^.?]*$)?:?\s*", text)
        if label:
            text = text[label.end():]
            markup = html.escape(text, quote=False)
        if pics:
            blocks.append(("img", pics, text))
        if text.startswith("⚠"):
            warnings.append("<p>" + re.sub(r"^⚠\s*(Common error:\s*)?", "", markup) + "</p>")
        elif markup and text:
            blocks.append(("p", markup, text))
    solution = next((i for i, b in enumerate(blocks) if re.fullmatch(r"(Solution|Working)\s*:?", b[2])), None)
    if solution is not None:
        question, working = blocks[:solution], blocks[solution + 1:]
    else:
        # by default the question runs to the end of the first paragraph of text
        if not blocks:
            return {"intro": "", "lines": []}, warnings
        cut = next((i + 1 for i, b in enumerate(blocks) if b[0] == "p"), 1)
        first = blocks[cut - 1][2]
        short = first.startswith(("Calculate ", "Write ")) and len(first) < 70
        for i, (kind, _, text) in enumerate(blocks):
            if kind == "p" and not short and ASKS.search(text):
                cut = i + 1
        while cut < len(blocks) and blocks[cut][0] in ("img", "table") and "=" not in blocks[cut - 1][2]:
            cut += 1
        question, working = blocks[:cut], blocks[cut:]
    # put each diagram on the right side of the reveal, wherever it sat in the box
    if answer_pictures:
        pictures_last = [b for b in question + working if b[0] == "img"]   # finished picture revealed last
        question = [b for b in question if b[0] != "img"]
        working = [b for b in working if b[0] != "img"] + pictures_last
    else:
        question = question + [b for b in working if b[0] == "img"]
        working = [b for b in working if b[0] != "img"]
    render = lambda b: f"<p>{b[1]}</p>" if b[0] == "p" else b[1]
    return {"intro": "".join(map(render, question)), "lines": [render(b) for b in working]}, warnings


def read(path, save_image, answer_pictures=()):
    """[{"number", "title", "examples", "warnings"}] for every teaching section of a worksheet."""
    doc = docx.Document(str(path))
    sections, current = [], None
    for el in doc.element.body.iterchildren():
        if el.tag == qn("w:p"):
            markup, text = paragraph(el)
            heading = SECTION.match(text)
            if heading:
                current = None
                if not re.search(r"spot the mistake|further practice", text, re.I):
                    current = {"number": (int(heading[1]) if heading[1].isdigit() else heading[1]) if heading[1] else "*", "title": heading[3].strip(),
                               "examples": [], "warnings": []}
                    sections.append(current)
            elif current and text.startswith("⚠"):
                current["warnings"].append("<p>" + re.sub(r"^⚠\s*(Common error:\s*)?", "", markup) + "</p>")
        elif el.tag == qn("w:tbl") and current:
            head = "".join(t.text or "" for t in el.iter(qn("w:t")))
            if BOX.match(head):
                hide = answer_pictures is True or current["number"] in (answer_pictures or ())
                worked, warnings = example(doc, el, save_image, hide)
                current["examples"].append(worked)
                current["warnings"] += warnings
    return sections


# ---------------------------------------------------------------- Spot the Mistake
def _texts(el):
    """Paragraph (html, plain) pairs of a block, looking inside tables."""
    for p_ in el.iter(qn("w:p")):
        markup, text = paragraph(p_)
        if text:
            yield markup, text


def read_spot(path, solutions_path, save_image):
    """[{"q", "mistake", "fix"}]: the worksheet's Spot the Mistake questions (the pupil's answer) with the marking
    scheme's (a) the mistake and (b) a correct answer."""
    doc = docx.Document(str(path))
    items, inside = [], False
    for el in doc.element.body.iterchildren():
        if el.tag == qn("w:p"):
            text = paragraph(el)[1]
            if SECTION.match(text):
                inside = bool(re.search(r"spot the mistake", text, re.I))
        elif el.tag == qn("w:tbl") and inside:
            parts = list(_texts(el))
            if not parts or not re.match(r"Question\s+(\d+)", parts[0][1]):
                continue
            number = int(re.match(r"Question\s+(\d+)", parts[0][1])[1])
            cut = next((i for i, (_, t) in enumerate(parts) if re.match(r"\(a\)", t)), len(parts))
            body = parts[1:cut]
            header = parts[0][1]
            lead = re.sub(r"^Question\s+\d+\s*(?:—\s*[^\[]*)?(?:\[[^\]]*\])?\s*", "", header)
            html_ = ("<p>" + html.escape(lead, quote=False) + "</p>" if lead else "") + "".join(f"<p>{m}</p>" for m, _ in body)
            items.append({"n": number, "q": html_ + pictures(doc, el, save_image)})
    answers = {}
    sol = docx.Document(str(solutions_path))
    for _, text in _texts(sol.element.body):
        m = re.match(r"(\d+)\s*\(?([ab])\)\)?\s*(.*)$", text)
        if m:
            answers.setdefault(int(m[1]), {})[m[2]] = re.sub(r"\s*\(\d+ marks?\)\s*$", "", m[3]).strip()
    out = []
    for it in items:
        a = answers.get(it["n"], {})
        if a.get("a") and a.get("b"):
            out.append({"q": it["q"], "mistake": html.escape(a["a"], quote=False), "fix": html.escape(a["b"], quote=False)})
    return out
