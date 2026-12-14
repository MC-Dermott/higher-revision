#!/usr/bin/env python3
"""Past paper question, marking and data booklet images for the site, plus site/data/papers.js.
Run with N5apps' python (needs PIL and numpy; poppler on the PATH).  New year: add it to pp_data.py, then run this."""
import html, json, re, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
from PIL import Image

APPS = Path.home() / "Library/CloudStorage/OneDrive-GlowScotland/Resources/Apps"
TOOLS = APPS / ".pipeline-tools/haom_pp_booklet"
PAPERS = APPS / "Higher Apps/Past exam papers"
sys.path.insert(0, str(TOOLS))
from pp_data import BOOKLET, MI, QP, SOFTWARE, TOPICS, YEARS   # noqa: E402

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "site/papers"
DPI = 100
LINKS = json.loads((TOOLS / "data_links.json").read_text())
_pages = {}


def pdf(kind, y):
    return str(PAPERS / {"qp": f"NH_Applications-of-Mathematics_QP_{y}.pdf", "mi": f"mi_NH_Applications-of-Mathematics_mi_{y}.pdf",
                         "db": f"NH_Applications-of-Mathematics_Data-booklet_{y}.pdf"}[kind])


def words(path):
    """[(page width, page height, [(x0, y0, text)])] per page."""
    x = subprocess.run(["pdftotext", "-bbox", path, "-"], capture_output=True, text=True, check=True).stdout
    out = []
    for m in re.finditer(r'<page width="([\d.]+)" height="([\d.]+)">(.*?)</page>', x, re.S):
        out.append((float(m[1]), float(m[2]), [(float(a), float(b), html.unescape(t)) for a, b, t in
                    re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)"[^>]*>(.*?)</word>', m[3])]))
    return out


def page(path, pg):
    if (path, pg) not in _pages:
        d = tempfile.mkdtemp()
        subprocess.run(["pdftoppm", "-r", str(DPI), "-f", str(pg), "-l", str(pg), "-gray", "-png", path, d + "/p"], check=True)
        _pages[(path, pg)] = np.array(Image.open(next(Path(d).iterdir())).convert("L"))
    return _pages[(path, pg)]


def squeeze(a, gap):
    ink = (a < 200).sum(axis=1) > 0
    keep, blank = [], 0
    for i, dark in enumerate(ink):
        blank = 0 if dark else blank + 1
        if blank <= gap:
            keep.append(i)
    a = a[keep]
    rows, cols = np.where((a < 200).any(axis=1))[0], np.where((a < 200).any(axis=0))[0]
    if not len(rows):
        return None
    return a[max(rows[0] - 8, 0):rows[-1] + 9, max(cols[0] - 10, 0):cols[-1] + 11]


def save(a, name):
    Image.fromarray(a).save(OUT / name, "WEBP", quality=72, method=6)
    return {"src": "papers/" + name, "w": int(a.shape[1]), "h": int(a.shape[0])}


def furniture(w):
    """Top and bottom limits of the page's own content, as fractions of its height."""
    W, H, ws = w
    top, bottom = 0.0, 0.935
    for x, y, t in ws:
        if t in ("Looking", "scotpapers.com") or t.startswith("*X") or (t == "page" and y / H > 0.85):
            if y / H > 0.6:
                bottom = min(bottom, y / H - 0.008)
    return top + 0.042, bottom


def qp_image(y, pg, info):
    W, H, ws = info
    a = page(pdf("qp", y), pg).copy()
    top, bottom = furniture(info)
    h, w = a.shape
    return squeeze(a[int(h * top):int(h * bottom), int(w * 0.05):int(w * 0.896)], 28)


def parts_of(y, qp_words, pages, n):
    """[[part label, marks]] read from the mark numbers printed down the right of the question."""
    found, label, sub = [], "", ""
    for pg in pages:
        W, H, ws = qp_words[pg - 1]
        items = sorted(((yy, x, t) for x, yy, t in ws if yy / H < 0.9), key=lambda i: (round(i[0] / 6), i[1]))
        for yy, x, t in items:
            if x / W < 0.23 and re.fullmatch(r"\([a-h]\)", t):
                if t[1] != label:
                    label, sub = t[1], ""
            elif x / W < 0.25 and re.fullmatch(r"\((i|ii|iii|iv)\)", t):
                sub = t[1:-1]
            elif re.fullmatch(r"[1-9]", t) and 0.80 < x / W < 0.895:
                name = label + (f" ({sub})" if sub else "")
                found.append([name, int(t)])
    return found


# part letters the page layout hides from parts_of(), checked against the question pages
NAMES = {
    "2022-5": "a (i), a (ii), b, c (i), c (ii)", "2022-7": "a (i), a (ii), b (i), b (ii), c, d",
    "2023-5": "a, b (i), b (ii), c (i), c (ii), d", "2023-8": "a, b (i), b (ii), c, d",
    "2023-10": "a (i), a (ii), b (i), b (ii), c", "2023-11": "a (i), a (ii), b, c (i), c (ii)",
    "2024-6": "a (i), a (ii), b, c (i), c (ii), c (iii)", "2024-9": "a, b (i), b (ii), c (i), c (ii)",
    "2025-5": "a (i), a (ii), a (iii), b", "2025-9": "a, b (i), b (ii), b (iii), c", "2025-10": "a, b (i), b (ii), c",
    "2026-3": "a, b (i), b (ii), c, d", "2026-5": "a (i), a (ii), b (i), b (ii), b (iii), c",
    "2026-7": "a (i), a (ii), b", "2026-9": "a (i), a (ii), a (iii), b (i), b (ii), c",
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob("*.webp"):
        f.unlink()
    questions, booklets = {}, {}
    for y in YEARS:
        qw, mw = words(pdf("qp", y)), words(pdf("mi", y))
        for n in sorted(QP[y]):
            codes = [name for _, rows in TOPICS for name, by in rows
                     if any(re.match(rf"{n}(?!\d)", s) for s in by.get(y, []))]
            e = {"year": y, "paper": 1, "n": n, "codes": codes, "qp": [], "mi": [], "parts": parts_of(y, qw, QP[y][n], n)}
            for pg in QP[y][n]:
                a = qp_image(y, pg, qw[pg - 1])
                if a is not None:
                    e["qp"].append(save(a, f"qp-{y}-{n:02d}-{len(e['qp'])}.webp"))
            for pg in MI[y][n]:
                top, bottom = furniture(mw[pg - 1])
                a = page(pdf("mi", y), pg)
                h, w = a.shape
                a = squeeze(a[int(h * top):int(h * bottom), int(w * 0.03):int(w * 0.97)], 30)
                if a is not None:
                    e["mi"].append(save(a, f"mi-{y}-{n:02d}-{len(e['mi'])}.webp"))
            if f"{y}-{n}" in NAMES:
                names = NAMES[f"{y}-{n}"].split(", ")
                assert len(names) == len(e["parts"]), (y, n, e["parts"])
                e["parts"] = [[name, m] for name, (_, m) in zip(names, e["parts"])]
            e["booklet"] = n in BOOKLET[y]
            e["software"] = n in SOFTWARE[y]
            e["files"] = LINKS.get(f"{y}-{n}", [])
            questions[f"{y}-1-{n}"] = e
        booklets[y] = []
        for pg, info in enumerate(words(pdf("db", y)), 1):
            a = squeeze(page(pdf("db", y), pg)[:int(page(pdf("db", y), pg).shape[0] * furniture(info)[1])], 40)
            if a is not None and info[2]:
                booklets[y].append(save(a, f"db-{y}-{pg}.webp"))
        total = sum(m for k, q in questions.items() if q["year"] == y for _, m in q["parts"])
        print(y, "total marks", total, "booklet pages", len(booklets[y]), flush=True)
        for n in sorted(QP[y]):
            print("  Q%d" % n, questions[f"{y}-1-{n}"]["parts"])
    groups = [{"unit": u, "topics": [{"name": t, "codes": [t]} for t, _ in rows]} for u, rows in TOPICS]
    data = {"groups": groups, "questions": questions, "booklets": booklets}
    (HERE.parent / "site/data/papers.js").write_text("window.PAPERS = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")


main()
