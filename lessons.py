"""Turn a topic's NOTES markdown (from N5apps) into lesson parts for the Learn section."""
import re

# "**Example:** ...", "**Worksheet example:** ...", "*Example 2:* ..."
EXAMPLE = re.compile(r"^\*{1,2}(?:Worksheet |Worked )?[Ee]xample\b(?!s)")
TIME_BAR = re.compile(r"^\[\[time_bar (\d\d):(\d\d)-(\d\d):(\d\d) (\w+)(?: \| ([^|\]]*))?(?: \| ([^|\]]*))?\]\]$")


def unwrap(text):
    """Join hard-wrapped lines onto the line above, so md() sees whole paragraphs and bullets."""
    out = []
    starts = re.compile(r"\s*([-•]\s|\d+\.\s|\||#|⚠|\[\[|```)|\*{1,2}[^*]*[Ee]xample")
    fenced = False
    for line in text.split("\n"):
        if line.strip().startswith("```"):
            fenced = not fenced
        elif (not fenced and out and line.strip() and out[-1].strip() and not starts.match(line)
              and not out[-1].lstrip().startswith(("|", "#", "[[", "```"))
              and not re.fullmatch(r"\*\*[^*]+\*\*:?", out[-1].strip())):
            out[-1] = out[-1].rstrip() + " " + line.strip()
            continue
        out.append(line)
    return out


def time_bar(m, esc):
    start, end = int(m[1]) * 60 + int(m[2]), int(m[3]) * 60 + int(m[4])
    if end <= start:
        end += 1440
    first, last = (start // 60 + 1) * 60, (end // 60) * 60
    points = [start] + [p for p in (first, last) if start < p < end] + [end]
    points = sorted(set(points))
    clock = lambda t: f"{t // 60 % 24:02d}:{t % 60:02d}"
    cells = "".join(f'<span class="tb-time">{clock(a)}</span><span class="tb-gap" style="flex:{max(b - a, 40)}"></span>'
                    for a, b in zip(points, points[1:]))
    cells += f'<span class="tb-time">{clock(points[-1])}</span>'
    labels = f"<span>{esc(m[6] or '')}</span><span>{esc(m[7] or '')}</span>"
    return f'<div class="timebar"><div class="tb-row">{cells}</div><div class="tb-labels">{labels}</div></div>'


def parse(notes, md, esc):
    """{"teach": html, "examples": [{"intro": html, "lines": [html]}], "warnings": [html]}"""
    teach, examples, warnings = [], [], []
    current = None                      # lines of the example being collected

    def flush():
        nonlocal current
        if current is None:
            return
        intro, steps = [], []
        for line in current:
            bar = TIME_BAR.match(line.strip())
            if bar:
                intro.append(("html", time_bar(bar, esc)))
            elif re.match(r"\s*([-•]|\d+\.)\s", line):
                steps.append(re.sub(r"^\s*([-•]|\d+\.)\s+", "", line))
            elif steps and line.strip():
                steps.append(line.strip())
            else:
                intro.append(("md", line))
        html, buffer = "", []
        for kind, value in intro + [("end", "")]:
            if kind == "md":
                buffer.append(value)
                continue
            html += md("\n".join(buffer)) + value
            buffer = []
        examples.append({"intro": html, "lines": [md(s) for s in steps]})
        current = None

    for line in unwrap(notes.strip()):
        s = line.strip()
        if s.startswith("⚠"):
            flush()
            warnings.append(md(s.lstrip("⚠️ ")))
        elif EXAMPLE.match(s):
            flush()
            current = [s]
        elif current is not None:
            current.append(line)
        else:
            teach.append(line)
    flush()
    return {"teach": md("\n".join(teach)), "examples": examples, "warnings": warnings}


def lesson(level_notes, md, esc):
    """level_notes: [(level name, notes markdown)]. Skills sharing notes share one part."""
    groups = {}
    for level, notes in level_notes:
        if notes.strip():
            groups.setdefault(notes, []).append(level)
    return [{"skills": levels, **parse(notes, md, esc)} for notes, levels in groups.items()]
