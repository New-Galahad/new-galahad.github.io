"""Build static HTML for GitHub Pages using only the Python standard library."""
import argparse
from html import escape
import json
from pathlib import Path
import re
from string import Template
import sys

sys.dont_write_bytecode = True
import archive
import journal
import platforms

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
    fields = {k: escape(data[k]) for k in ("name", "description", "cover_alt")}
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
    extra = '<meta name="robots" content="noindex">' if path == "/404.html" else ""
    media = ""
    if game and path == game["base"] + "/" and (game["source"] / "showcase.html").is_file():
        media = (f'<link rel="stylesheet" href="{game["art"]}/showcase.css?v=2">\n'
                 f'<script defer src="{game["art"]}/showcase.js?v=2"></script>\n')
    if path.startswith(archive.BASE):
        extra = ('<link rel="alternate" type="application/rss+xml" title="Broken Symmetry · Devlog" '
                 f'href="{archive.BASE}feed.xml">')
        share, alt = "/assets/devlog/falls.jpg", "A waterfall across a rocky valley in Broken Symmetry."
    PAGES[path] = render("page.html", body=body, footer_links=footer, canonical=URL+path,
                         title=title, description=description, share=URL+share, share_alt=alt,
                         extra=extra, media=media, version=3 if media else 2)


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
             f'<a href="/devlog/{src.name}/">Devlog {ICONS["right"]}</a>'
             f'<a href="{base}/support/">Player support {ICONS["right"]}</a>'
             f'<a href="{base}/privacy/">Privacy policy {ICONS["right"]}</a></div></div>')
    gallery = render("gallery.html", figures="\n".join(figures))
    feature = src / "showcase.html"
    if feature.is_file():
        action = render(src / "action.html")
    else:
        feature = "feature.html"
        action = f'<a class="primary" href="#game">Explore the game {ICONS["down"]}</a>'
    content = render(feature, **game, overview=render(src/"overview.html", **game), gallery=gallery)
    body = render("game.html", **game, hero_action=action, content=content, game_links=links)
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


def build(check=False):
    PAGES.clear()
    games = [read_game(d) for d in (SRC/"games").iterdir() if d.is_dir()]
    games.sort(key=lambda g: (g["order"], g["name"]))
    history = archive.read(ROOT)
    titles, entries, listings = journal.pages(ROOT, games, page, STUDIO, ICONS["star"], history)
    for game in games:
        slug = game["source"].name
        if escape(titles.get(slug, "")) != game["name"]:
            raise ValueError("List the matching game name in devlog.json for " + slug)
        game["status"] = platforms.status(listings[slug], titles[slug])
    previews = json.loads((SRC / "covers.json").read_text(encoding="utf-8"),
                          object_pairs_hook=platforms.unique)
    cards = []
    for game in games:
        slug = game["source"].name
        cards.append(render("card.html", **game, cover=game["art"] + "/cover.jpg",
                            destination=game["base"] + "/", cta="View game",
                            extra_link=f'<a href="/devlog/{slug}/">Devlog {ICONS["right"]}</a>'))
    if set(previews) != set(titles) - {g["source"].name for g in games}:
        raise ValueError("Every game needs exactly one full page or preview cover")
    for slug, info in previews.items():
        cover = f"/assets/covers/{slug}.webp"
        if not (ROOT / cover[1:]).is_file():
            raise ValueError("Missing cover for " + slug)
        cards.append(render("card.html", name=escape(titles[slug]), description=escape(info["description"]),
                            cover=cover, cover_alt=escape(info["alt"]), destination=journal.target(slug),
                            status=platforms.status(listings[slug], titles[slug]), cta="Read devlog", extra_link=""))
    catalog = '<div class="catalog" id="platforms">' + "\n".join(cards) + '</div>'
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
    outputs = {}
    for path, html in PAGES.items():
        target = ROOT / path[1:]
        if path.endswith("/"):
            target /= 'index.html'
        outputs[target] = html
    items = [f"  <url><loc>{URL}{path}</loc></url>" for path in PAGES if path.endswith("/")]
    outputs[ROOT/"sitemap.xml"] = ('<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(items) + "\n</urlset>\n")
    outputs[ROOT/"robots.txt"] = (f"User-agent: *\nDisallow: /_source/\nSitemap: {URL}/sitemap.xml\n")
    outputs[ROOT/"devlog/feed.xml"] = journal.feed(titles, entries, URL, STUDIO)
    outputs[ROOT / archive.BASE[1:] / "feed.xml"] = archive.feed(history, URL)
    obsolete = set((ROOT/"devlog").rglob("index.html")) - set(outputs)
    if obsolete:
        raise SystemExit("Review obsolete devlog pages before removing them: " +
                         ", ".join(str(p.relative_to(ROOT)) for p in sorted(obsolete)))
    if check:
        stale = [str(path.relative_to(ROOT)) for path, content in outputs.items()
                 if not path.is_file() or path.read_bytes() != content.encode("utf-8")]
        if stale:
            raise SystemExit("Rebuild stale files: " + ", ".join(stale))
    else:
        for path, content in outputs.items():
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content.encode("utf-8"))
    print(f"{'Verified' if check else 'Built'} {len(PAGES)} pages and {len(entries)} notes for {len(titles)} games")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify generated files without writing")
    build(parser.parse_args().check)
