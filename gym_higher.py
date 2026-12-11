"""Higher Skills Gym (spreadsheet and R coding) and the Project section, written for the site rather than the app.

build() returns (topics, lessons) in the same shape export_bank.py builds from the app, so they drop into bank.js.
Every number is computed here, not typed in by hand, and verify() re-checks them.

Marking: a code answer sets "code": "xl" or "r" (and optionally "accept": [...]); check.js ignores spaces (and a leading "="
for spreadsheet formulas, and ' vs " for R) but nothing else, so $ and brackets and R's capital letters still matter.
"""
import hashlib
import html
import random
import statistics as st
from decimal import ROUND_HALF_UP, Decimal

PER_LEVEL = 14
TRIES = 80


def esc(s):
    return html.escape(str(s), quote=False)


def r2(x, places=2):
    """Round half up, the way a spreadsheet's ROUND does."""
    q = Decimal(1).scaleb(-places)
    return float(Decimal(repr(round(x, 10))).quantize(q, rounding=ROUND_HALF_UP))


def num(x):
    return int(x) if float(x).is_integer() else x


def p(text):
    return f"<p>{text}</p>"


def code(text):
    return f"<pre>{esc(text)}</pre>"


def grid(rows, first_col="A", top_row=1):
    """A spreadsheet picture: column letters across, row numbers down."""
    cols = len(rows[0])
    head = "<th></th>" + "".join(f"<th>{chr(ord(first_col) + i)}</th>" for i in range(cols))
    body = "".join(f"<tr><th>{top_row + i}</th>" + "".join(f"<td>{esc(c)}</td>" for c in r) + "</tr>" for i, r in enumerate(rows))
    return f'<div class="scroll"><table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>'


def fmt(x):
    return f"{x:,.2f}".rstrip("0").rstrip(".") if isinstance(x, float) and not float(x).is_integer() else f"{int(x):,}" if float(x).is_integer() else str(x)


def plain_num(x):
    return str(num(x))


def mc(text, right, wrong, why, rng, sol=None):
    opts = [right] + list(wrong)
    rng.shuffle(opts)
    return {"text": text, "a": right, "opts": opts, "sol": sol or [p(why)]}


# ------------------------------------------------------------------ spreadsheet

CONTEXTS = [("Sales (£)", "A shop's daily takings"), ("Score", "Test scores for a class"), ("Time (s)", "Race times"),
            ("Cost (£)", "Costs of a school trip"), ("Temp (°C)", "Daily temperatures"), ("Rainfall (mm)", "Daily rainfall"),
            ("Sold", "Items sold each week"), ("Points", "Points scored in each game")]


def column_data(rng, n=None, lo=10, hi=95):
    n = n or rng.randint(6, 9)
    head, ctx = rng.choice(CONTEXTS)
    vals = [rng.randint(lo, hi) for _ in range(n)]
    return head, ctx, vals


def sheet_one_column(head, vals):
    return grid([["Entry", head]] + [[f"Entry {i + 1}", v] for i, v in enumerate(vals)])


def xl_function_write(rng):
    head, ctx, vals = column_data(rng)
    last = len(vals) + 1
    rng_ref = f"B2:B{last}"
    kind = rng.choice([("total", "SUM", "the total"), ("mean", "AVERAGE", "the mean"), ("smallest", "MIN", "the smallest value"),
                       ("largest", "MAX", "the largest value"), ("median", "MEDIAN", "the median"),
                       ("sd", "STDEV", "the standard deviation of the sample")])
    fn = kind[1]
    return {"text": p(f"{esc(ctx)} are in cells B2 to B{last}.") + sheet_one_column(head, vals) +
            p(f"Write a formula for <strong>{kind[2]}</strong> of the values in column B."),
            "a": f"={fn}({rng_ref})", "code": "xl",
            "sol": [p(f"Use the function <strong>{fn}</strong> on the whole range: <code>={fn}({rng_ref})</code>."),
                    p("A range goes from the first cell to the last cell with a colon between them.")]}


def xl_function_count(rng):
    head, ctx, vals = column_data(rng, lo=20, hi=90)
    last = len(vals) + 1
    cut = rng.choice([40, 50, 60, 70])
    kind = rng.choice(["COUNTIF", "COUNTIF", "PRODUCT_RANGE"])
    if kind == "COUNTIF":
        op = rng.choice([">", "<", ">=", "<="])
        word = {">": "greater than", "<": "less than", ">=": "at least", "<=": "at most"}[op]
        return {"text": p(f"The scores of a class are in B2 to B{last}.") + sheet_one_column("Score", vals) +
                p(f"Write a formula to count how many scores are <strong>{word} {cut}</strong>."),
                "a": f'=COUNTIF(B2:B{last},"{op}{cut}")', "code": "xl",
                "sol": [p(f'COUNTIF counts the cells that meet a test. The test goes in quotes: <code>=COUNTIF(B2:B{last},"{op}{cut}")</code>.')]}
    a, b, c = rng.sample(range(2, 9), 3)
    return {"text": p("Cells B1, B2 and B3 hold the numbers " + f"{a}, {b} and {c}.") +
            p("Write a formula that multiplies the three numbers together using a function."),
            "a": "=PRODUCT(B1:B3)", "code": "xl", "accept": ["=PRODUCT(B1,B2,B3)"],
            "sol": [p(f"<code>=PRODUCT(B1:B3)</code> gives {a * b * c}.")]}


def xl_round_write(rng):
    kind = rng.choice(["round", "int", "abs", "round0"])
    price, qty = rng.choice([2.35, 4.99, 1.2, 7.45, 3.15]), rng.randint(3, 40)
    hours, rate = rng.randint(3, 40), rng.choice([9.5, 11.25, 12.4, 14.6])
    if kind == "round":
        return {"text": p(f"Cell B2 holds a price and C2 holds a quantity. The total cost goes in D2.") +
                grid([["Item", "Price (£)", "Quantity", "Total (£)"], ["Pens", price, qty, ""]]) +
                p("Write the formula for D2 so that the total is <strong>rounded to 2 decimal places</strong>."),
                "a": "=ROUND(B2*C2,2)", "code": "xl", "accept": ["=ROUND(C2*B2,2)"],
                "sol": [p("Put the calculation inside ROUND, then a comma, then the number of decimal places: <code>=ROUND(B2*C2,2)</code>.")]}
    if kind == "int":
        return {"text": p("Cell B2 holds a number of pupils and C2 holds how many fit in one minibus.") +
                grid([["Pupils", "Seats"], [rng.randint(40, 200), rng.choice([12, 16, 24])]]) +
                p("Write a formula for the number of <strong>whole</strong> minibuses that can be filled (ignore any left over)."),
                "a": "=INT(A2/B2)", "code": "xl",
                "sol": [p("INT cuts off the part after the decimal point: <code>=INT(A2/B2)</code>. The pupils are in column A and the seats in column B.")]}
    if kind == "abs":
        return {"text": p("Cells A2 and B2 hold a target and an actual value. Row 2 is shown.") +
                grid([["Target", "Actual"], [rng.randint(50, 90), rng.randint(50, 90)]]) +
                p("Write a formula for the size of the difference between them, so the answer is never negative."),
                "a": "=ABS(A2-B2)", "code": "xl", "accept": ["=ABS(B2-A2)"],
                "sol": [p("ABS removes a minus sign: <code>=ABS(A2-B2)</code>.")]}
    return {"text": p("Cell A2 holds a measurement.") + grid([["Measurement"], [round(rng.uniform(10, 99), 3)]]) +
            p("Write a formula that rounds the number in A2 to the <strong>nearest whole number</strong>."),
            "a": "=ROUND(A2,0)", "code": "xl",
            "sol": [p("<code>=ROUND(A2,0)</code>: 0 decimal places means a whole number.")]}


def xl_evaluate(rng):
    kind = rng.choice(["sum", "avg", "countif", "max", "stdev", "round", "median", "int"])
    head, ctx, vals = column_data(rng, lo=12, hi=88)
    last = len(vals) + 1
    sheet = p("The values are in B2 to " + f"B{last}.") + sheet_one_column(head, vals)
    if kind == "sum":
        return {"text": sheet + p(f"What value does <code>=SUM(B2:B{last})</code> give?"), "a": num(sum(vals)),
                "sol": [p(f"Add them all: {' + '.join(map(str, vals))} = {sum(vals)}.")]}
    if kind == "avg":
        m = sum(vals) / len(vals)
        if abs(m * 10 - round(m * 10)) > 1e-9:
            return None
        return {"text": sheet + p(f"What value does <code>=AVERAGE(B2:B{last})</code> give?"), "a": num(m),
                "sol": [p(f"Add them: {sum(vals)}. Divide by {len(vals)}: {num(m)}.")]}
    if kind == "countif":
        cut = rng.choice([30, 40, 50, 60])
        n = sum(v > cut for v in vals)
        return {"text": sheet + p(f'What value does <code>=COUNTIF(B2:B{last},"&gt;{cut}")</code> give?'), "a": n,
                "sol": [p(f"Count the values greater than {cut}: {n}.")]}
    if kind == "max":
        return {"text": sheet + p(f"What value does <code>=MAX(B2:B{last})-MIN(B2:B{last})</code> give?"), "a": max(vals) - min(vals),
                "sol": [p(f"MAX is {max(vals)} and MIN is {min(vals)}. {max(vals)} − {min(vals)} = {max(vals) - min(vals)}.")]}
    if kind == "median":
        return {"text": sheet + p(f"What value does <code>=MEDIAN(B2:B{last})</code> give?"), "a": num(st.median(vals)),
                "sol": [p("Put them in order: " + ", ".join(map(str, sorted(vals))) + f". The middle value is {num(st.median(vals))}.")]}
    if kind == "stdev":
        s = st.stdev(vals)
        if abs((s * 100) % 1 - 0.5) < 0.02:
            return None
        a = r2(s)
        return {"text": sheet + p(f"What value does <code>=ROUND(STDEV(B2:B{last}),2)</code> give?"), "a": num(a),
                "sol": [p(f"STDEV is the sample standard deviation: {s:.4f}…. Rounded to 2 decimal places: {a}.")]}
    if kind == "round":
        total = sum(vals)
        d = rng.choice([7, 8, 9, 11, 12])
        v = total / d
        if abs((v * 10) % 1 - 0.5) < 0.02:
            return None
        return {"text": sheet + p(f"What value does <code>=ROUND(SUM(B2:B{last})/{d},1)</code> give?"), "a": num(r2(v, 1)),
                "sol": [p(f"SUM is {total}. {total} ÷ {d} = {v:.4f}…. Rounded to 1 decimal place: {num(r2(v, 1))}.")]}
    total = sum(vals)
    d = rng.choice([4, 6, 7, 9])
    return {"text": sheet + p(f"What value does <code>=INT(SUM(B2:B{last})/{d})</code> give?"), "a": total // d,
            "sol": [p(f"SUM is {total}. {total} ÷ {d} = {total / d:.3f}…. INT cuts off the decimal part: {total // d}.")]}


def xl_logic(rng):
    kind = rng.choice(["if", "if", "and", "or", "ifnum"])
    score = rng.randint(20, 95)
    if kind == "if":
        cut = rng.choice([40, 50, 60])
        out = "Pass" if score >= cut else "Fail"
        return mc(p("Cell B2 holds " + f"{score}.") + p(f'What does <code>=IF(B2&gt;={cut},"Pass","Fail")</code> show?'),
                  out, ["Fail" if out == "Pass" else "Pass", "TRUE", "FALSE"],
                  f'{score} is {"at least" if out == "Pass" else "less than"} {cut}, so IF shows {out}.', rng)
    s2 = rng.randint(20, 95)
    if kind == "and":
        out = "Yes" if score >= 50 and s2 >= 50 else "No"
        return mc(p(f"B2 holds {score} and C2 holds {s2}.") + p('What does <code>=IF(AND(B2&gt;=50,C2&gt;=50),"Yes","No")</code> show?'),
                  out, ["No" if out == "Yes" else "Yes", "TRUE", "FALSE"],
                  "AND needs BOTH tests to be true: " + f"{score} ≥ 50 is {score >= 50}, {s2} ≥ 50 is {s2 >= 50}. So the answer is {out}.", rng)
    if kind == "or":
        out = "Yes" if score >= 50 or s2 >= 50 else "No"
        return mc(p(f"B2 holds {score} and C2 holds {s2}.") + p('What does <code>=IF(OR(B2&gt;=50,C2&gt;=50),"Yes","No")</code> show?'),
                  out, ["No" if out == "Yes" else "Yes", "TRUE", "FALSE"],
                  "OR needs AT LEAST ONE test to be true: " + f"{score} ≥ 50 is {score >= 50}, {s2} ≥ 50 is {s2 >= 50}. So the answer is {out}.", rng)
    hours = rng.randint(20, 50)
    rate = rng.choice([10, 12, 15])
    pay = hours * rate if hours <= 35 else 35 * rate + (hours - 35) * rate * 1.5
    return {"text": p(f"B2 holds the hours worked ({hours}) and B3 holds the hourly rate (£{rate}).") +
            p("What value does <code>=IF(B2&lt;=35,B2*B3,35*B3+(B2-35)*B3*1.5)</code> give? (Overtime after 35 hours is paid at time and a half.)"),
            "a": num(pay), "sol": [p(f"{hours} is {'not ' if hours <= 35 else ''}more than 35, so use the {'first' if hours <= 35 else 'second'} formula. Pay = £{num(pay)}.")]}


def xl_fill(rng):
    kind = rng.choice(["down", "down", "right", "abs"])
    rate_cell = rng.choice(["$F$1", "$E$1", "$G$2"])
    r0 = 2
    n = rng.randint(3, 6)
    target_row = r0 + n
    if kind == "down":
        f0, f1 = f"=B{r0}*{rate_cell}", f"=B{target_row}*{rate_cell}"
        txt = f"Cell C{r0} holds <code>{esc(f0)}</code>. It is filled down to C{target_row}."
        return {"text": p(txt) + p(f"What is the formula in C{target_row}?"), "a": f1, "code": "xl",
                "sol": [p(f"The row number changes as you fill down, but a cell with $ on both parts stays fixed. So C{target_row} holds <code>{esc(f1)}</code>.")]}
    if kind == "right":
        f0 = f"=B{r0}*{rate_cell}"
        return {"text": p(f"Cell C{r0} holds <code>{esc(f0)}</code>. It is copied one column to the right into D{r0}.") + p(f"What is the formula in D{r0}?"),
                "a": f"=C{r0}*{rate_cell}", "code": "xl",
                "sol": [p(f"B changes to C when copied one column right. The cell with $ stays fixed: <code>=C{r0}*{rate_cell}</code>.")]}
    return mc(p("A rate is typed in cell F1. Column C will multiply each price in column B by the rate and be filled down.") +
              p("Which formula in C2 will give the correct answer in every row?"), "=B2*$F$1", ["=B2*F1", "=B2*F$2", "=B$2*$F$1"],
              "Fill down changes row numbers that have no $. B2 must change to B3, B4… but the rate in F1 must stay the same, so F1 needs $F$1.", rng)


def xl_recurrence(rng):
    start = rng.choice([1000, 2000, 5000, 800, 1500])
    rate = rng.choice([2, 3, 4, 5, 1.5, 2.5])
    dep = rng.choice([50, 100, 200])
    withdrawal = rng.random() < 0.4
    n = rng.randint(2, 4)
    bal = float(start)
    for _ in range(n):
        bal = bal * (1 + rate / 100) + (-dep if withdrawal else dep)
    ans = r2(bal)
    form = "=B2*(1+$D$2)" + ("-$D$3" if withdrawal else "+$D$3")
    rows = [["Year", "Balance (£)", "Input", "Value"], [0, start, "Rate", rate / 100],
            [1, form, "Withdrawal" if withdrawal else "Deposit", dep]]
    return {"text": p("A savings account is modelled in a spreadsheet. B3 holds the formula shown, and it is filled down.") + grid(rows) +
            p(f"What balance does the spreadsheet show in <strong>year {n}</strong> (cell B{2 + n})? Give your answer to 2 decimal places."),
            "a": num(ans),
            "sol": [p(f"Each year: new balance = last year's balance × {1 + rate / 100:g}" + (f" − {dep}" if withdrawal else f" + {dep}") + "."),
                    p(f"Year {n}: £{ans:,.2f}.")]}


PRACTICE = [
    ("Which is good spreadsheet practice?", "Type each key number (such as a rate) in its own labelled cell and refer to it in formulas",
     ["Type the rate inside every formula so you can see it", "Colour cells at random to make it look good", "Leave out headings to save space"],
     "Key variables are set up before they are used, in labelled cells, so anyone can check or change them."),
    ("A pupil adds a comment to a formula. Why?", "So the reader can understand what the formula is for",
     ["So the spreadsheet runs faster", "So the answer is rounded", "So the formula cannot be changed"],
     "Comments are for the reader. They help another user interpret and check your work."),
    ("Which column heading is best?", "Balance (£) at end of month", ["Col 2", "stuff", "B"],
     "Clear headings with units tell the reader exactly what each column shows."),
    ("The rate changes from 3% to 4%. What is the best way to update the model?", "Change the one cell that holds the rate",
     ["Retype every formula with the new rate", "Delete the sheet and start again", "Change the answers by hand"],
     "If the rate is in one labelled cell, every formula that uses it updates when you change that cell."),
    ("What should you print for a spreadsheet question in the exam?", "Both the value view and the formula view",
     ["Only the value view", "Only the formula view", "Nothing: the marker can see the file"],
     "Course reports ask for both views, printed so the marker can read the numbers and the formulas."),
    ("Why does a formula such as =B2*0.035 hide a problem?", "Nobody can see what 0.035 is or change it easily",
     ["Spreadsheets cannot multiply by decimals", "It always gives the wrong answer", "It cannot be filled down"],
     "A number typed inside a formula is hidden. Put it in a labelled cell instead."),
    ("A spreadsheet needs a whole number of buses. Which function should you use?", "INT or ROUNDUP, depending on whether you round down or up",
     ["SUM", "ABS", "COUNTIF"],
     "INT cuts off the decimal part. Check whether the question wants you to round up or down."),
    ("Goal Seek is used to…", "Find the input value that makes a formula give a target answer",
     ["Sort the data in order", "Draw a chart", "Count cells that meet a test"],
     "For example: which interest rate makes the balance reach £2,100? Goal Seek changes one cell until the formula gives the target."),
]


def xl_practice(rng):
    q, right, wrong, why = rng.choice(PRACTICE)
    return mc(p(q), right, wrong, why, rng)


# ------------------------------------------------------------------ R coding

NAMES = ["x", "scores", "heights", "sales", "times", "temps", "marks"]


def vec(rng, n=None, lo=2, hi=40):
    n = n or rng.randint(5, 8)
    return [rng.randint(lo, hi) for _ in range(n)]


def rvec(v):
    return "c(" + ", ".join(map(str, v)) + ")"


R_FUNCS = [("the mean", "mean"), ("the median", "median"), ("the standard deviation", "sd"), ("the total", "sum"),
           ("the number of values", "length"), ("the largest value", "max"), ("the smallest value", "min"),
           ("the variance", "var")]


def r_write(rng):
    kind = rng.choice(["func", "func", "func", "vector", "assign"])
    name = rng.choice(NAMES)
    if kind == "func":
        task, fn = rng.choice(R_FUNCS)
        v = vec(rng)
        return {"text": p(f"The vector <code>{name}</code> has been created:") + code(f"{name} <- {rvec(v)}") +
                p(f"Write the R command that gives <strong>{task}</strong> of <code>{name}</code>."),
                "a": f"{fn}({name})", "code": "r",
                "sol": [p(f"<code>{fn}({name})</code>. R function names are lower case, and the vector goes inside the brackets.")]}
    if kind == "vector":
        v = vec(rng, rng.randint(4, 6))
        return {"text": p(f"Write the R command that stores the numbers {', '.join(map(str, v))} in a vector called <code>{name}</code>."),
                "a": f"{name} <- {rvec(v)}", "code": "r", "accept": [f"{name}={rvec(v)}", f"{name} = {rvec(v)}"],
                "sol": [p(f"Use <code>c()</code> to combine the numbers, with commas between them, and <code>&lt;-</code> to store them: <code>{name} &lt;- {esc(rvec(v))}</code>.")]}
    v = vec(rng, rng.randint(5, 7))
    d = rng.choice([1, 2])
    return {"text": p(f"<code>{name}</code> is a vector of numbers. Write the R command that gives the mean of <code>{name}</code>, rounded to {d} decimal place{'s' if d > 1 else ''}."),
            "a": f"round(mean({name}),{d})", "code": "r",
            "sol": [p(f"Put one function inside another: <code>round(mean({name}), {d})</code>.")]}


def r_output(rng):
    kind = rng.choice(["mean", "median", "sum", "length", "max", "index", "round_sd", "calc"])
    name = rng.choice(NAMES)
    v = vec(rng, rng.randint(5, 7), 3, 30)
    setup = code(f"{name} <- {rvec(v)}")
    if kind == "mean":
        m = sum(v) / len(v)
        if abs(m * 10 - round(m * 10)) > 1e-9:
            return None
        return {"text": setup + p(f"What does <code>mean({name})</code> print?"), "a": num(m),
                "sol": [p(f"Total {sum(v)} ÷ {len(v)} values = {num(m)}.")]}
    if kind == "median":
        return {"text": setup + p(f"What does <code>median({name})</code> print?"), "a": num(st.median(v)),
                "sol": [p("Put them in order: " + ", ".join(map(str, sorted(v))) + f". The middle is {num(st.median(v))}.")]}
    if kind == "sum":
        return {"text": setup + p(f"What does <code>sum({name})</code> print?"), "a": sum(v), "sol": [p(f"{' + '.join(map(str, v))} = {sum(v)}.")]}
    if kind == "length":
        return {"text": setup + p(f"What does <code>length({name})</code> print?"), "a": len(v), "sol": [p(f"There are {len(v)} values, so length is {len(v)}.")]}
    if kind == "max":
        return {"text": setup + p(f"What does <code>max({name}) - min({name})</code> print?"), "a": max(v) - min(v),
                "sol": [p(f"{max(v)} − {min(v)} = {max(v) - min(v)}.")]}
    if kind == "index":
        i = rng.randint(2, len(v))
        return {"text": setup + p(f"What does <code>{name}[{i}]</code> print? (R counts from 1.)"), "a": v[i - 1],
                "sol": [p(f"Take value number {i} from the list: {v[i - 1]}.")]}
    if kind == "calc":
        k = rng.choice([2, 3, 10])
        return {"text": setup + p(f"What does <code>sum({name} * {k})</code> print?"), "a": sum(v) * k,
                "sol": [p(f"Every value is multiplied by {k}, then added: {sum(v)} × {k} = {sum(v) * k}.")]}
    s = st.stdev(v)
    if abs((s * 100) % 1 - 0.5) < 0.02:
        return None
    return {"text": setup + p(f"What does <code>round(sd({name}), 2)</code> print?"), "a": num(r2(s)),
            "sol": [p(f"<code>sd()</code> is the sample standard deviation: {s:.4f}…. Rounded to 2 decimal places: {num(r2(s))}.")]}


R_TASKS = [
    ("Draw a boxplot of <code>x</code>.", "boxplot(x)", ["hist(x)", "box(x)", "plot(boxplot)"]),
    ("Draw a histogram of <code>x</code>.", "hist(x)", ["barplot(x)", "histogram(x)", "boxplot(x)"]),
    ("Draw a scatter plot with <code>height</code> along the bottom and <code>weight</code> up the side.", "plot(height, weight)",
     ["plot(weight, height)", "scatter(height, weight)", "hist(height, weight)"]),
    ("Find the correlation coefficient r for <code>x</code> and <code>y</code>.", "cor(x, y)", ["r(x, y)", "mean(x, y)", "correlate(x ~ y)"]),
    ("Find the line of best fit for <code>y</code> predicted from <code>x</code>.", "lm(y ~ x)", ["lm(x ~ y)", "cor(y ~ x)", "line(y, x)"]),
    ("Run a two-sample t-test comparing <code>a</code> and <code>b</code>.", "t.test(a, b)", ["test(a, b)", "t(a, b)", "ttest(a ~ b)"]),
    ("Get the minimum, quartiles, median, mean and maximum of <code>x</code>.", "summary(x)", ["describe(x)", "quartile(x)", "stats(x)"]),
    ("Predict <code>y</code> when <code>x</code> is 30, using a model called <code>fit</code>.", "predict(fit, data.frame(x = 30))",
     ["fit(30)", "predict(x = 30)", "lm(fit, 30)"]),
    ("Read a file called <code>data.csv</code> into R.", 'read.csv("data.csv")', ['load("data.csv")', "read(data.csv)", 'open.csv("data.csv")']),
]


def r_commands(rng):
    task, right, wrong = rng.choice(R_TASKS)
    return mc(p(task + " Which command?"), right, wrong,
              f"The command is <code>{esc(right)}</code>. For plot(), the first value goes along the bottom (x axis); for lm(), write the thing you predict first: y ~ x.", rng)


def lm_fit(xs, ys):
    mx, my = st.mean(xs), st.mean(ys)
    b = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs)
    return my - b * mx, b


def r_output_read(rng):
    kind = rng.choice(["slope", "intercept", "predict", "r_strength", "slope_meaning"])
    n = rng.randint(7, 10)
    ctx = rng.choice([("hours", "score", "revision hours", "test score", 1), ("temp", "sales", "temperature (°C)", "ice creams sold", 1),
                      ("age", "price", "age of a car (years)", "price (£100s)", -1)])
    xname, yname, xdesc, ydesc, sign = ctx
    slope0 = sign * rng.uniform(1.5, 6)
    base = rng.randint(20, 60)
    xs = sorted(rng.sample(range(1, 30), n))
    ys = [round(base + slope0 * x + rng.uniform(-6, 6), 1) for x in xs]
    a, b = lm_fit(xs, ys)
    r = st.correlation(xs, ys)
    A, B = round(a, 3), round(b, 3)
    out = f"Coefficients:\n(Intercept) {xname:>11}\n{A:>11} {B:>11}"
    out = f"Call:\nlm(formula = {yname} ~ {xname})\n\nCoefficients:\n(Intercept)  {xname:>10}\n{A:>11.3f}  {B:>10.3f}"
    head = p(f"R gives this output for the line of best fit of {esc(ydesc)} ({yname}) against {esc(xdesc)} ({xname}).") + code(out)
    if kind == "slope":
        return {"text": head + p(f"What is the slope of the line? Give it to 3 decimal places."), "a": num(B),
                "sol": [p(f"The slope is the number under <code>{xname}</code>: {B}.")]}
    if kind == "intercept":
        return {"text": head + p("What is the intercept? Give it to 3 decimal places."), "a": num(A),
                "sol": [p(f"The intercept is the number under <code>(Intercept)</code>: {A}.")]}
    if kind == "predict":
        x0 = rng.randint(3, 30)
        pred = r2(A + B * x0)
        if abs(((A + B * x0) * 100) % 1 - 0.5) < 0.02:
            return None
        return {"text": head + p(f"Use the values in the output to predict {esc(ydesc)} when {esc(xdesc)} is {x0}. Give your answer to 2 decimal places."),
                "a": num(pred),
                "sol": [p(f"{yname} = intercept + slope × {xname}"), p(f"= {A} + {B} × {x0} = {pred}.")]}
    if kind == "r_strength":
        rr = round(r, 2)
        if abs(rr) > 0.97 or abs(rr) < 0.1:
            return None
        sign = "positive" if rr > 0 else "negative"
        strength = "strong" if abs(rr) >= 0.7 else "moderate" if abs(rr) >= 0.4 else "weak"
        ans = f"{strength.capitalize()} {sign} linear correlation"
        opts = [f"{s.capitalize()} {g} linear correlation" for s in ("strong", "moderate", "weak") for g in ("positive", "negative")]
        opts.remove(ans)
        rng.shuffle(opts)
        return {"text": p("R gives:") + code(f"cor({xname}, {yname})\n[1] {rr}") + p("Which describes the correlation? (0.7 or more is strong, 0.4 to 0.7 is moderate, less than 0.4 is weak, ignoring the sign.)"),
                "a": ans, "opts": [ans] + opts[:3], "sol": [p(f"r = {rr}: the sign is {sign}, and {abs(rr)} is {strength}.")]}
    if kind == "slope_meaning":
        word = "increases" if B > 0 else "decreases"
        ans = f"For each extra unit of {xdesc.split(' (')[0]}, {ydesc.split(' (')[0]} {word} by about {abs(round(B, 2))}"
        wrong = [f"For each extra unit of {xdesc.split(' (')[0]}, {ydesc.split(' (')[0]} {'decreases' if B > 0 else 'increases'} by about {abs(round(B, 2))}",
                 f"When {xdesc.split(' (')[0]} is 0, {ydesc.split(' (')[0]} is about {abs(round(B, 2))}",
                 f"{ydesc.split(' (')[0].capitalize()} is always {A}"]
        o = [ans] + wrong
        rng.shuffle(o)
        return {"text": head + p("What does the slope tell you?"), "a": ans, "opts": o,
                "sol": [p(f"The slope is the change in {yname} for each 1 unit increase in {xname}: {B}.")]}
    return None


R_ERRORS = [
    (code("mean(scores"), "A closing bracket is missing", ["mean is spelled wrongly", "scores needs quotes", "Nothing is wrong"], "Every ( needs a matching )."),
    (code("Mean(scores)"), "R is case sensitive: the function is mean, not Mean", ["Brackets are not allowed", "scores must be in capitals", "Nothing is wrong"], "R function names are case sensitive."),
    (code("x <- c(4 7 9 12)"), "There are no commas between the numbers", ["c is spelled wrongly", "<- should be ==", "Nothing is wrong"], "Separate the numbers in c() with commas."),
    (code("plot(x; y)"), "A semicolon is used instead of a comma", ["plot needs a capital P", "x and y must be in quotes", "Nothing is wrong"], "Separate arguments with a comma: plot(x, y)."),
    (code("sd(x)\nround(sd(x) 2)"), "A comma is missing between sd(x) and 2", ["round needs a capital R", "2 must be in quotes", "Nothing is wrong"], "round(value, digits) needs a comma."),
    (code("lm(y ~ x"), "A closing bracket is missing", ["~ should be =", "lm needs a capital L", "Nothing is wrong"], "Close the bracket: lm(y ~ x)."),
    (code('read.csv(data.csv)'), "The file name needs to be in quotes", ["read.csv needs a capital R", "A comma is missing", "Nothing is wrong"], 'A file name is text, so it goes in quotes: read.csv("data.csv").'),
    (code("x <- c(3, 5, 8)\nmean(X)"), "x and X are different names in R", ["mean cannot be used on a vector", "The vector needs quotes", "Nothing is wrong"], "R is case sensitive, so X is not the vector x."),
]


def r_errors(rng):
    snippet, right, wrong, why = rng.choice(R_ERRORS)
    return mc(p("This R code gives an error.") + snippet + p("What is wrong?"), right, wrong, why, rng)


# ------------------------------------------------------------------ numeracy: percentage multipliers

def pct(x):
    return f"{x:g}%"


def mult_increase(rng):
    pc = rng.choice([2, 3, 4, 5, 6, 7, 8, 9, 12, 15, 20, 25, 30, 1.5, 2.5, 3.5, 4.5, 0.5, 120, 150])
    a = num(round(1 + pc / 100, 4))
    return {"text": p(f"Prices go up by <strong>{pct(pc)}</strong>. What is the multiplier?"), "a": a,
            "wrong": [{"v": num(round(pc / 100, 4)), "m": "That is only the rise, written as a decimal. Add 1 for the original amount (100%)."},
                      {"v": num(round(1 - pc / 100, 4)), "m": "You took the percentage away. For an increase, add."}],
            "sol": [p(f"100% + {pct(pc)} = {pct(100 + pc)}."), p(f"{pct(100 + pc)} ÷ 100 = {a}.")]}


def mult_decrease(rng):
    pc = rng.choice([2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 20, 25, 35, 40, 7.5, 2.5, 4.5, 0.5, 60])
    a = num(round(1 - pc / 100, 4))
    return {"text": p(f"A value goes down by <strong>{pct(pc)}</strong>. What is the multiplier?"), "a": a,
            "wrong": [{"v": num(round(pc / 100, 4)), "m": "That is only the fall, written as a decimal. Take it away from 1."},
                      {"v": num(round(1 + pc / 100, 4)), "m": "You added the percentage. For a decrease, take it away."}],
            "sol": [p(f"100% − {pct(pc)} = {pct(100 - pc)}."), p(f"{pct(100 - pc)} ÷ 100 = {a}.")]}


def mult_to_percent(rng):
    pc = rng.choice([2, 3, 4, 5, 6, 8, 12, 15, 18, 25, 35, 2.5, 3.5, 6.5, 0.5])
    up = rng.random() < 0.5
    m = num(round(1 + pc / 100, 4)) if up else num(round(1 - pc / 100, 4))
    return {"text": p(f"A multiplier is <strong>{m}</strong>. By what percentage does the amount {'increase' if up else 'decrease'}?"),
            "a": num(pc), "wrong": [{"v": num(round(m * 100, 4)), "m": "That is the whole percentage of the original. Take off 100%."}],
            "sol": [p(f"{m} × 100 = {num(round(m * 100, 4))}%."),
                    p(f"{num(round(m * 100, 4))}% − 100% = {num(round(m * 100 - 100, 4))}%: " + ("an increase of " if up else "a decrease of ") + f"{pct(pc)}.")]}


def mult_years(rng):
    pc = rng.choice([2, 3, 4, 5, 6, 8, 10, 1.5, 2.5])
    yrs = rng.randint(2, 5)
    up = rng.random() < 0.65
    base = 1 + pc / 100 if up else 1 - pc / 100
    v = base ** yrs
    if abs((v * 10000) % 1 - 0.5) < 0.03:
        return None
    a = num(r2(v, 4))
    return {"text": p(f"A value {'rises' if up else 'falls'} by <strong>{pct(pc)}</strong> each year for <strong>{yrs} years</strong>. What is the overall multiplier? Give your answer to 4 decimal places."),
            "a": a, "wrong": [{"v": num(round(base * yrs, 4)), "m": "Multiply the yearly multiplier by itself, once for each year (use a power). Do not multiply by the number of years."},
                              {"v": num(r2(1 + (pc * yrs) / 100 if up else 1 - (pc * yrs) / 100, 4)), "m": "You added the percentages. Use the multiplier raised to a power."}],
            "sol": [p(f"One year: {num(round(base, 4))}."), p(f"{yrs} years: {num(round(base, 4))}<sup>{yrs}</sup> = {v:.6f}…"), p(f"To 4 decimal places: {a}.")]}


def mult_combine(rng):
    a_pc, b_pc = rng.choice([2, 3, 5, 10, 15, 20, 2.5, 4.5]), rng.choice([2, 4, 5, 8, 10, 12, 25, 7.5])
    up_first = rng.random() < 0.5
    m1 = 1 + a_pc / 100 if up_first else 1 - a_pc / 100
    m2 = 1 - b_pc / 100 if up_first else 1 + b_pc / 100
    first = f"{'an increase' if up_first else 'a decrease'} of {pct(a_pc)}"
    second = f"{'a decrease' if up_first else 'an increase'} of {pct(b_pc)}"
    ans = num(r2(m1 * m2, 4))
    return {"text": p(f"A price has {first}, then {second}. What is the overall multiplier?"), "a": ans,
            "wrong": [{"v": num(r2(1 + (a_pc - b_pc) / 100 if up_first else 1 + (b_pc - a_pc) / 100, 4)), "m": "You added and took away the percentages. Multiply the two multipliers instead."}],
            "sol": [p(f"First: {num(round(m1, 4))}. Second: {num(round(m2, 4))}."), p(f"{num(round(m1, 4))} × {num(round(m2, 4))} = {ans}.")]}


def mult_apply(rng):
    start = rng.choice([40, 80, 120, 200, 250, 500, 800, 1200, 2000])
    pc = rng.choice([5, 10, 15, 20, 25, 30, 12, 8])
    up = rng.random() < 0.5
    m = num(round(1 + pc / 100 if up else 1 - pc / 100, 4))
    ans = num(round(start * m, 2))
    return {"text": p(f"£{start:,} {'increases' if up else 'decreases'} by {pct(pc)}. Write the multiplier, then find the new amount in pounds."), "a": ans,
            "wrong": [{"v": num(round(start * (pc / 100), 2)), "m": "That is only the change. Add it to (or take it from) the original."}],
            "sol": [p(f"Multiplier = {m}."), p(f"£{start:,} × {m} = £{ans:,.2f}".replace(",00", ""))]}


# ------------------------------------------------------------------ the project quiz

PROJECT_Q = {
    "Research Questions": [
        ("Which is a good research question for the project?", "Do boys have a higher mean reaction time than girls?",
         ["What is the best sport?", "Is football fun?", "How do I make a graph in R?"],
         "A good question compares means, looks for a relationship, or compares two proportions. It can be answered with data."),
        ("The three forms of research question are:", "Difference in means, relationship between two variables, difference between two proportions",
         ["Mean, median and mode", "Bar chart, pie chart and histogram", "Finance, planning and modelling"],
         "The form of the question decides which statistics and test you use."),
        ("Which research question is about a relationship between two variables?", "Is there a link between hours of sleep and test score?",
         ["Do S5 pupils score higher on average than S4 pupils?", "Is the proportion of girls who walk to school different from boys?", "What was the mean score?"],
         "'A link between' two numbers is a relationship, shown on a scatter graph."),
        ("Which research question is about a difference between two proportions?", "Is the proportion of S6 pupils with a part-time job different from S4?",
         ["Do S6 pupils work more hours on average than S4?", "Is there a link between age and hours worked?", "What is the mean number of hours?"],
         "A proportion is a share, such as 40% of a group. Two proportions are compared."),
        ("Why does the research question matter so much?", "A poor question leads to the wrong graphs and the wrong test",
         ["It decides the colour of your graphs", "It is the only part that is marked", "It must be at least 100 words long"],
         "Everything in the project follows from the question."),
    ],
    "Data and Evidence": [
        ("How long should the project take?", "About 8 hours", ["About 8 minutes", "About 8 weeks", "As long as you like"],
         "The course specification says approximately 8 hours."),
        ("How many words can the report have?", "No more than 2000, not counting tables, graphs, references and appendices",
         ["At least 5000", "Exactly 500", "No limit"], "Go more than 10% over and a penalty is applied. Write your word count on the flyleaf."),
        ("A pupil writes 'My data is valid because it is from a government website.' Is that enough?", "No. Say who collected it, how, how many, and why it is fair",
         ["Yes, government data is always valid", "Yes, if it has a lot of numbers", "No, because only data you collect yourself is allowed"],
         "Examiners want you to explain why the data is valid and unbiased, not just where it came from."),
        ("What must your report include from the software?", "Output such as tables of descriptive statistics and graphs",
         ["Nothing. Calculate by hand", "Only a photo of your screen with no comment", "The software's licence number"],
         "The evidence is a report with output from statistical software and your analysis."),
        ("Which software could you use for the project?", "RStudio or Minitab", ["Only a calculator", "Only a pencil", "A games console"],
         "The specification says the project requires statistical software, for example RStudio and Minitab."),
    ],
    "Graphs and Conclusions": [
        ("You include a boxplot. What should you write about it?", "How it helps, for example 'The boxplot allows me to compare the medians'",
         ["Nothing. The graph speaks for itself", "That it looks nice", "The name of the colour"],
         "Say how each graph helps answer your research question."),
        ("Where does the conclusion go?", "After all of the analysis", ["At the very start", "In the middle of the graphs", "Nowhere. A conclusion is not needed"],
         "All analysis comes first. The conclusion pulls it together."),
        ("A conclusion should connect…", "The graphs, the descriptive statistics and the additional statistics",
         ["Only the graphs", "Only the data table", "Only your opinion"], "Use all of your evidence to answer the research question."),
        ("A test does not show a significant difference. What do you say about the null hypothesis?", "We fail to reject it",
         ["We accept it", "We prove it", "We delete it"], "Use 'fail to reject' (not 'accept') the null hypothesis."),
        ("When you compare two groups, what should you name?", "The statistic, such as the mean or the median",
         ["Just say one is 'more varied'", "Only say which group is bigger", "Say nothing about the groups"],
         "Course reports: 'more varied' or 'further' with no statistic named loses marks."),
    ],
}


# ------------------------------------------------------------------ lessons

def ex(intro, *lines):
    return {"intro": p(intro), "lines": [p(x) for x in lines]}


def section(title, teach, examples=(), warnings=(), refs=()):
    return {"title": title, "teach": teach, "examples": list(examples), "warnings": [p(w) for w in warnings], "refs": [list(r) for r in refs]}


def ol(*items):
    return "<ol>" + "".join(f"<li>{x}</li>" for x in items) + "</ol>"


def ul(*items):
    return "<ul>" + "".join(f"<li>{x}</li>" for x in items) + "</ul>"


def slug(*bits):
    import re
    return re.sub(r"[^a-z0-9]+", "-", " ".join(bits).lower()).strip("-")


GYM_TOPICS = [
    ("Percentage Multipliers", [
        ("Increase: Find the Multiplier", mult_increase), ("Decrease: Find the Multiplier", mult_decrease),
        ("Multiplier to Percentage", mult_to_percent), ("Using a Multiplier", mult_apply),
        ("Several Years", mult_years), ("Combining Changes", mult_combine)]),
    ("Spreadsheet Formulas", [
        ("Write a Function", xl_function_write), ("Counting and Products", xl_function_count), ("ROUND, INT and ABS", xl_round_write),
        ("What Does It Return?", xl_evaluate), ("IF, AND and OR", xl_logic), ("Fill Down and Dollar Signs", xl_fill),
        ("Recurrence Model Spreadsheets", xl_recurrence), ("Good Spreadsheet Practice", xl_practice)]),
    ("R Coding", [
        ("Write the R Command", r_write), ("What Does R Print?", r_output), ("Choose the Command", r_commands),
        ("Reading lm and cor Output", r_output_read), ("Spot the R Error", r_errors)]),
]


def lessons_gym(topic_by_name):
    xl, r, pm = "Spreadsheet Formulas", "R Coding", "Percentage Multipliers"
    PM = topic_by_name[pm]["id"]
    XL = topic_by_name[xl]["id"]
    R = topic_by_name[r]["id"]
    pm_lesson = {
        "id": slug("gym", pm), "title": pm, "unit": "Skills Gym", "worksheet": False, "sections": [
            section("Percentage to multiplier", p("A multiplier is what you multiply by to get the new amount. Start from 100%.") +
                    ul("Increase: <strong>add</strong> the percentage to 100%, then divide by 100", "Decrease: <strong>take</strong> the percentage from 100%, then divide by 100") +
                    p("A 7% increase is 107% = <strong>1.07</strong>. A 12% decrease is 88% = <strong>0.88</strong>."),
                    [ex("Prices go up by 3.5%. What is the multiplier?", "100% + 3.5% = 103.5%", "103.5 ÷ 100 = 1.035")],
                    ["The multiplier for an increase is more than 1. For a decrease it is less than 1."], [(PM, "Increase: Find the Multiplier"), (PM, "Decrease: Find the Multiplier")]),
            section("Multiplier to percentage", p("Go the other way. Multiply by 100 to get a percentage of the original, then take away 100%.") +
                    ul("1.065 × 100 = 106.5%, so a 6.5% increase", "0.82 × 100 = 82%, so an 18% decrease"),
                    [ex("A multiplier is 0.93. What is the percentage change?", "0.93 × 100 = 93%", "100% − 93% = 7%: a decrease of 7%.")],
                    ["Say whether it is an increase or a decrease."], [(PM, "Multiplier to Percentage"), (PM, "Using a Multiplier")]),
            section("Several years and combined changes", p("Repeated change: raise the multiplier to a <strong>power</strong>. Different changes in a row: <strong>multiply</strong> their multipliers.") +
                    ul("4% a year for 3 years: 1.04<sup>3</sup> = 1.1249 (4 decimal places)", "5% up then 10% down: 1.05 × 0.9 = 0.945"),
                    [ex("A price rises by 5% then falls by 10%. What is the overall multiplier?", "First 1.05. Second 0.9.", "1.05 × 0.9 = 0.945")],
                    ["Do not add percentages. 5% up then 10% down is not 5% down."], [(PM, "Several Years"), (PM, "Combining Changes")]),
        ]}
    sheet_lesson = {
        "id": slug("gym", xl), "title": xl, "unit": "Skills Gym", "worksheet": False, "sections": [
            section("Functions and ranges", p("A spreadsheet formula starts with <strong>=</strong>. A function does a job on a range of cells.") +
                    ul("<code>SUM</code> adds, <code>AVERAGE</code> is the mean, <code>MIN</code> and <code>MAX</code> are the smallest and largest",
                       "<code>MEDIAN</code> is the middle value and <code>STDEV</code> is the sample standard deviation",
                       "<code>COUNTIF(range,\"&gt;50\")</code> counts the cells that pass a test, with the test in quotes",
                       "<code>PRODUCT</code> multiplies") + p("A range is the first cell, a colon, then the last cell, like <code>B2:B9</code>."),
                    [ex("Scores are in B2 to B9. Write a formula for the mean.", "Use AVERAGE on the range.", "<code>=AVERAGE(B2:B9)</code>")],
                    ["Check that the range covers all of the data and none of the heading."], [(XL, "Write a Function"), (XL, "Counting and Products"), (XL, "What Does It Return?")]),
            section("ROUND, INT and ABS", p("<code>ROUND(number, decimal places)</code> rounds. <code>INT</code> cuts off the decimal part. <code>ABS</code> removes a minus sign.") +
                    p("Put the whole calculation inside ROUND so the rounding happens at the end."),
                    [ex("B2 is a price and C2 is a quantity. Write the total cost to the nearest penny.", "Multiply, then round to 2 decimal places.", "<code>=ROUND(B2*C2,2)</code>")],
                    ["INT cuts off. It does not round. INT(7.9) is 7."], [(XL, "ROUND, INT and ABS")]),
            section("IF, AND and OR", p("<code>IF(test, if true, if false)</code> shows one answer or the other. Text goes in quotes.") +
                    ul("<code>AND(test1,test2)</code> is true only if BOTH tests are true", "<code>OR(test1,test2)</code> is true if AT LEAST ONE test is true"),
                    [ex('B2 is 45. What does <code>=IF(B2&gt;=50,"Pass","Fail")</code> show?', "45 is not at least 50.", "It shows Fail.")],
                    ["Work out each test on its own first."], [(XL, "IF, AND and OR")]),
            section("Fill down and dollar signs", p("When a formula is filled down, cell references move down with it. A <strong>$</strong> keeps the part after it fixed.") +
                    ul("<code>B2</code> becomes B3, B4, B5…", "<code>$F$1</code> stays $F$1 in every row"),
                    [ex("C2 is <code>=B2*$F$1</code>. What is C5 after filling down?", "B2 moves down 3 rows to B5. $F$1 stays.", "<code>=B5*$F$1</code>")],
                    ["Put the rate in its own cell and use $. Do not type it inside every formula."], [(XL, "Fill Down and Dollar Signs")]),
            section("Recurrence models and good practice", p("A recurrence model uses last year's answer to find this year's: new balance = old balance × (1 + rate) + deposit.") +
                    p("Good practice: put the inputs (rate, deposit) in labelled cells at the top, use clear headings with units, and add a comment where a formula needs explaining. Print the value view and the formula view."),
                    [ex("A balance of £1000 earns 3% and £100 is added each year. What is the balance after year 1?", "£1000 × 1.03 + £100 = £1130.", "The formula is <code>=B2*(1+$D$2)+$D$3</code>.")],
                    ["If a rate changes, change the one cell that holds it."], [(XL, "Recurrence Model Spreadsheets"), (XL, "Good Spreadsheet Practice")]),
        ]}
    r_lesson = {
        "id": slug("gym", r), "title": r, "unit": "Skills Gym", "worksheet": False, "sections": [
            section("Vectors and summaries", p("A vector is a list of numbers. <code>c()</code> makes one, and <code>&lt;-</code> stores it with a name.") +
                    code("scores <- c(12, 15, 9, 20)\nmean(scores)    # the mean\nmedian(scores)  # the middle value\nsd(scores)      # the sample standard deviation\nsum(scores)\nlength(scores)") +
                    p("R is case sensitive: <code>mean</code> works, <code>Mean</code> does not."),
                    [ex("Store 4, 7, 9 in a vector called x, then find the mean.", "<code>x &lt;- c(4, 7, 9)</code>", "<code>mean(x)</code> prints 6.67 (to 2 decimal places).")],
                    ["Put commas between the numbers inside c()."], [(R, "Write the R Command"), (R, "What Does R Print?")]),
            section("Plots, correlation and tests", p("Commands you need to know:") +
                    ul("<code>plot(x, y)</code>: scatter plot, x along the bottom", "<code>boxplot(x)</code> and <code>hist(x)</code>",
                       "<code>cor(x, y)</code>: the correlation coefficient r", "<code>lm(y ~ x)</code>: the line of best fit, predicting y from x",
                       "<code>t.test(a, b)</code>: compares two means", "<code>summary(x)</code>: minimum, quartiles, median, mean, maximum",
                       '<code>read.csv("file.csv")</code>: reads a file, with the name in quotes'),
                    [ex("Find the line of best fit for weight predicted from height.", "The thing you predict goes first, then ~, then the thing you use.", "<code>lm(weight ~ height)</code>")],
                    ["In lm(), y ~ x. Swapping them predicts the wrong way round."], [(R, "Choose the Command")]),
            section("Reading R output", p("R prints the answer for you to read.") +
                    code("Coefficients:\n(Intercept)           x\n     12.500       2.400") +
                    p("The number under <code>(Intercept)</code> is where the line crosses the y axis. The number under <code>x</code> is the slope: the change in y for each 1 unit in x.") +
                    p("So the line is y = 12.5 + 2.4x. To predict, put your x value in."),
                    [ex("Use the output above to predict y when x is 10.", "y = 12.5 + 2.4 × 10", "y = 36.5")],
                    ["For r, look at the sign (positive or negative) and the size (close to 1 is strong). Write it in context."], [(R, "Reading lm and cor Output")]),
            section("Spotting errors", p("Most R errors are small: a missing bracket or comma, the wrong case, or a file name with no quotes. Check each of these first."),
                    [ex("<code>mean(x</code> gives an error. What is wrong?", "Count the brackets: one ( and no ).", "Add the closing bracket: <code>mean(x)</code>.")],
                    ["Read the code one piece at a time."], [(R, "Spot the R Error")]),
        ]}
    return [pm_lesson, sheet_lesson, r_lesson]


def lesson_project(topic):
    T = topic["id"]
    return {"id": "project", "title": "The Project", "unit": "Project", "worksheet": False, "sections": [
        section("What the project is",
                p("The project is a report on a topic you choose, using statistics. It is worth <strong>30 marks</strong> of the 110 for the course assessment.") +
                ul("You work on your own, for about <strong>8 hours</strong>", "You use statistical software such as RStudio or Minitab",
                   "You hand in a report with software output (tables of descriptive statistics and graphs) and your analysis",
                   "The report is no more than <strong>2000 words</strong>. Tables, graphs, calculations, references and appendices do not count",
                   "Write your word count on the flyleaf. More than 10% over means a penalty"),
                warnings=["Print or save your output as you go. You need it as evidence in the report."], refs=[(T, "Data and Evidence")]),
        section("Choose a research question",
                p("Your research question must take one of <strong>three forms</strong>:") +
                ol("A <strong>difference in means</strong>: Do boys have a higher mean reaction time than girls?",
                   "A <strong>relationship</strong> between two variables: Is there a link between hours of sleep and test score?",
                   "A <strong>difference between two proportions</strong>: Is the proportion of S6 pupils with a part-time job different from S4?") +
                p("The form decides the graphs and the test you use."),
                warnings=["A weak research question leads to the wrong tests. Check it with your teacher before you start."], refs=[(T, "Research Questions")]),
        section("Your data",
                p("Say where the data came from and <strong>why it is valid and unbiased</strong>.") +
                ul("Who collected it, and how?", "How many are in the sample?", "Is the sample fair, or is one group left out?", "Is it recent, and does it match your question?") +
                p("Put the data in a spreadsheet or a .csv file and read it into your software."),
                warnings=["'It is a government website' is not enough. Explain why the data is trustworthy."], refs=[(T, "Data and Evidence")]),
        section("Graphs and descriptive statistics",
                p("Choose graphs that help answer your question, and use the software to make them.") +
                ul("Comparing groups: boxplots and tables of mean, median, standard deviation and IQR", "A relationship: a scatter plot and the correlation coefficient r") +
                p("Label the axes and give each graph a title. Under each graph, <strong>say how it helps</strong>: for example, 'The boxplot allows me to visually compare the medians.'"),
                warnings=["Name the statistic you compare. 'More varied' is not enough: say 'a bigger standard deviation'."], refs=[(T, "Graphs and Conclusions")]),
        section("Additional statistics",
                p("Add a statistic that matches your question, for example a test or a regression line. Then:") +
                ul("Write the hypotheses in context", "Read the p-value from the software output", "Say if the difference is significant, in the words of the question") +
                p("Use the correct language: you <strong>fail to reject</strong> the null hypothesis. You never 'accept' it."),
                warnings=["Say what the result means for the people or things you studied."], refs=[(T, "Graphs and Conclusions")]),
        section("Conclusion and checklist",
                p("The conclusion comes <strong>after all of the analysis</strong>. It connects your graphs, descriptive statistics and additional statistics, and answers the research question.") +
                p("Before you hand in:") +
                ul("Research question is one of the three forms", "Data source explained, with why it is valid", "Each graph labelled, with a sentence on how it helps",
                   "Tables of descriptive statistics from the software", "Hypotheses, p-value and a conclusion in context", "Word count on the flyleaf (2000 or fewer)"),
                refs=[(T, "Graphs and Conclusions")]),
    ]}


# ------------------------------------------------------------------ build

def make_level(name, gen, tid, rng):
    seen, qs = set(), []
    for _ in range(TRIES):
        if len(qs) >= PER_LEVEL:
            break
        q = gen(rng)
        if not q:
            continue
        key = q["text"] + str(q["a"])
        if key in seen:
            continue
        seen.add(key)
        q = dict(q)
        q["id"] = slug(tid, name) + "-" + hashlib.sha1(key.encode()).hexdigest()[:8]
        qs.append(q)
    return {"name": name, "questions": qs, "exam": False}


def build(seed=2027):
    rng = random.Random(seed)
    topics = []
    for name, levels in GYM_TOPICS:
        tid = slug("gym", name)
        topics.append({"id": tid, "unit": "Skills Gym", "name": name, "gym": True, "exact": True,
                       "levels": [make_level(lv, gen, tid, rng) for lv, gen in levels]})
    ptid = slug("project", "The Project")
    plevels = []
    for lv, items in PROJECT_Q.items():
        qs = []
        for i, (q, right, wrong, why) in enumerate(items):
            d = mc(p(q), right, wrong, why, rng)
            d["id"] = slug(ptid, lv) + f"-{i + 1}"
            qs.append(d)
        plevels.append({"name": lv, "questions": qs, "exam": False})
    project = {"id": ptid, "unit": "Project", "name": "The Project", "gym": False, "exact": False, "levels": plevels}
    by_name = {t["name"]: t for t in topics}
    lessons = lessons_gym(by_name) + [lesson_project(project)]
    return topics + [project], lessons


def verify(topics):
    n = 0
    for t in topics:
        for l in t["levels"]:
            assert l["questions"], f"{t['name']} / {l['name']}: no questions"
            for q in l["questions"]:
                n += 1
                if q.get("opts"):
                    assert q["a"] in q["opts"] and len(set(q["opts"])) == len(q["opts"]), q["id"]
    return n


if __name__ == "__main__":
    ts, ls = build()
    print(verify(ts), "questions;", len(ls), "lessons")
    for t in ts:
        print(t["name"], [(l["name"], len(l["questions"])) for l in t["levels"]])
