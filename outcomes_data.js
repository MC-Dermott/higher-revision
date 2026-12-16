/* Learning outcomes. The wording for the four units is from "Higher Apps/Key documents/Higher_Learning_Outcomes.docx";
   the Project ones are written from the project lesson. Each row: [outcome, lessons, practice, past paper questions].
   lessons "credit-cards 1,2"  = sections of lesson <unit>-credit-cards (a full id also works)
   practice "credit-cards 0"   = question types (counting from 0) of topic <unit>-credit-cards
   past papers "22-4a 25-6"    = 2022 Question 4 part (a), 2025 Question 6. The tests check every link. */
window.OUTCOMES = [
{unit: "Finance", topics: [
  ["Income Tax and National Insurance", [
    ["calculate gross annual pay from an hourly rate, weekly or monthly wage, including overtime and bonuses", "income-tax-and-national-insurance 1", "income-tax-and-national-insurance 0,1", "22-8a"],
    ["calculate income tax using the Scottish tax bands and the personal allowance", "income-tax-and-national-insurance 2,3", "income-tax-and-national-insurance 2,3,7", "22-8a 23-4 25-3 26-8a"],
    ["calculate National Insurance contributions from monthly earnings, remembering they are worked out before pension deductions", "income-tax-and-national-insurance 4", "income-tax-and-national-insurance 4", "24-7a"],
    ["work out net monthly income after income tax, National Insurance and pension contributions", "income-tax-and-national-insurance 5", "income-tax-and-national-insurance 5,6", "23-4 24-7a 25-3 26-8a"]]],
  ["VAT, LBTT and Reverse Percentages", [
    ["calculate a VAT-inclusive price and the VAT included in a bill", "vat-and-lbtt 1,3", "vat-and-lbtt 0,2", ""],
    ["use reverse percentages to find an original price before VAT, a discount or a percentage increase", "vat-and-lbtt 2; reverse-percentages 1,2", "vat-and-lbtt 1; reverse-percentages 0", "22-6b"],
    ["solve problems that combine more than one percentage change", "reverse-percentages 3", "reverse-percentages 0", "22-6a"],
    ["calculate Land and Buildings Transaction Tax (LBTT) on a property using its bands", "vat-and-lbtt 4", "vat-and-lbtt 3,4", ""]]],
  ["Effective Interest Rates", [
    ["explain what capital and interest are", "loan-schedules 1", "loan-schedules 0", "22-1 24-1b"],
    ["convert between annual and monthly (or other period) effective rates of interest", "effective-interest-rates 1", "effective-interest-rates 0,1,2", "24-1a 26-6a"],
    ["calculate the accumulated value of a single amount at a fixed effective rate", "effective-interest-rates 2", "effective-interest-rates 3,4; interest 0", "25-6"],
    ["calculate accumulated values when the interest rate changes over time", "effective-interest-rates 3", "effective-interest-rates 6", "24-5a 26-1"],
    ["calculate the accumulated value of several deposits made at different times and rates", "effective-interest-rates 4", "interest 1", "22-4a 23-7a"],
    ["calculate appreciation and depreciation over several periods", "effective-interest-rates 2", "interest 3", ""]]],
  ["Present Value", [
    ["calculate the present value of a single future amount", "present-value 1", "present-value 0", "24-5b 26-10a"],
    ["calculate present values when rates change or the time is not a whole number of years", "present-value 2", "present-value 5,6", "23-7b"],
    ["find the deposit needed now to reach a target amount in the future", "present-value 3", "interest 2; present-value 5", "23-7b 24-5b 26-10a"],
    ["calculate the present value of a series of payments, including deferred payments and payments that increase or decrease by a fixed amount or proportion", "present-value 4", "present-value 1,2,4", ""],
    ["find an unknown interest rate (e.g. by trial and improvement or Goal Seek)", "present-value 5", "present-value 3", "22-4b 22-9b 23-11c 25-8a"]]],
  ["Savings Products and Pensions", [
    ["explain the purpose of different savings products (e.g. instant access, fixed-rate bonds, ISAs, Lifetime ISAs, pensions)", "savings-products-and-pensions 5", "savings-products-and-pensions 7", "22-8c"],
    ["complete a savings schedule by hand and in a spreadsheet, with regular or irregular payments", "savings-products-and-pensions 2", "savings-products-and-pensions 1", "25-8c 26-6b"],
    ["calculate a Lifetime ISA bonus and its effect on the final balance", "savings-products-and-pensions 1", "savings-products-and-pensions 0", "25-6"],
    ["calculate the value of pension contributions saved over several years", "savings-products-and-pensions 3", "savings-products-and-pensions 2", "22-8b"],
    ["find the regular payment needed to reach a savings goal", "savings-products-and-pensions 4", "savings-products-and-pensions 3,4", ""],
    ["analyse the risks of savings products (e.g. inflation, access restrictions, investment risk)", "savings-products-and-pensions 5", "savings-products-and-pensions 7", ""]]],
  ["Loans", [
    ["explain the purpose of a loan and compare it with other ways of borrowing", "loan-schedules 5", "loan-schedules 4; credit-cards 1", "22-9c"],
    ["complete a loan repayment schedule by hand and in a spreadsheet", "loan-schedules 1,2", "loan-schedules 1,2,3", "22-1 23-11a 24-1b"],
    ["use a spreadsheet (e.g. Goal Seek) to find the level repayment that clears a loan", "loan-schedules 2", "loan-schedules 1", "22-9a 23-11a"],
    ["find the effective rate of interest of a loan or finance deal", "loan-schedules 3", "present-value 3", "22-9b 23-11c 25-8a"],
    ["recalculate a schedule after a change such as an overpayment, a new interest rate or a new term", "loan-schedules 4", "loan-schedules 3,5", "24-9c"],
    ["analyse the risks of taking out a loan", "loan-schedules 5", "loan-schedules 4", "22-9c 23-11b"]]],
  ["Mortgages", [
    ["complete a mortgage schedule and find the monthly repayment", "mortgages 1", "mortgages 0", "24-9a 26-8b"],
    ["work out how paying more each month shortens the term and reduces the total interest", "mortgages 2", "mortgages 0", "24-9c"],
    ["find the repayment needed to reach a target balance by the end of a fixed-rate period", "mortgages 3", "mortgages 0", "26-8b"],
    ["use loan-to-value (LTV) and affordability rules (e.g. the 28/36 rule) to assess a mortgage", "mortgages 4", "mortgages 2", "26-8c"],
    ["analyse the risks of a mortgage (e.g. rate rises, negative equity)", "mortgages 5", "mortgages 2", ""]]],
  ["Credit Cards", [
    ["explain the purpose of a credit card", "credit-cards 5", "credit-cards 2", ""],
    ["calculate one month's interest and the new balance on a credit card", "credit-cards 1", "credit-cards 0", "25-11a"],
    ["complete a credit card schedule over several months", "credit-cards 2", "credit-cards 0", ""],
    ["compare paying the minimum payment with paying a fixed amount each month", "credit-cards 3", "credit-cards 0", "25-11b"],
    ["compare credit cards and balance transfer offers, including fees", "credit-cards 4", "credit-cards 1", ""],
    ["find the effective annual rate of interest for a credit card", "credit-cards 4", "effective-interest-rates 1", ""],
    ["analyse the risks of using credit cards", "credit-cards 5", "credit-cards 2", "25-11b"]]],
  ["Inflation and Insurance", [
    ["explain inflation and how it changes the purchasing power of money", "inflation-and-insurance 1", "inflation-and-insurance 5", "23-9a"],
    ["use the Consumer Price Index (CPI) to adjust a price or wage to a different year", "inflation-and-insurance 2", "inflation-and-insurance 0,2", "23-9b"],
    ["decide whether a wage, price or investment has kept up with inflation", "inflation-and-insurance 3", "inflation-and-insurance 1", "23-9c 24-7b 26-10b"],
    ["compare financial strategies (e.g. saving versus borrowing) in light of inflation", "inflation-and-insurance 3", "savings-products-and-pensions 5", "26-10b"],
    ["explain the purpose of insurance and analyse its risks and costs (e.g. premiums and excesses)", "inflation-and-insurance 4", "inflation-and-insurance 3,4,6,7", "24-9b 25-8b 26-10c"]]]]},
{unit: "Planning", topics: [
  ["Networks and Critical Paths", [
    ["draw an activity network (PERT chart, activity-on-node) from a table of activities and their dependencies", "networks 1", "networks 0", "22-2a 23-2a 24-3a 25-4b 26-2a"],
    ["find the earliest start times of activities by working forwards through the network", "networks 1", "networks 0", "22-2a 23-2a 24-3a 25-4b 26-2a"],
    ["find the latest finish times of activities by working backwards through the network", "networks 2", "networks 0", "22-2a 23-2a 24-3a 25-4b 26-2a"],
    ["identify critical activities, the critical path and the minimum project duration", "networks 3", "networks 0,2", "22-2b 23-6a 24-3c 25-4a"],
    ["calculate float time and explain the effect of a delay on the project", "networks 4", "networks 3", "23-2b 23-6b 24-3d 26-2c"]]],
  ["Gantt Charts", [
    ["draw a Gantt chart to represent a project", "networks 3", "networks 1,4", "22-2c 24-3b 26-2b"],
    ["read a Gantt chart to find the critical path, project duration and float, converting units of time where needed", "networks 3,4", "networks 1,4", "23-6 25-4a 25-4c"]]],
  ["Risk and Expected Value", [
    ["find the probability of a delay or other risk", "risk-and-expected-value 1", "risk-and-expected-value 0", "25-7a 26-9a"],
    ["calculate the expected cost of a single risk", "risk-and-expected-value 2", "risk-and-expected-value 0", "24-8a 26-9a"],
    ["calculate the expected cost when two independent risks are combined", "risk-and-expected-value 3", "risk-and-expected-value 1", "25-7a 26-9a"],
    ["calculate the expected cost when a control measure is put in place", "risk-and-expected-value 4", "risk-and-expected-value 2", "24-8b 25-7b 26-9b"],
    ["compare control measures and use expected value to justify a decision", "risk-and-expected-value 5", "risk-and-expected-value 2,3,4,5", "24-8c 25-7c 26-9c"]]]]},
{unit: "Modelling", topics: [
  ["Estimation and the Modelling Process", [
    ["describe the stages of the modelling cycle", "estimation-and-evaluating-models 1", "", ""],
    ["solve Fermi problems by making and stating sensible estimates and assumptions", "estimation-and-evaluating-models 1", "mathematical-modelling 8", "22-10b 23-1 24-10c 25-1 26-11c"],
    ["identify the variables in a situation and the assumptions a model makes", "variables-units-and-rates-of-change 1", "mathematical-modelling 0", "23-10b 25-10b"]]],
  ["Units and Rates", [
    ["define appropriate units for each variable and check that a calculation's units are consistent", "variables-units-and-rates-of-change 1; modelling-further-question-types 6", "mathematical-modelling 5", ""],
    ["work with compound units and rates such as speed, density, download speed, kilowatt-hours and person-hours", "variables-units-and-rates-of-change 1", "mathematical-modelling 5", "24-10b"]]],
  ["Forms of Model", [
    ["choose an appropriate form of model (linear, exponential or quadratic) from a context, table or graph", "linear-exponential-and-quadratic-models 1; modelling-further-question-types 1", "mathematical-modelling 1", "23-8b 24-10a 25-10b 26-5b"],
    ["write a formula for a model and use it to make predictions", "linear-exponential-and-quadratic-models 1; modelling-further-question-types 2", "mathematical-modelling 2", "22-10a 23-10b"],
    ["set up and use a recurrence relation in a spreadsheet", "recurrence-relation-models 1", "gym-spreadsheet-formulas 6", "22-5a 23-8a 24-4a"],
    ["choose and sketch a graph that models a situation, and interpret graphs and charts", "graphs-that-model-a-situation 1", "mathematical-modelling 11", "22-5c 23-10c 25-10a 25-10c 26-5b"]]],
  ["Errors and Tolerance", [
    ["explain the difference between accuracy and precision and identify types of error", "errors-tolerance-and-limits 1; modelling-further-question-types 5", "mathematical-modelling 4", "22-5a"],
    ["find upper and lower bounds of measurements and calculate absolute and percentage errors", "errors-tolerance-and-limits 1", "mathematical-modelling 10", "26-5c"],
    ["calculate the limits of a compound measure (e.g. maximum and minimum speed, density or journey time)", "errors-tolerance-and-limits 1", "mathematical-modelling 10", "26-5c"],
    ["decide whether a process or product is within tolerance", "errors-tolerance-and-limits 1", "mathematical-modelling 10", ""]]],
  ["Evaluating Models", [
    ["evaluate and interpret the output of a model in its context", "estimation-and-evaluating-models 1", "mathematical-modelling 11", "22-5b 23-8c 24-4c 26-5b"],
    ["explain the limitations of a model and suggest improvements", "modelling-further-question-types 3,4", "mathematical-modelling 3,6", "23-8d 26-11b"]]],
  ["Using Spreadsheets", [
    ["lay out a spreadsheet clearly so that someone else can understand and check it", "modelling-further-question-types 7", "mathematical-modelling 7; gym-spreadsheet-formulas 7", ""],
    ["set up key variables in their own cells before using them in formulae (absolute references)", "modelling-further-question-types 7", "gym-spreadsheet-formulas 5", "26-5a"],
    ["edit, sort and filter data", "modelling-further-question-types 7", "", "25-12a"],
    ["use standard functions (e.g. SUM, AVERAGE, ROUND, IF) and fill formulae down", "gym-spreadsheet-formulas 1,2,3,4", "gym-spreadsheet-formulas 0,1,2,3,4", "25-12b"],
    ["use Goal Seek to find an unknown value", "loan-schedules 2", "loan-schedules 1", "22-9a 23-11a 26-8b"],
    ["create and label charts and graphs, and produce clear output", "modelling-further-question-types 7", "", "23-8b 24-4b 25-12c 26-5a"]]]]},
{unit: "Statistics", topics: [
  ["Probability", [
    ["draw tree diagrams and Venn diagrams", "venn-and-tree-diagrams 1,2,5", "probability 0,1,4", "24-2a 25-2a 26-4a 26-9a"],
    ["calculate probabilities of combined events from tables, tree diagrams and Venn diagrams", "venn-and-tree-diagrams 3,4,6", "probability 2,3,5", "24-2b 25-2b 26-4b 26-9a"]]],
  ["Data and Sampling", [
    ["identify types of data (qualitative/quantitative, discrete/continuous)", "data-and-distributions 1", "data-and-distributions 1", "22-3a 23-3a"],
    ["explain the difference between a population and a sample, and describe sampling methods", "data-and-distributions 1", "data-and-distributions 1", "23-3b"],
    ["identify issues in gathering data, such as bias", "data-and-distributions 1", "mathematical-modelling 9", "23-3b 25-5b 26-11a"],
    ["identify outliers and decide how to deal with them", "data-and-distributions 3", "data-and-distributions 2", ""]]],
  ["Statistical Diagrams", [
    ["construct and interpret frequency tables, stem-and-leaf diagrams, pie charts, bar charts, box plots, contingency tables and histograms", "data-and-distributions 2", "data-and-distributions 0; probability 3", "25-5a 25-12b 25-12c"],
    ["identify misleading features of graphs", "data-and-distributions 2", "mathematical-modelling 9", "22-3b 26-11b"]]],
  ["Summary Statistics and Distributions", [
    ["calculate and interpret the mean and standard deviation of a sample", "data-and-distributions 5", "standard-deviation 0", "24-6a"],
    ["calculate and interpret the median and interquartile range", "data-and-distributions 3", "data-and-distributions 2", "25-5a"],
    ["describe a distribution in terms of symmetry, normality and skewness", "data-and-distributions 4", "data-and-distributions 2", "25-5a"],
    ["compare data sets using measures of location and spread", "data-and-distributions 5", "standard-deviation 0", "24-6a 25-9a"]]],
  ["Correlation and Regression", [
    ["construct and interpret a scatter plot and describe the correlation", "correlation-and-regression 1", "correlation-and-regression 0", "22-7a 23-5a 26-3a"],
    ["find a line of best fit using simple linear regression", "correlation-and-regression 3", "correlation-and-regression 2", "22-7b 23-5c 26-3c"],
    ["interpret the slope and intercept in context", "correlation-and-regression 3", "correlation-and-regression 3", "23-5c"],
    ["use a linear model to make predictions and assess how reliable they are", "correlation-and-regression 4", "correlation-and-regression 4", "22-7c 23-5d 26-3d"],
    ["interpret Pearson's product-moment correlation coefficient and know when it is appropriate to use", "correlation-and-regression 2", "correlation-and-regression 1,2", "22-7b 23-5b 26-3b"],
    ["explore trends in data, such as seasonality", "correlation-and-regression 5", "correlation-and-regression 5", "22-3e"]]],
  ["Hypothesis Testing and Confidence Intervals", [
    ["write a research question and the matching null and alternative hypotheses", "hypothesis-testing 1,2", "hypothesis-testing 0,1", "24-6b 25-9b 26-7a"],
    ["carry out and interpret a t-test and a paired t-test", "hypothesis-testing 4", "hypothesis-testing 4", "24-6c 26-7b"],
    ["carry out and interpret a z-test for two proportions", "hypothesis-testing 4", "hypothesis-testing 4", "22-3c 22-3d"],
    ["calculate and interpret a confidence interval", "hypothesis-testing 5", "hypothesis-testing 3,7", ""],
    ["use a p-value and significance level to reach a conclusion and relate it to the original research question", "hypothesis-testing 3", "hypothesis-testing 2", "24-6c 25-9b 26-7b"],
    ["explain how errors can arise in statistical testing, including confounding variables", "hypothesis-testing 6", "hypothesis-testing 5,6", "22-3e 22-7d"],
    ["use software (e.g. R or a spreadsheet) to analyse data and produce output", "hypothesis-testing 4", "gym-r-coding 0,1,2,3,4", "22-7b 23-5c 24-6c 26-3c"]]]]},
{unit: "Project", topics: [
  ["The Project", [
    ["say what the project is and what I have to hand in", "project 1", "", ""],
    ["choose a research question that I can answer with data", "project 2", "the-project 0", ""],
    ["collect or find suitable data and say where it came from", "project 3", "the-project 1", ""],
    ["present data with suitable graphs and descriptive statistics", "project 4", "the-project 2", ""],
    ["use a further statistical method and explain what it shows", "project 5", "the-project 2", ""],
    ["write a conclusion that answers my research question and check my project against the checklist", "project 6", "the-project 2", ""]]]]}
];
