"""Refresh the independently readable, checked-in writing pages (Python 3 + Pandoc)."""
import hashlib
import html
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "writing-source"
OUT = ROOT / "client/public/writing"
ORIGIN = "https://aneeshkrishna.dev"


def h(value):
    return html.escape(value, quote=True)


def shell(title, description, path, content, stylesheet, controls, article=False):
    url = ORIGIN + path
    og_type = "article" if article else "website"
    back = '<span class="breadcrumbs"><a href="/">Aneesh Krishna</a><span aria-hidden="true">/</span><a href="/writing/">All notes</a></span>' if article else '<a href="/">← Aneesh Krishna</a>'
    preload = '<link rel="preload" href="/writing/fonts/newsreader.woff2" as="font" type="font/woff2" crossorigin>\n' if article else ""
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{h(title)} | Aneesh Krishna</title>
<meta name="description" content="{h(description)}">
<link rel="canonical" href="{h(url)}">
<link rel="icon" href="/favicon-press.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon-press.png">
<script src="/theme.js?v=2"></script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="/portfolio-palette.css">
{preload}<link rel="stylesheet" href="/writing/{stylesheet}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&amp;family=Instrument+Serif:ital@0;1&amp;family=Inter:wght@400;500;600&amp;display=swap">
<script src="/writing-prefetch.js" defer></script>
<script src="/writing/{controls}" defer></script>
<meta property="og:type" content="{og_type}">
<meta property="og:title" content="{h(title)}">
<meta property="og:description" content="{h(description)}">
<meta property="og:url" content="{h(url)}">
</head>
<body>
<a href="#main" class="skip">Skip to content</a>
<div class="wrap">
<nav class="site-nav" aria-label="Primary">{back}<div class="nav-tools"><button type="button" data-theme-toggle hidden><svg width="16" height="16" aria-hidden="true"><use href="/theme-icons.svg#sun"></use></svg></button></div></nav>
{content}
</div>
</body>
</html>
"""


def external_link(match):
    url = urlsplit(html.unescape(match[1]))
    if (url.scheme in {"http", "https"} or url.netloc) and url.hostname != urlsplit(ORIGIN).hostname:
        return match[0] + ' target="_blank" rel="noopener noreferrer"'
    return match[0]


def neighbor(essays, i, direction, arrow):
    essay = essays[i]
    numbered = f'{i + 1:02d} {h(essay["project"])}'
    label = f'{arrow} {numbered}' if direction == "Previous" else f'{numbered} {arrow}'
    rel = "prev" if direction == "Previous" else "next"
    return (
        f'<a href="/writing/{h(essay["slug"])}/" rel="{rel}">'
        f'<span class="neighbor-label">{direction}</span><span>{label}</span></a>'
    )


def inline_diagram(match):
    name = match[1]
    svg = (SOURCE / "diagrams" / name).read_text(encoding="utf-8").strip()
    assert svg.startswith("<svg") and svg.endswith("</svg>"), f"Invalid diagram: {name}"
    return svg


def build():
    stylesheet_bytes = (OUT / "essays.css").read_bytes()
    stylesheet = f"essays-{hashlib.sha256(stylesheet_bytes).hexdigest()[:8]}.css"
    (OUT / stylesheet).write_bytes(stylesheet_bytes)
    controls_bytes = (OUT / "controls.js").read_bytes()
    controls = f"controls-{hashlib.sha256(controls_bytes).hexdigest()[:8]}.js"
    (OUT / controls).write_bytes(controls_bytes)
    essays = json.loads((SOURCE / "essays.json").read_text(encoding="utf-8"))
    entries = []
    for index, essay in enumerate(essays, 1):
        slug, project = essay["slug"], essay["project"]
        source = (SOURCE / f"{slug}.md").read_text(encoding="utf-8").strip()
        headline, deck, body = re.split(r"\n\s*\n", source, maxsplit=2)
        assert headline.startswith("# "), f"Missing headline: {slug}"
        title = headline[2:]
        description = deck.strip("*_")
        rendered = subprocess.run(
            ["pandoc", "--from=markdown-raw_html", "--to=html5", "--no-highlight", "--wrap=none"],
            input=body + "\n",
            capture_output=True,
            text=True,
            check=True,
        ).stdout
        rendered = rendered.replace("<table>", '<div class="table-wrap" tabindex="0" role="region" aria-label="Table"><table>').replace("</table>", "</table></div>")
        # Only in-repository, intentionally named technical diagrams are inlined.
        rendered = re.sub(r'<img src="diagrams/(planck-btype\.svg|stratum-journal\.svg)" alt="[^"]*"\s*/?>',
                          inline_diagram, rendered)
        rendered = rendered.replace("<img ", '<img loading="lazy" decoding="async" ')
        rendered = re.sub(r'<a href="([^"]+)"', external_link, rendered)
        path = f"/writing/{slug}/"
        prev = neighbor(essays, index - 2, "Previous", "←") if index > 1 else ""
        following = neighbor(essays, index, "Next", "→") if index < len(essays) else ""
        case = essay.get("repo", slug)
        content = f"""<main id="main"><article>
<header class="mast">
<h1>{h(title)}</h1>
<p class="dek">{h(description)}</p>
<div class="meta"><a href="https://github.com/Aneesh495/{h(case)}" target="_blank" rel="noopener noreferrer">Source on GitHub ↗</a></div>
</header>
<div class="prose">
{rendered}</div>
</article></main>
<footer class="foot"><nav class="essay-neighbors" aria-label="Adjacent essays">{prev}{following}</nav></footer>"""
        target = OUT / slug / "index.html"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(shell(title, description, path, content, stylesheet, controls, article=True), encoding="utf-8")
        entries.append(f'<li><a href="{path}"><span class="slot">{index:02d}</span><span><span class="eyebrow">{h(project)} · {h(essay["field"])}</span><span class="row-title">{h(title)}</span><span class="summary">{h(description)}</span></span><span class="arrow" aria-hidden="true">→</span></a></li>')
    description = "Six essays on the engineering inside my projects."
    rows = "\n".join(entries)
    index = f"""<main id="main">
<header class="mast">
<h1>Engineering notes</h1>
<p class="dek">{description}</p>
</header>
<ol class="essay-list">
{rows}
</ol>
</main>
<footer class="foot index-foot"><a href="/#projects">← Projects</a></footer>"""
    (OUT / "index.html").write_text(shell("Engineering notes", description, "/writing/", index, stylesheet, controls), encoding="utf-8")


if __name__ == "__main__":
    build()
