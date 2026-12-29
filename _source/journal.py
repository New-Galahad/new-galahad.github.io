"""Render reviewed, public-only notes. No access to game repositories or credentials."""
from datetime import date
from html import escape
from itertools import groupby
import json
import re
from xml.etree import ElementTree as ET

import archive
import platforms

SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
FIELDS = set("game date id kind title body image alt caption".split())


def prose(value):
    if not isinstance(value, str) or not value.strip() or any(ord(c) < 32 for c in value):
        raise ValueError("Provide a single line of public text")
    return escape(value)


def load(root):
    data = json.loads((root / "_source/devlog.json").read_text(encoding="utf-8"), object_pairs_hook=platforms.unique)
    return validate(root, data)


def validate(root, data):
    if set(data) != {"titles", "entries"} or not data["entries"]:
        raise ValueError("Expected titles and published entries only")
    titles, entries = data["titles"], data["entries"]
    for slug, title in titles.items():
        if not SLUG.fullmatch(slug):
            raise ValueError("Invalid game slug")
        prose(title)
    seen = set()
    for entry in entries:
        if set(entry) != FIELDS or entry["game"] not in titles:
            raise ValueError("Only public fields for listed games are allowed")
        if not SLUG.fullmatch(entry["id"]) or entry["id"] in seen:
            raise ValueError("Entry IDs must be unique, permanent slugs")
        seen.add(entry["id"])
        if date.fromisoformat(entry["date"]).isoformat() != entry["date"]:
            raise ValueError("Use YYYY-MM-DD")
        if entry["kind"] not in ("Design", "In development", "Playtest", "Released"):
            raise ValueError("Unknown stage")
        if not isinstance(entry["body"], list) or not entry["body"]:
            raise ValueError("Include a public description")
        for value in [entry["title"], *entry["body"]]:
            prose(value)
        image = entry["image"]
        if image:
            prefixes = ("/assets/devlog/", "/games/" + entry["game"] + "/art/")
            if not any(image.startswith(p) and re.fullmatch(r"[a-z0-9-]+\.(jpg|webp|png)", image[len(p):])
                       for p in prefixes) or not (root / image[1:]).is_file():
                raise ValueError("Expected an existing, local public screenshot")
            prose(entry["alt"])
            prose(entry["caption"])
        elif image != "" or entry["alt"] != "" or entry["caption"] != "":
            raise ValueError("Text-only notes use three empty image fields")
    if set(titles) != {e["game"] for e in entries}:
        raise ValueError("Each game needs a published entry")
    return titles, sorted(entries, key=lambda e: e["date"], reverse=True)


def stamp(day):
    d = date.fromisoformat(day)
    month = "January February March April May June July August September October November December".split()
    return f'<time datetime="{day}">{d.day} {month[d.month-1]} {d.year}</time>'


def target(game=""):
    return "/devlog/" + (game + "/" if game else "")


def permalink(entry):
    return target(entry["game"]) + "#note-" + entry["id"]


def card(entry, titles, first):
    game, anchor = entry["game"], "note-" + entry["id"]
    picture = more = ""
    if game == "broken-symmetry":
        more = f'<a href="{archive.BASE}{entry["date"]}/">Full day’s log →</a>'
    if entry["image"]:
        lazy = "" if first else ' loading="lazy"'
        picture = (f'<figure><a href="{entry["image"]}" aria-label="Enlarge: {prose(entry["alt"])}">'
                   f'<img src="{entry["image"]}" alt="{prose(entry["alt"])}"{lazy}></a>'
                   f'<figcaption>{prose(entry["caption"])}</figcaption></figure>')
    paragraphs = "".join(f"<p>{prose(p)}</p>" for p in entry["body"])
    return (f'<article id="{anchor}" class="note" data-game="{game}"><div class="note-copy">'
            f'<div class="byline"><a href="{target(game)}">{prose(titles[game])}</a>'
            f'<span>{prose(entry["kind"])}</span></div>'
            f'<h3><a href="{permalink(entry)}">{prose(entry["title"])}</a></h3>'
            f'{paragraphs}<div class="note-links"><a href="{permalink(entry)}">Permalink</a>{more}</div>'
            f'</div>{picture}</article>')


def pages(root, games, page, studio, star, history=None, *, content=None):
    titles, entries = content or load(root)
    listings = platforms.load(root, titles)
    if history is None:
        history = archive.read(root)
    dates = {day["date"] for day in history}
    if any(e["date"] not in dates for e in entries if e["game"] == "broken-symmetry"):
        raise ValueError("Import the public log day before featuring it")
    archive.publish(history, page, stamp)
    for game in ["", *titles]:
        title = prose(titles[game]) if game else "Development log"
        subset = [e for e in entries if not game or e["game"] == game]
        tabs = []
        for key, label in [("", "All games"), *titles.items()]:
            if key and "roblox" in listings[key] and key != game:
                continue
            current = ' aria-current="page"' if game == key else ""
            tabs.append(f'<a href="{target(key)}"{current}>{prose(label)}</a>')
        if any("roblox" in stores for stores in listings.values()):
            tabs.append('<a href="/roblox/">Roblox games →</a>')
        links = '<a href="/devlog/feed.xml">Subscribe via RSS</a>'
        if any(g["base"] == "/games/" + game for g in games):
            links = f'<a href="/games/{game}/">About the game →</a>' + links
        if game == "broken-symmetry":
            links = (f'<a href="{archive.route(history[0])}">Latest day →</a>'
                     '<a href="#highlights">Highlights</a>'
                     f'<a href="{archive.BASE}feed.xml">Game RSS</a>')
        status = (f'<p class="platform-line">{platforms.status(listings[game], titles[game])}</p>' if game else "")
        if not game:
            links = '<a href="/games/#platforms">Platforms</a>' + links
        subject = "Development log" if game else "New Galahad Studios"
        intro = (f'<div class="journal-head"><p class="eyebrow">{star} {subject}</p>'
                 f'<h1>{title}</h1>{status}<div class="journal-tools"><div class="journal-tabs">'
                 f'{"".join(tabs)}</div><div class="journal-links">{links}</div></div></div>')
        days = []
        if game == "broken-symmetry":
            days.append(archive.index(history, stamp))
            days.append('<h2 class="heading-rule" id="highlights">Highlights</h2>')
        for day, group in groupby(subset, key=lambda e: e["date"]):
            notes = "".join(card(e, titles, e is subset[0]) for e in group)
            if game == "broken-symmetry":
                days.append(f'<section><p class="highlight-date">{stamp(day)}</p>{notes}</section>')
            else:
                days.append(f'<section><h2 class="heading-rule" id="day-{day}">{stamp(day)}</h2>{notes}</section>')
        page(target(game), f"{title} · {subject}", "Gameplay pictures and development notes from " + studio + ".",
             '<div class="wrap journal">' + intro + "\n".join(days) + '</div>')
    return titles, entries, listings


def feed(titles, entries, url, studio):
    rss = ET.Element("rss", version="2.0")
    channel = ET.SubElement(rss, "channel")
    ET.SubElement(channel, "title").text = studio + " · Development log"
    ET.SubElement(channel, "link").text = url + target()
    ET.SubElement(channel, "description").text = "Gameplay pictures and notes from development."
    for e in entries:
        item = ET.SubElement(channel, "item")
        ET.SubElement(item, "title").text = titles[e["game"]] + " · " + e["title"]
        for label in ("link", "guid"):
            ET.SubElement(item, label).text = url + permalink(e)
        ET.SubElement(item, "description").text = e["date"] + " · " + e["body"][0]
    ET.indent(rss)
    return ET.tostring(rss, encoding="unicode", xml_declaration=True) + "\n"
