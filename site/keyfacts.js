/* Highlighted boxes at the top of each lesson section, as on the S3 Physics site: Definition (blue), Key rule (amber)
   and Method (green). At most one box of each kind, so a section never gets busy. The longer notes move into
   "More detail" underneath; tables stay on show. Each section is [title, {def, rule, how, keep}]:
   def and rule are lists of sentences, how is a list of steps, keep leaves the longer notes open. */
(function () {
  const K = {};
  const L = (id, list) => { K[id] = list; };

  L("finance-credit-cards", [
    ["One month on a credit card", {def: ["The <strong>minimum payment</strong> is the least you must pay that month."],
      how: ["Add the interest: balance × (1 + annual rate)<sup>1/12</sup>.", "Work out the payment.", "Take the payment off."]}],
    ["A credit card schedule", {rule: ["Interest is added first. Then the payment comes off."],
      how: ["Start with last month's balance.", "Add this month's interest.", "Take off the payment.", "Carry the new balance to the next month."]}],
    ["Minimum payments or fixed payments?", {rule: ["Paying only the minimum takes longer and costs more interest."]}],
    ["Comparing cards and balance transfers", {def: ["A <strong>balance transfer</strong> moves what you owe to another card."],
      rule: ["Compare the total cost. Count any fees as well as the interest."]}],
    ["Reasons and risks", {rule: ["Say what the product is for. Then say who could lose out, and how."]}]]);

  L("finance-effective-interest-rates", [
    ["Converting between annual and monthly effective rates", {def: ["An <strong>effective rate</strong> is the true rate over that length of time."],
      rule: ["Never divide or times a rate by 12. Use a power."],
      how: ["Write the rate as a multiplier.", "Annual to monthly: power 1/12. Monthly to annual: power 12.", "Take away 1 and write it as a percentage."]}],
    ["Growing a single amount at a fixed effective rate", {def: ["A <strong>multiplier</strong> is 1 + the rate. For 4%, it is 1.04."],
      rule: ["Final amount = start × multiplier<sup>time</sup>. The time must match the rate."]}],
    ["Interest rates that change over time", {how: ["Count the months at each rate.", "Write a multiplier for each rate.", "Times the amount by all of them."]}],
    ["Several deposits at changing rates", {rule: ["Each deposit grows from its own date."],
      how: ["Grow each deposit to the final date.", "Add the grown amounts."]}]]);

  L("finance-present-value", [
    ["The present value of a single future amount", {def: ["The <strong>present value</strong> is the amount needed now to reach a future amount."],
      rule: ["Present value = future amount ÷ (1 + r)<sup>n</sup>."]}],
    ["Changing rates and part-years", {how: ["Times all the multipliers together.", "Divide the goal by this.", "A minimum deposit is rounded UP."]}],
    ["Finding a missing deposit", {how: ["Grow the deposit you know to the end date.", "Take this away from the goal.", "Divide what is left by the missing deposit's multiplier."]}],
    ["The present value of a series of payments", {rule: ["Value every payment at the same date. Then add."],
      how: ["Divide each payment by its own multiplier.", "Add the present values."]}],
    ["Finding the rate", {rule: ["(1 + r)<sup>n</sup> = later value ÷ earlier value."],
      how: ["Divide the later value by the earlier value.", "Raise to the power 1 ÷ n.", "Take away 1."]}]]);

  L("finance-loan-schedules", [
    ["Completing a loan schedule by hand", {def: ["<strong>Capital repaid</strong> is the part of a payment that reduces the loan."],
      how: ["Interest = monthly rate × amount owed.", "Capital repaid = repayment − interest.", "New amount owed = old amount − capital repaid."]}],
    ["Finding the level repayment with a spreadsheet", {def: ["A <strong>level repayment</strong> is the same amount every time."],
      rule: ["A deposit is not borrowed. Loan = price − deposit."],
      how: ["Build the schedule with a repayment cell.", "Use Goal Seek to make the last balance 0."]}],
    ["Finding the effective rate of a finance deal", {rule: ["Total interest = all repayments − amount borrowed."]}],
    ["Changes to a loan: overpaying and changing the rate", {def: ["A <strong>repayment holiday</strong> is a break from paying. Interest is still added."],
      how: ["Find the amount still owed on the date of the change.", "Work out the new schedule from that amount."]}],
    ["Reasons and risks", {rule: ["Name a risk for the borrower or the lender, and say what causes it."]}]]);

  L("finance-mortgages", [
    ["The mortgage schedule", {def: ["A <strong>mortgage</strong> is a long loan used to buy property."],
      rule: ["Monthly rate = (1 + annual rate)<sup>1/12</sup> − 1. Do not round it."],
      how: ["Interest = monthly rate × amount owed.", "Capital = repayment − interest.", "New amount owed = old amount − capital."]}],
    ["Paying more each month to shorten the term", {def: ["The <strong>term</strong> is how long the mortgage lasts."],
      rule: ["Saving = total paid on the old plan − total paid on the new plan."]}],
    ["Reaching a target balance by the end of a fixed rate", {def: ["A <strong>fixed rate</strong> stays the same for a set time."],
      how: ["Build the schedule up to the end of the fixed rate.", "Use Goal Seek on the repayment to hit the target balance."]}],
    ["Affordability and loan-to-value", {def: ["<strong>Loan-to-value</strong> is the loan as a percentage of the property's value."],
      rule: ["Loan-to-value = loan ÷ value × 100."]}],
    ["Reasons and risks", {rule: ["A rate rise makes repayments go up. The borrower may not be able to pay."]}]]);

  L("finance-savings-products-and-pensions", [
    ["The Lifetime ISA bonus", {def: ["A <strong>Lifetime ISA</strong> is a savings account where the government adds a bonus."],
      rule: ["The bonus is 25% of what you pay in, up to £1,000 a year.", "It earns interest for one month less than the deposit."]}],
    ["A savings schedule by hand", {how: ["Add the month's interest to the balance.", "Then add the new deposit.", "Carry the balance to the next month."]}],
    ["Pension contributions over several years", {rule: ["Each payment grows for a different number of years."],
      how: ["Grow each payment on its own.", "Add them up."]}],
    ["How much to save for a goal?", {how: ["Add the multipliers for all the deposits.", "Deposit = goal ÷ this total.", "Round UP."]}],
    ["Purpose and risks of savings products", {rule: ["If inflation is higher than the interest rate, savings lose buying power."]}]]);

  L("finance-inflation-and-insurance", [
    ["CPI and purchasing power", {def: ["<strong>Inflation</strong> is prices going up over time.", "<strong>Purchasing power</strong> is how much your money can buy."]}],
    ["Adjusting a price with the CPI", {rule: ["New price = old price × new CPI ÷ old CPI."]}],
    ["Did it keep up with inflation?", {how: ["Adjust the old amount using the CPI.", "Compare it with the real new amount.", "Say if it kept up."]}],
    ["Insurance", {def: ["The <strong>premium</strong> is what you pay for insurance.", "The <strong>excess</strong> is the part of a claim you pay yourself."],
      rule: ["Expected cost = probability × loss."]}]]);

  L("finance-income-tax-and-national-insurance", [
    ["Calculating Gross Annual Pay", {def: ["<strong>Gross pay</strong> is pay before anything is taken off."],
      rule: ["A year is 52 weeks or 12 months."]}],
    ["Pension Contributions: Take Them Off First", {def: ["A <strong>pension</strong> is money saved for when you stop working.",
        "<strong>Taxable income</strong> is your salary minus YOUR OWN pension contribution."],
      rule: ["Only take off what YOU pay in. Never take off what your employer pays.", "Take it off BEFORE you work out income tax."],
      how: ["Find what you pay in: your percentage of your salary.", "Ignore what your employer pays.", "Taxable income = salary − what you pay in."]}],
    ["Calculating Income Tax", {def: ["The <strong>Personal Allowance</strong> is the first £12,570. No tax is paid on it."],
      rule: ["Take off your own pension contribution first. Then use the tax bands."],
      how: ["Find the taxable income.", "Find how much is in each band.", "Times each amount by its rate.", "Add up the tax."]}],
    ["Calculating National Insurance", {def: ["<strong>National Insurance</strong> is money taken from pay, as well as tax."],
      rule: ["Do not take the pension off first. Use the full monthly salary."],
      how: ["8% on the part between £1,048 and £4,189.", "2% on the part above £4,189.", "Add them."]}],
    ["Net Monthly Income", {def: ["<strong>Net pay</strong> is what you take home."],
      rule: ["Net pay = gross pay − your pension contribution − income tax − National Insurance."]}]]);

  L("finance-vat-and-lbtt", [
    ["Calculating VAT-Inclusive Prices", {def: ["<strong>VAT</strong> is a tax added to the price of most goods and services."],
      rule: ["Standard rate: × 1.20. Reduced rate: × 1.05."]}],
    ["Reverse Percentages: Finding the Price Before VAT", {rule: ["To remove VAT, DIVIDE by 1.20 or 1.05."]}],
    ["VAT as a Percentage of a Supermarket Shop", {def: ["<strong>Zero-rated</strong> items, such as most food, have no VAT."],
      how: ["Total − zero-rated items.", "Divide by 1.20.", "VAT = the difference.", "VAT ÷ whole total × 100."]}],
    ["Land and Buildings Transaction Tax (LBTT)", {def: ["<strong>LBTT</strong> is a tax paid when buying property in Scotland."],
      rule: ["Each rate only applies to the part of the price in that band."]}]]);

  L("finance-reverse-percentages", [
    ["Reverse Percentages: VAT and Tax", {def: ["A <strong>reverse percentage</strong> finds the amount before a change."],
      how: ["Find the multiplier.", "Divide the new amount by it."]}],
    ["Reverse Percentages: Sales and Discounts", {rule: ["Sale price ÷ multiplier = original price. A 30% discount uses 0.70."]}],
    ["Stretch: Combining Reverse Percentages", {how: ["Write a multiplier for each change.", "Divide by each one, or by all of them timesed together."]}]]);

  L("planning-networks", [
    ["Completing a PERT Chart: Earliest Start Times", {def: ["The <strong>earliest start time</strong> is the soonest a task can begin."],
      how: ["Start at the first task with time 0.", "Add the duration to get the earliest finish.", "If two tasks lead in, take the LARGEST."]}],
    ["Completing a PERT Chart: Latest Finish Times", {def: ["The <strong>latest finish time</strong> is the latest a task can end without delaying the job."],
      how: ["Start at the end and work backwards.", "Take away the duration.", "If two tasks follow, take the SMALLEST."]}],
    ["Reading Gantt Charts: Critical Path and Project Duration", {def: ["The <strong>critical path</strong> is the chain of tasks with no spare time."],
      rule: ["A delay on the critical path delays the whole job."]}],
    ["Reading Gantt Charts: Float Time and Converting Units", {def: ["<strong>Float</strong> is how long a task can slip without delaying the job."],
      rule: ["Float = latest finish − duration − earliest start."]}],
    ["Exam-Style Question", {}]]);

  L("planning-risk-and-expected-value", [
    ["Finding the Probability of a Delay", {def: ["Events are <strong>independent</strong> if one does not change the chance of the other."],
      rule: ["P(event) = 1 − P(not the event)."]}],
    ["Expected Cost of a Single Risk", {rule: ["Expected cost = probability × cost."]}],
    ["Combining Two Independent Risks", {how: ["P(no delay) = P(no A) × P(no B).", "P(delay) = 1 − P(no delay).", "Times by the cost of a delay."]}],
    ["Expected Cost With a Control Measure", {def: ["A <strong>control measure</strong> is something paid for to reduce a risk."],
      rule: ["Total expected cost = cost of the measure + expected cost that is left."]}],
    ["Comparing Control Measures to Minimise Expected Cost", {how: ["Find the total expected cost of each choice.", "Choose the lowest.", "Say which one in a sentence."]}]]);

  L("modelling-variables-units-and-rates-of-change", [
    ["Variables, units and rates of change", {def: ["A <strong>variable</strong> is a quantity that can change.",
        "A <strong>rate of change</strong> is the change for each ONE unit."],
      rule: ["Always give units. Only compare quantities with the same units."]}]]);

  L("modelling-linear-exponential-and-quadratic-models", [
    ["Linear, exponential and quadratic models", {def: ["<strong>Linear</strong>: changes by the same amount each time.",
        "<strong>Exponential</strong>: changes by the same percentage each time.",
        "<strong>Quadratic</strong>: rises then falls, or falls then rises."],
      rule: ["Say when the model stops making sense."]}]]);

  L("modelling-recurrence-relation-models", [
    ["Recurrence relation models in a spreadsheet", {def: ["A <strong>recurrence relation</strong> finds each value from the one before."],
      rule: ["new value = old value × multiplier + amount added."]}]]);

  L("modelling-graphs-that-model-a-situation", [
    ["Graphs that model a situation", {def: ["<strong>Extrapolation</strong> is predicting beyond the data. It may not be reliable."],
      rule: ["Average rate of change = change in y ÷ change in x."]}]]);

  L("modelling-errors-tolerance-and-limits", [
    ["Errors, tolerance and limits", {def: ["<strong>Absolute error</strong> is the size of the error, in units.",
        "<strong>Tolerance</strong> is the largest error allowed."],
      rule: ["Relative error = absolute error ÷ value.", "Allowed range: target − tolerance to target + tolerance."]}]]);

  L("modelling-estimation-and-evaluating-models", [
    ["Estimation and evaluating models", {def: ["An <strong>assumption</strong> is a sensible value you choose and write down."],
      how: ["State each assumption with its units.", "Use the assumptions in your calculation.", "Change units at the end.", "Round sensibly."]}]]);

  L("modelling-modelling-further-question-types", [
    ["Suggesting a model from a description", {rule: ["Same amount: linear. Same percentage: exponential. Up then down: quadratic. Uses the last value: recurrence."]}],
    ["Choosing between two formulae", {how: ["Put the data values into both formulas.", "See which is closer.", "Check it makes sense in real life."]}],
    ["Implausible predictions", {def: ["An <strong>implausible</strong> prediction is one that cannot happen in real life."]}],
    ["Analysing and improving models", {rule: ["Nothing grows for ever. A better model levels off at a limit."]}],
    ["Precision and accuracy", {def: ["<strong>Precise</strong>: given to many digits.", "<strong>Accurate</strong>: close to the true value."]}],
    ["Units of measure", {rule: ["rate × time = amount."]}],
    ["Good practice in spreadsheets", {def: ["An <strong>absolute reference</strong>, such as $B$1, does not move when filled down."],
      rule: ["Put inputs in labelled cells. Do not type them into formulas."]}]]);

  L("statistics-data-and-distributions", [
    ["Types of data, populations and samples", {def: ["The <strong>population</strong> is the whole group you want to know about.",
        "A <strong>sample</strong> is the part of it you collect data from."],
      rule: ["Proportion = count ÷ total."]}],
    ["Statistical diagrams and tables", {def: ["<strong>Categorical</strong> data is in groups. Nominal has no order. Ordinal has an order.",
        "<strong>Numerical</strong> data is numbers. Discrete is counted. Continuous is measured."]}],
    ["Median, quartiles and outliers", {def: ["The <strong>median</strong> is the middle value in order.", "An <strong>outlier</strong> is a value far from the rest."],
      rule: ["IQR = Q3 − Q1."]}],
    ["Describing distributions and choosing measures", {def: ["<strong>Skewed</strong> data has a long tail on one side."],
      rule: ["Skewed: use median and IQR. Symmetrical: use mean and standard deviation."]}],
    ["Comparing data sets", {def: ["The <strong>standard deviation</strong> measures how spread out the data is."],
      rule: ["Compare one average and one spread. Write about the real things being measured."]}]]);

  L("statistics-correlation-and-regression", [
    ["Scatter plots and describing a relationship", {def: ["<strong>Correlation</strong> is a link between two variables."],
      rule: ["Describe the strength, the direction and the shape. Use the words from the context."]}],
    ["The correlation coefficient, r", {def: ["<strong>r</strong> measures how close the points are to a straight line."],
      rule: ["r is from −1 to 1. Near 0 means little linear link.", "Correlation does not prove that one causes the other."]}],
    ["The regression line: equation, slope and intercept", {def: ["The <strong>slope</strong> is the change in y for 1 more unit of x.",
        "The <strong>intercept</strong> is the value of y when x is 0."]}],
    ["Making predictions and judging their accuracy", {def: ["<strong>Interpolation</strong> is predicting inside the data.",
        "<strong>Extrapolation</strong> is predicting outside it."],
      rule: ["Extrapolation may not be reliable."]}],
    ["Trends and seasonality", {def: ["A <strong>trend</strong> is the long-term direction.", "<strong>Seasonality</strong> is a pattern that repeats at regular times."]}]]);

  L("statistics-hypothesis-testing", [
    ["Research questions and choosing a test", {rule: ["Decide first: a difference in means, a relationship, or two proportions."]}],
    ["Null and alternative hypotheses", {def: ["The <strong>null hypothesis</strong> says there is no difference or no link.",
        "The <strong>alternative hypothesis</strong> says there is one."],
      rule: ["Write both in the words of the question."]}],
    ["Interpreting p-values and stating conclusions", {def: ["The <strong>p-value</strong> is the chance of results this extreme if the null hypothesis is true."],
      rule: ["p below 0.05: reject the null hypothesis. Otherwise, fail to reject it."]}],
    ["Performing a test with statistical software", {how: ["Write the hypotheses.", "Run the test in the software.", "Read the p-value.", "Write a conclusion in context."]}],
    ["Confidence intervals", {def: ["A <strong>confidence interval</strong> is a range that shows how uncertain an estimate is."],
      rule: ["For a difference: if the interval contains 0, it is not significant."]}],
    ["Errors in testing and confounding variables", {def: ["<strong>Type I error</strong>: rejecting a null hypothesis that is true.",
        "<strong>Type II error</strong>: not rejecting one that is false.",
        "A <strong>confounding variable</strong> is something else that affects the result."]}]]);

  L("statistics-venn-and-tree-diagrams", [
    ["Two-set Venn diagrams", {how: ["Fill in the overlap first.", "Only A = total of A − overlap.", "Put 'neither' outside the circles."]}],
    ["Three-set Venn diagrams", {how: ["Fill in the middle first.", "Then each pair, minus the middle.", "Then each 'only' part.", "Then 'none'."]}],
    ["Combining events: and, or, not", {def: ["<strong>A and B</strong>: in both.", "<strong>A or B</strong>: in either or both.", "<strong>Not A</strong>: everything outside A."]}],
    ["Two-way (contingency) tables", {rule: ["Divide by the total of the group being chosen from."]}],
    ["Tree diagrams: independent events", {rule: ["Times along the branches. Add the results you want.", "Branches from one point add to 1."]}],
    ["Tree diagrams: without replacement and conditional events", {def: ["A <strong>conditional probability</strong> is the chance of one thing given another has happened."],
      rule: ["Without replacement, there is one fewer the second time."]}]]);

  L("finance-budgeting", [
    ["Budgeting", {def: ["A <strong>surplus</strong> is money left over.", "A <strong>deficit</strong> is spending more than you get."],
      how: ["Add up all the costs.", "Income − total costs."]}]]);

  L("finance-savings-schedule", [
    ["Calculator", {how: ["Find the monthly rate.", "Interest = old balance × monthly rate.", "New balance = old balance + interest + deposit."]}]]);

  L("gym-percentage-multipliers", [
    ["Percentage to multiplier", {def: ["A <strong>multiplier</strong> is what you times by to get the new amount."], keep: true}],
    ["Multiplier to percentage", {}],
    ["Several years and combined changes", {rule: ["Repeated change uses a power. Different changes are timesed together."], keep: true}]]);

  L("gym-spreadsheet-formulas", [["Functions and ranges", {}], ["ROUND, INT and ABS", {}], ["IF, AND and OR", {}],
    ["Fill down and dollar signs", {rule: ["A $ keeps the part after it fixed."], keep: true}],
    ["Recurrence models and good practice", {}]]);

  L("project", [["What the project is", {}],
    ["Choose a research question", {rule: ["Choose one: a difference in means, a relationship, or two proportions."], keep: true}],
    ["Your data", {}], ["Graphs and descriptive statistics", {}], ["Additional statistics", {}], ["Conclusion and checklist", {}]]);

  const NAMES = {def: "Definition", rule: "Key rule", how: "Method"};
  const box = (kind, items) => `<div class="keybox ${kind}"><span class="keytag">${NAMES[kind]}${kind === "def" && items.length > 1 ? "s" : ""}</span>` +
    (kind === "how" ? `<ol>${items.map(x => `<li>${x}</li>`).join("")}</ol>` : items.map(x => `<p>${x}</p>`).join("")) + "</div>";

  window.KEYFACTS = K;
  window.useKeyFacts = bank => {
    for (const lesson of bank.lessons) {
      for (const section of lesson.sections) {
        const found = (K[lesson.id] || []).find(([title]) => title === section.title);
        if (!found) continue;
        const facts = found[1];
        const boxes = Object.keys(NAMES).filter(k => facts[k]).map(k => box(k, facts[k])).join("");
        if (!boxes) continue;
        if (facts.keep) { section.teach = boxes + section.teach; continue; }
        const tables = [];
        const notes = section.teach.replace(/<div class="scroll"><table>[\s\S]*?<\/table><\/div>/g, t => { tables.push(t); return ""; });
        section.teach = boxes + tables.join("") + (notes ? `<details class="more"><summary>More detail</summary>${notes}</details>` : "");
      }
    }
  };
  if (window.BANK) window.useKeyFacts(window.BANK);
})();
