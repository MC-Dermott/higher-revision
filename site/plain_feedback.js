/* Plain-English wording for the "what went wrong" messages, hint steps, worked examples and worked solutions that come from
   the app. Exam-report references are removed, long sentences are split and hard words are swapped.
   The questions themselves are never changed: pupils need to practise reading exam wording. */
(function () {
  /* brackets that only quote exam reports, e.g. "(2024 course report)" or "(2018 Paper 2 Q9(c): 0 marks)" */
  const CITE = /\s*\((?:[^()]|\([^()]*\))*?(?:course reports?|marking instructions|Paper \d|scored? \d|loses? the mark)(?:[^()]|\([^()]*\))*\)/gi;
  const WORDS = [
    [/\bminimum within specification (\w+)/gi, "smallest allowed $1"], [/\bmaximum within specification (\w+)/gi, "biggest allowed $1"],
    [/were not considered within specification/gi, "were not allowed"], [/within specification/gi, "in the allowed range"],
    [/(<[^>]+>)?within tolerance/g, "$1in the allowed range"], [/(<[^>]+>)?outside tolerance/g, "$1outside the allowed range"],
    [/that['’]s simple-interest working — each year['’]s change is worked out on the NEW value/gi, "each year you must work from the NEW amount"],
    [/that ignores the gaps between boxes/gi, "there are gaps between boxes"],
    [/that ignores the gaps/gi, "there are gaps"],
    [/you divided volume by volume/gi, "do not divide one volume by the other"],
    [/that['’]s direct proportion — the time should go the other way/gi, "check: more of one means LESS of the other"],
    [/a probability can['’]t be more than 1 — it['’]s favourable ÷ total, not total ÷ favourable/gi, "a chance cannot be more than 1. Do number you want ÷ total"],
    [/a probability is a fraction, decimal or percentage — never a ratio/gi, "write a chance as a fraction, decimal or percentage. Not as a ratio"],
    [/apply the multiplier (\d+) times \([^)]*\)/gi, "times by the multiplier $1 times"],
    [/apply each change in turn to the new amount/gi, "do one change, then do the next one on the new amount"],
    [/make the units consistent first/gi, "make the units match first"],
    [/semi-interquartile range/gi, "half of the IQR"],
    [/interquartile range/gi, "IQR"],
    [/divide the top and bottom by the same number/gi, "divide the top and the bottom by the same number"],
    [/horizontal distance/gi, "distance along"], [/vertical height/gi, "height up"],
    [/vertical ÷ horizontal/gi, "up ÷ along"],
    [/the sloping length is the hypotenuse/gi, "the sloping side is the longest side"],
    [/\bhypotenuse\b(?!\))/gi, "longest side"],
    [/\bsubtract(ed|ing)?\b/gi, (m, end) => end === "ed" ? "took away" : end === "ing" ? "taking away" : "take away"],
    [/\bmultiply\b/gi, "times"], [/\bbefore multiplying\b/gi, "before you times them"], [/\bmultiplied by\b/gi, "times"], [/\bmultiplying\b/gi, "using times"],
    [/\bcalculate\b/gi, "work out"], [/\bcalculated\b/gi, "worked out"], [/\bcalculating\b/gi, "working out"],
    [/\bdetermine\b/gi, "find"], [/\bconvert\b/gi, "change"], [/\bconverted\b/gi, "changed"], [/\bconversion\b/gi, "change"],
    [/\bnumerator\b/gi, "top number"], [/\bdenominator\b/gi, "bottom number"],
    [/the highest common factor of the top number and bottom number/gi, "the biggest number that divides into the top and the bottom"],
    [/\bapproximately\b/gi, "about"], [/\binstallments?\b/gi, m => /s$/i.test(m) ? "payments" : "payment"],
    [/\bdeductions?\b/gi, "money taken off"], [/\bthreshold\b/gi, "limit"],
    [/\bforeign currency\b/gi, "foreign money"], [/\bfavourable\b/gi, "wanted"],
    [/\bratio parts\b/gi, "numbers in the ratio"],
    // long hint steps
    [/Take away the total eaten from the number of whole items to find the amount left over/gi, "Take away what was eaten from the whole. What is left?"],
    [/Divide by the original quantity to find the amount needed for the new number of [^<.]+/gi, "Now divide by the first amount"],
    [/Work out the NI on the (middle|upper) band, using[^<]+?in the table/gi, (m, band) => `Work out the NI on the ${band} band. Use that band's percentage from the table`],
    [/Work out the total journey time using the departure time[^<]+?given in the question\./gi, "How long was the whole journey? Use the leaving and arrival times in the same time zone."],
    [/Count how many measurements were (not )?considered[^(<]+\([^)]*\)/gi, (m, not) => `Count how many are ${not ? "outside" : "between"} your smallest and biggest sizes`],
    [/The path goes all the way round, so add the width on BOTH sides/gi, "The path goes all the way round. Add its width on BOTH sides"]
  ];
  const plain = text => {
    if (!text) return text;
    let t = String(text).replace(CITE, "");
    for (const [find, swap] of WORDS) t = t.replace(find, swap);
    // a dash joins two ideas: make them two sentences
    t = t.replace(/\s+—\s+([a-z])/g, (m, c) => ". " + c.toUpperCase()).replace(/\s+—\s+/g, ". ");
    // then drop any sentence that only talks about past exam papers or marks
    t = t.split(/(?<=[.!?])\s+(?=[A-Z0-9'"])/).filter(x => !/Paper \d|\bscored\b|course report|marking instructions/i.test(x)).join(" ");
    // capital letter at the start, even inside <p>
    return t.replace(/^((?:<[^>]+>)*)([a-z])(?=[a-z]|\s+[a-z]{2})/, (m, tags, c) => tags + c.toUpperCase());
  };
  window.plainText = plain;

  /* Extra swaps for worked examples and worked solutions. Only the words change, never the numbers. */
  const WORKING = [
    [/Step (\d+) — /g, "Step $1: "],
    [/Yes — increased from/g, "Yes. It went up from"],
    [/(?:convert|change) the remaining (\S+) back/gi, "change the left-over $1 back"],
    [/Line up the decimal points, adding zeros so both numbers have the same number of decimal places/g, "Line up the decimal points. Add zeros so both numbers have the same number of digits after the point"],
    [/Box from Q1 to Q3 with a line at the median; whiskers to the lowest and highest values; drawn against a labelled scale/g, "Draw a box from Q1 to Q3. Put a line at the median. Draw lines out to the lowest and highest numbers. Put a number line underneath"],
    [/; tick each cell where/g, ". Tick each box where"], [/; each cell is/g, ". In each box write"],
    // sums done on paper
    [/using column addition, right to left, carrying where needed/gi, "in columns. Start on the right. Carry if you need to"],
    [/using column subtraction, right to left, borrowing where needed/gi, "in columns. Start on the right. Borrow if you need to"],
    [/using the lattice method, cell by cell/gi, "with a grid, one box at a time"],
    [/using bus-stop division, continuing into the decimal places/gi, "with the bus stop. Keep going after the dot"],
    [/using bus-stop division, column by column/gi, "with the bus stop, one digit at a time"],
    [/Work one column at a time to the left, adding in each carried digit/g, "Do one column at a time, moving left. Add the numbers you carried"],
    [/Add from the right, carrying as normal/g, "Add from the right. Carry as normal"],
    [/3 − 8 cannot be done, so exchange\. The tens and hundreds are 0, so start at the thousands\./g, "3 − 8 cannot be done, so borrow. The tens and hundreds are 0, so borrow from the thousands."],
    [/Exchange from the 5 tens, working along to the pence/g, "Borrow from the 5 tens. Work along to the pence"],
    [/the number you take away is bigger, so the answer is negative/g, "you are taking away a bigger number. So the answer is a minus number"],
    [/Find a common denominator:/g, "Make the bottom numbers match:"],
    [/The common denominator is/g, "The matching bottom number is"],
    [/\(add the tops only\)/g, "(add only the top numbers)"],
    [/Add down each diagonal strip, starting at the bottom right\. Carry into the next strip/g, "Add down each slanted strip. Start at the bottom right. Carry into the next strip"],
    [/Put each decimal point on the edge of the grid, between its digits/g, "Mark each decimal point on the edge of the grid"],
    [/Fill in the boxes and add along the diagonals as normal/g, "Fill in the boxes. Add along the slanted strips as normal"],
    [/Follow one point straight down and the other straight across until they meet\. Then follow the diagonal down: that is where the point goes in the answer/g, "Go down from one point and across from the other until they meet. Then go down the slant. Put the point there"],
    [/For a semi-circle's curved edge, halve this\. For a quarter circle's curved edge, divide by 4/g, "Half circle: halve this. Quarter circle: divide by 4"],
    [/moves every digit (\d) places? to the left/g, "moves every digit $1 places left"],
    [/there is a remainder after the units/g, "there is a left-over after the units"],
    [/Add zeros and keep dividing until there is no remainder/g, "Add zeros. Keep dividing until nothing is left over"],
    [/Divide until there is no remainder/g, "Divide until nothing is left over"],
    [/Write each remainder small/g, "Write each left-over small"],
    [/The remainder starts repeating, so the digits? (\S+) recurs? forever/g, "The same left-over keeps coming back. So $1 repeats for ever"],
    [/\(recurring\)/g, "(repeating)"],
    [/Whole number part: (\d+) ÷ (\d+) = (\d+) remainder, then carry on past the decimal point/g, "Whole number part: $1 ÷ $2 = $3 and some left over. Carry on after the dot"],
    [/\bDividing by ([\d,]+) moves the decimal point (\d) places? to the left/g, "To divide by $1, move the dot $2 to the left"],
    [/\bMultiplying by ([\d,]+) moves the decimal point (\d) places? to the right/g, "To times by $1, move the dot $2 to the right"],
    // rounding
    [/Look at the digit just past (.+?) to decide whether to round up or down/g, "Look at the digit just after $1. Round up or down?"],
    [/The first significant figure is the first non-zero digit\. Count (\d+) digits? from there, then look at the next digit to decide whether to round up or down/g, "Start at the first digit that is not 0. Count $1 from there. Look at the next digit. Round up or down?"],
    [/the first significant figure is the first non-zero digit\. Count the number of figures you need from there, then round using the next digit/g, "start at the first digit that is not 0. Count as many as you need. The next digit tells you to round up or not"],
    [/\(leading zeros don't count\)/g, "(zeros at the start do not count)"],
    [/so leave the (.+?) as it is/g, "so the $1 stays the same"],
    // money, deals, choices
    [/subtract the amount spent/g, "take away what was spent"],
    [/the largest amount of whole/g, "the most you can make with whole"],
    [/convert the exchangeable euros back to pounds/g, "change those euros back to pounds"],
    [/cannot be exchanged/g, "cannot be changed"], [/can be exchanged/g, "can be changed"],
    [/\bremaining\b/g, "left"],
    [/has the lower price per (\w+), so it is /g, "costs less for each $1. So it is "],
    [/offers the best value for money/g, "is the better buy"],
    [/per bannock/g, "for each bannock"],
    // time
    [/For journey time calculations:/g, "To find a journey time:"],
    [/Subtract departure time from arrival time/g, "Take the leaving time away from the arrival time"],
    [/so no conversion needed/g, "so no change is needed"],
    [/Apply time zone:/g, "Change for the time zone:"],
    [/Time still to add:/g, "Still to add:"],
    // statistics and chance
    [/Five-figure summary:/g, "The 5 numbers:"],
    [/As the (.+?) increases, the (.+?) (increases|decreases): (positive|negative) correlation/g, (m, a, b, way, kind) => `When the ${a} goes up, the ${b} goes ${way === "increases" ? "up" : "down"}. This is ${kind} correlation`],
    [/Positive correlation: sales rise as the temperature rises/g, "Positive correlation: when it is warmer, more are sold"],
    [/ruled, points above and below it, across the full range/g, "draw it with a ruler. Have crosses above and below it, from the first to the last"],
    [/Less reliable: the value is outside the range of the data\. The data only goes up to/g, "Do not trust this as much. It is past the numbers we have. They only go up to"],
    [/There is no real evidence of bias: (\S+) is close to the (\S+) (\w+) expected/g, "It looks fair: $1 is close to the $2 $3 we expect"],
    [/It is probably biased: (\S+) is far from the (\S+) (\w+) expected/g, "It is probably not fair: $1 is far from the $2 $3 we expect"],
    [/The sample must be chosen fairly from the whole group \((.+?)\) and be large/g, "Pick lots of people fairly from the whole group ($1)"],
    [/Since (.+?) &gt; (.+?), the (.+?) gives the greater chance of winning/g, "$1 is bigger than $2. So the $3 gives a better chance of winning"],
    [/each cell is/g, "in each box write"], [/tick each cell where/g, "tick each box where"],
    [/Products less than (\w+):/g, "Times answers less than $1:"],
    [/outcomes\b/g, "results"],
    // shape and measure
    [/Area of cross-section:/g, "Area of the end:"],
    [/already in its simplest form/g, "it cannot be made simpler"],
    [/meets the regulations/g, "follows the rule"],
    [/does not meet the regulations/g, "breaks the rule"],
    [/Value per degree/g, "Amount for 1°"],
    [/the proportion has increased/g, "the share has gone up"], [/the proportion has decreased/g, "the share has gone down"],
    [/\bincreased from\b/g, "gone up from"],
    [/\bMaximum =/g, "Biggest ="], [/\bMinimum =/g, "Smallest ="]
  ];
  const working = html => plain(WORKING.reduce((t, [find, swap]) => t.replace(find, swap), String(html)))
    .replace(/([.?!] )times\b/g, "$1Times");
  window.plainWorking = working;

  window.usePlainWorking = bank => {
    for (const lesson of bank.lessons) for (const section of lesson.sections)
      for (const example of section.examples) example.lines = example.lines.map(working);
    for (const topic of bank.topics) for (const level of topic.levels) for (const q of level.questions)
      for (const part of [q, ...(q.parts || [])]) if (part.sol) part.sol = part.sol.map(working);
  };

  window.usePlainFeedback = bank => {
    for (const topic of bank.topics) for (const level of topic.levels) for (const q of level.questions) {
      // a few questions came out of the app with a space code written twice ("&amp;nbsp;"), which showed as text
      q.text = q.text.replace(/&amp;nbsp;/g, "&nbsp;");
      for (const part of q.parts || [q]) {
        if (part.text) part.text = part.text.replace(/&amp;nbsp;/g, "&nbsp;");
        for (const w of part.wrong || []) w.m = plain(w.m);
        for (const s of part.steps || []) s.p = plain(s.p);
      }
    }
  };
  if (window.BANK) { window.usePlainFeedback(window.BANK); window.usePlainWorking(window.BANK); }
})();
