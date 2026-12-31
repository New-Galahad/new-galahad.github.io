"""Build static HTML for GitHub Pages using only the Python standard library."""
import argparse
from functools import partial
from html import escape
import json
from pathlib import Path
import re
from string import Template
import sys

sys.dont_write_bytecode = True
import archive
import discovery
import journal
import platforms
import media as responsive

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
    return dict(**fields, base=base, art=art, source=directory, shots=shots, order=data['order'],
                headline=escape(data.get('headline', '')), trailer=data.get('trailer'), play_modes=data.get('play_modes', []))


def page(index, path, title, description, body, game=None, *, cover=None):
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
    if path == "/roblox/":
        media = '<link rel="stylesheet" href="/assets/collections.css?v=1">\n'
    if cover:
        share, alt = cover["cover"], cover["cover_alt"]
    if game and path == game["base"] + "/" and (game["source"] / "showcase.html").is_file():
        media = (f'<link rel="stylesheet" href="{game["art"]}/showcase.css?v=2">\n'
                 f'<script defer src="{game["art"]}/showcase.js?v=3"></script>\n')
    if path.startswith(archive.BASE):
        extra = ('<link rel="alternate" type="application/rss+xml" title="Broken Symmetry · Devlog" '
                 f'href="{archive.BASE}feed.xml">')
        share, alt = "/assets/devlog/falls.jpg", "A waterfall across a rocky valley in Broken Symmetry."
    description, share, alt, hints, structured = index.describe(path, title, description, share, alt, body)
    if hints:
        extra += "\n" + hints
    # Keep the strict, local-only policy on privacy pages and unknown URLs.
    analytics = path != "/404.html" and not path.endswith("/privacy/")
    policy = ("script-src 'self' https://www.googletagmanager.com; "
              "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com "
              "https://*.googletagmanager.com; "
              "img-src 'self' https://*.google-analytics.com https://*.googletagmanager.com"
              if analytics else "connect-src 'none'")
    PAGES[path] = render("page.html", policy=policy, measure="yes" if analytics else "no",
                         body=body, footer_links=footer, canonical=URL+path,
                         title=title, description=description, share=URL+share, share_alt=alt,
                         extra=extra, media=media, structured=structured,
                         social_type="article" if path.startswith(archive.BASE) and path != archive.BASE else "website",
                         roblox_current=' aria-current="page"' if path == "/roblox/" else "")


def article(title, body, game=None):
    label = (f'<a href="{game["base"]}/">{game["name"]}</a>' if game else STUDIO)
    return (f'<article class="paper"><p class="eyebrow">{ICONS["star"]} {label}</p>'
            f'<h1>{title}</h1>\n{body}</article>')


def game_pages(game, page):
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
    headline = game.get("headline") or f"{name} · {STUDIO}"
    page(base+"/", headline, game["description"], body, game)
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


def roblox_collection(cards, listings, titles, entries, page):
    selected = [slug for slug in cards if "roblox" in listings[slug]]
    selected.sort(key=lambda slug: listings[slug]["roblox"]["state"] != "live")
    features = []
    for slug in selected:
        card = cards[slug]
        row = listings[slug]["roblox"]
        live = row["state"] == "live"
        features.append(render("roblox.html", slug=slug, **card,
                               store=' data-store="roblox"' if live else "",
                               label="Available now" if live else "In development",
                               href=escape(row["url"]) if live else journal.target(slug),
                               action="Play on Roblox" if live else "Read the devlog",
                               arrow=ICONS["out" if live else "right"],
                               more=f'<a href="{journal.target(slug)}">Devlog</a>' if live else ""))
    latest = next((e for e in entries if e["game"] in selected), None)
    notes = ""
    if latest:
        notes = ('<section class="lab-news"><h2 class="heading-rule">Latest from the lab</h2>'
                 + journal.card(latest, titles, True) + '</section>')
    else:
        features.append('<p>We have no Roblox games to show just yet. Explore our other games in the meantime.</p>')
    body = ('<div class="wrap collection lab"><div class="collection-head">'
            '<h1 class="heading-rule">Roblox games</h1>'
            f'<a href="/games/">Other games {ICONS["right"]}</a></div>'
            + "".join(features) + notes + '</div>')
    page("/roblox/", f"Roblox games · {STUDIO}",
         "Explore Roblox games from New Galahad Studios and follow the latest news from the lab.",
         body, cover=cards[selected[0]] if selected else None)


def build(check=False):
    PAGES.clear()
    games = [read_game(d) for d in (SRC/"games").iterdir() if d.is_dir()]
    games.sort(key=lambda g: (g["order"], g["name"]))
    history = archive.read(ROOT)
    titles, entries = journal.load(ROOT)
    render_page = partial(page, discovery.Index(URL, STUDIO, games, titles, entries, history))
    titles, entries, listings = journal.pages(ROOT, games, render_page, STUDIO, ICONS["star"], history,
                                              content=(titles, entries))
    for game in games:
        slug = game["source"].name
        if escape(titles.get(slug, "")) != game["name"]:
            raise ValueError("List the matching game name in devlog.json for " + slug)
        game["status"] = platforms.status(listings[slug], titles[slug])
    previews = json.loads((SRC / "covers.json").read_text(encoding="utf-8"),
                          object_pairs_hook=platforms.unique)
    cards = {}
    for game in games:
        slug = game["source"].name
        cards[slug] = dict(**game, cover=game["art"] + "/cover.jpg", cover_caption="",
                           destination=game["base"] + "/", cta="View game",
                           extra_link=f'<a href="/devlog/{slug}/">Devlog {ICONS["right"]}</a>')
    if set(previews) != set(titles) - {g["source"].name for g in games}:
        raise ValueError("Every game needs exactly one full page or preview cover")
    for slug, info in previews.items():
        covers = [f"/assets/covers/{slug}.{ext}" for ext in ("webp", "png")
                  if (ROOT / "assets/covers" / f"{slug}.{ext}").is_file()]
        if len(covers) != 1:
            raise ValueError("Expected exactly one cover for " + slug)
        caption = escape(info.get("caption", ""))
        cards[slug] = dict(name=escape(titles[slug]), description=escape(info["description"]),
                           cover_caption=f'<div class="byline"><span>{caption}</span></div>' if caption else "",
                           cover=covers[0], cover_alt=escape(info["alt"]), destination=journal.target(slug),
                           status=platforms.status(listings[slug], titles[slug]), cta="Read devlog", extra_link="")
    def catalog(heading):
        entries = (render("card.html", slug=slug, heading=heading, **card)
                   for slug, card in cards.items() if "roblox" not in listings[slug])
        return '<div class="catalog" id="platforms">' + "\n".join(entries) + '</div>'

    render_page("/", f"{STUDIO} · Independent game studio",
         "Discover independent games from New Galahad Studios. Restore a desert, build a village or haunt a house. Watch gameplay and follow development.",
         render("home.html", catalog=catalog("h3")))
    render_page("/games/", f"Our games · {STUDIO}", "Explore Make the Desert Green, Broken Symmetry, Fill the Grand Canyon, Unsettled and The Arcane Physician. See gameplay, development notes and planned platforms.",
         '<section class="wrap collection"><h1 class="heading-rule">Our games</h1>'+catalog('h2')+'</section>')
    roblox_collection(cards, listings, titles, entries, render_page)
    render_page("/support/", f"Player support · {STUDIO}", "Find help for New Galahad Studios games, including controls, accessibility, local saves and co-op. Contact the studio to report a problem.",
         article("Player support", render("support.html", help_links=directory_links(games, "support"))))
    render_page("/studio/privacy/", f"Website privacy · {STUDIO}",
         "How New Galahad Studios handles visits to this website and email enquiries.",
         article("Website privacy", render("website.html", policies=directory_links(games, "privacy"))))
    for game in games:
        game_pages(game, render_page)
    render_page("/404.html", f"Page not found · {STUDIO}", "This page could not be found.",
         article("Page not found", '<p>Visit <a href="/games/">our games</a> or '
                 '<a href="/support/">player support</a>.</p>'))
    images = responsive.variants()
    outputs = {}
    for path, html in PAGES.items():
        target = ROOT / path[1:]
        if path.endswith("/"):
            target /= 'index.html'
        outputs[target] = responsive.optimize(html, path, images)
    outputs[ROOT/"sitemap.xml"] = discovery.sitemap(URL, PAGES)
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
