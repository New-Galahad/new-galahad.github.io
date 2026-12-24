"""Build static HTML for GitHub Pages using only the Python standard library."""
from html import escape
import json
from pathlib import Path
import re
from string import Template

SRC = Path(__file__).resolve().parent
ROOT = SRC.parent
URL = "https://" + (ROOT / "CNAME").read_text().strip()
EMAIL = "new.galahad.studio@gmail.com"
STUDIO = "New Galahad Studios"
PAGES = {}


def icon(path):
    return ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
            'stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'
            f'<path d="{path}"/></svg>')


ICONS = dict(
    right=icon("M4 12h16m-7-7 7 7-7 7"), down=icon("M12 3v17m-7-7 7 7 7-7"),
    out=icon("M5 19 19 5M5 5h14v14"),
    star=icon("M12 2Q12 12 22 12Q12 12 12 22Q12 12 2 12Q12 12 12 2Z"),
    sun=icon("M1 18h22M6 18a6 6 0 0 1 12 0M12 3v5M2 8l3.5 3.5M22 8l-3.5 3.5M7 21h10"),
)


def render(template, **values):
    return Template((SRC / template).read_text(encoding="utf-8")).substitute(
        **ICONS, email=EMAIL, **values)


def read_game(directory):
    slug = directory.name
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug):
        raise ValueError(f"Use a permanent lowercase slug for {slug}")
    data = json.loads((directory / "game.json").read_text(encoding="utf-8"))
    base = f"/games/{slug}"
    art = base + "/art"
    shots = data['screenshots']
    if not shots:
        raise ValueError(f"Provide gameplay screenshots for {slug}")
    required = ["title.png", "hero.webp", "hero-mobile.webp", "cover.jpg"]
    for filename in required + [s["file"] for s in shots]:
        if Path(filename).name != filename or not (ROOT / art[1:] / filename).is_file():
            raise ValueError(f"Missing artwork in {art}: {filename}")
    fields = {k: escape(data[k]) for k in ("name", "description", "status", "cover_alt")}
    return dict(**fields, base=base, art=art, source=directory, shots=shots, order=data['order'])


def page(path, title, description, body, game=None):
    footer = '<a href="/support/">Player support</a><a href="/studio/privacy/">Website privacy</a>'
    share, alt = "/assets/studio.jpg", "A green knight looks towards a hilltop castle."
    if game:
        base = game["base"]
        # The game overview already has a dedicated support and privacy row.
        footer = '<a href="/studio/privacy/">Website privacy</a>'
        if path != base + "/":
            footer = (f'<a href="{base}/support/">Game support</a>'
                      f'<a href="{base}/privacy/">Game privacy</a>') + footer
        share, alt = game["art"] + "/cover.jpg", game["cover_alt"]
    PAGES[path] = render("page.html", body=body, footer_links=footer, canonical=URL+path,
                         title=title, description=description, share=URL+share, share_alt=alt,
                         extra='<meta name="robots" content="noindex">' if path=="/404.html" else "")


def article(title, body, game=None):
    label = (f'<a href="{game["base"]}/">{game["name"]}</a>' if game else STUDIO)
    return (f'<article class="paper"><p class="eyebrow">{ICONS["star"]} {label}</p>'
            f'<h1>{title}</h1>\n{body}</article>')


def game_pages(game):
    name, base, src = game['name'], game['base'], game['source']
    figures = []
    for i, shot in enumerate(game['shots']):
        lazy = ' loading="lazy"' if i else ''
        figures.append(f'<figure><img src="{game["art"]}/{escape(shot["file"])}" '
                       f'alt="{escape(shot["alt"])}" width="1520" height="855"{lazy}>'
                       f'<figcaption>{escape(shot["caption"])}</figcaption></figure>')
    links = (f'<div class="game-links"><div class="wrap"><a href="/games/">All games</a>'
             f'<a href="{base}/support/">Player support {ICONS["right"]}</a>'
             f'<a href="{base}/privacy/">Privacy policy {ICONS["right"]}</a></div></div>')
    body = render("game.html", **game, overview=render(src/"overview.html", **game),
                  figures="\n".join(figures), game_links=links)
    page(base+"/", f"{name} · {STUDIO}", game["description"], body, game)
    for slug, heading, description in [
        ("support", "Player support", f"Get help with {name} and contact {STUDIO}."),
        ("privacy", "Privacy policy", f"Read how {name} handles data and how to request deletion."),
    ]:
        content = render(src/f"{slug}.html", **game)
        page(f"{base}/{slug}/", f"{heading} · {name} · {STUDIO}", description,
             article(heading, content, game), game)


def directory_links(games, destination):
    rows = []
    for g in games:
        path = f'{g["base"]}/{destination}/'
        rows.append(f'<li><a href="{path}"><img src="{g["art"]}/cover.jpg" width="120" '
                    f'height="63" alt=""><span>{g["name"]}<small>'
                    f'{"Privacy policy" if destination=="privacy" else "Player support"}'
                    f'</small></span>{ICONS["right"]}</a></li>')
    return '<ul class="directory">' + "\n".join(rows) + '</ul>'


def build():
    games = [read_game(d) for d in (SRC/"games").iterdir() if d.is_dir()]
    games.sort(key=lambda g: (g["order"], g["name"]))
    cards = "\n".join(render("card.html", **game) for game in games)
    catalog = f'<div class="catalog">{cards}</div>'
    page("/", f"{STUDIO} · Independent game studio",
         "Explore our games, find player support and get in touch with New Galahad Studios.",
         render("home.html", catalog=catalog))
    page("/games/", f"Our games · {STUDIO}", "Explore all games by New Galahad Studios.",
         '<section class="wrap collection"><h1 class="heading-rule">Our games</h1>'+catalog+'</section>')
    page("/support/", f"Player support · {STUDIO}", "Find help for your game or email the studio.",
         article("Player support", render("support.html", help_links=directory_links(games, "support"))))
    page("/studio/privacy/", f"Website privacy · {STUDIO}",
         "How New Galahad Studios handles visits to this website and email enquiries.",
         article("Website privacy", render("website.html", policies=directory_links(games, "privacy"))))
    for game in games:
        game_pages(game)
    page("/404.html", f"Page not found · {STUDIO}", "This page could not be found.",
         article("Page not found", '<p>Visit <a href="/games/">our games</a> or '
                 '<a href="/support/">player support</a>.</p>'))
    for path, html in PAGES.items():
        target = ROOT / path[1:]
        if path.endswith("/"):
            target /= 'index.html'
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(html, encoding="utf-8")
    items = [f"  <url><loc>{URL}{path}</loc></url>" for path in PAGES if path.endswith("/")]
    (ROOT/"sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(items) + "\n</urlset>\n", encoding="utf-8")
    (ROOT/"robots.txt").write_text(f"User-agent: *\nDisallow: /_source/\nSitemap: {URL}/sitemap.xml\n")
    print(f"Built {len(PAGES)} pages for {len(games)} game(s)")


if __name__ == "__main__":
    build()
