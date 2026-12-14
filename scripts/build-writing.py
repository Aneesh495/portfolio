"""Refresh the independently readable, checked-in writing pages (Python 3 + Pandoc)."""
import html
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "writing-source"
OUT = ROOT / "client/public/writing"
ORIGIN = "https://aneeshkrishna.dev"


def h(value):
    return html.escape(value, quote=True)


def shell(title, description, path, content, article=False):
    url = ORIGIN + path
    og_type = "article" if article else "website"
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{h(title)} | Aneesh Krishna</title>
<meta name="description" content="{h(description)}">
<link rel="canonical" href="{h(url)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/writing/essays.css">
<meta property="og:type" content="{og_type}">
<meta property="og:title" content="{h(title)}">
<meta property="og:description" content="{h(description)}">
<meta property="og:url" content="{h(url)}">
</head>
<body>
<a href="#main" class="skip">Skip to content</a>
<div class="wrap">
<nav class="site-nav" aria-label="Primary"><a href="/">← Aneesh Krishna</a><a href="/writing/">All essays</a></nav>
{content}
</div>
</body>
</html>
"""


def build():
    essays = json.loads((SOURCE / "essays.json").read_text(encoding="utf-8"))
    entries = []
    for index, essay in enumerate(essays, 1):
        slug, project = essay["slug"], essay["project"]
        source = (SOURCE / f"{slug}.md").read_text(encoding="utf-8").strip()
        headline, deck, body = re.split(r"\n\s*\n", source, maxsplit=2)
        assert headline.startswith("# "), f"Missing headline: {slug}"
        title = headline[2:]
        description = deck.strip("*_")
        minutes = round(len(body.split()) / 220)
        rendered = subprocess.run(
            ["pandoc", "--from=markdown-raw_html", "--to=html5", "--no-highlight", "--wrap=none"],
            input=body + "\n",
            capture_output=True,
            text=True,
            check=True,
        ).stdout
        rendered = rendered.replace("<table>", '<div class="table-wrap" tabindex="0" role="region" aria-label="Table"><table>').replace("</table>", "</table></div>")
        path = f"/writing/{slug}/"
        case = essay.get("repo", slug)
        content = f"""<main id="main"><article>
<header class="mast">
<div class="eyebrow">{h(project)} / {h(essay["field"])}</div>
<h1>{h(title)}</h1>
<p class="dek">{h(description)}</p>
<div class="meta"><span>Aneesh Krishna</span><span>{minutes} min read</span><a href="https://github.com/Aneesh495/{h(case)}">Source on GitHub ↗</a></div>
</header>
<div class="prose">
{rendered}</div>
</article></main>
<footer class="foot"><a href="/writing/">← All engineering essays</a></footer>"""
        target = OUT / slug / "index.html"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(shell(title, description, path, content, article=True), encoding="utf-8")
        entries.append(f'<li><a href="{path}"><span class="slot">{index:02d}</span><span><span class="eyebrow">{h(project)}</span><span class="row-title">{h(title)}</span><span class="summary">{h(description)}</span></span><span class="arrow" aria-hidden="true">↗</span></a></li>')
    description = "Six engineering essays on the parts of my projects worth taking apart."
    rows = "\n".join(entries)
    index = f"""<main id="main">
<header class="mast">
<div class="eyebrow">Selected work / 01–06</div>
<h1>Engineering notes</h1>
<p class="dek">{description}</p>
</header>
<ol class="essay-list">
{rows}
</ol>
</main>
<footer class="foot"><a href="/#projects">← Selected projects</a></footer>"""
    (OUT / "index.html").write_text(shell("Engineering notes", description, "/writing/", index), encoding="utf-8")


if __name__ == "__main__":
    build()
