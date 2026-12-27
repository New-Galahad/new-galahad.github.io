"""A local archive of the approved public Broken Symmetry log."""
from html import escape
import json
from xml.etree import ElementTree as ET

import import_log
import platforms

BASE = "/devlog/broken-symmetry/"
IMAGES = "/assets/broken-symmetry/"
SOURCE = "https://mackiedrew.github.io/broken-symmetry-site/log.html"


def read(root):
    data = import_log.validate(json.loads((root / "_source/broken-symmetry.json").read_text(
        encoding="utf-8"), object_pairs_hook=platforms.unique))
    files = {photo["file"] for day in data["days"] for photo in day["pictures"]}
    folder = root / IMAGES[1:]
    if folder.is_symlink() or not folder.is_dir():
        raise ValueError("Missing public log pictures")
    for filename in files:
        path = folder / filename
        if path.is_symlink() or not path.is_file():
            raise ValueError("Missing log picture " + filename)
        with path.open("rb") as image:
            if path.stat().st_size < 4 or image.read(2) != b"\xff\xd8":
                raise ValueError("Invalid JPEG " + filename)
            image.seek(-2, 2)
            if image.read(2) != b"\xff\xd9":
                raise ValueError("Truncated JPEG " + filename)
    if {p.name for p in folder.iterdir()} != files:
        raise ValueError("Unreferenced archive asset. Check the asset list before publishing.")
    return data["days"]


def route(day):
    return BASE + day["date"] + "/"


def count(day):
    return " · ".join(f"{len(day[key])} {label}" + ("s" if len(day[key]) != 1 else "")
                      for key, label in (("notes", "note"), ("pictures", "picture")) if day[key])


def preview(day):
    return escape((day["notes"] or day["pictures"])[0]["title"])


def index(days, stamp):
    cards = []
    for day in days:
        picture = ""
        if day["pictures"]:
            cover = day["pictures"][0]
            picture = (f'<img src="{IMAGES}{cover["file"]}" alt="" loading="lazy" '
                       f'width="{cover["width"]}" height="{cover["height"]}">')
        cards.append(f'<li id="day-{day["date"]}"><a href="{route(day)}">{picture}'
                     f'<div><small>{count(day)}</small><h3>{stamp(day["date"])}</h3>'
                     f'<p>{preview(day)}</p></div><span aria-hidden="true">→</span></a></li>')
    notes = sum(len(day["notes"]) for day in days)
    photos = sum(len(day["pictures"]) for day in days)
    return ('<section class="archive-index" id="archive"><h2 class="heading-rule">Full log</h2>'
            f'<p>{notes} notes and {photos} pictures from {stamp(days[-1]["date"])} to '
            f'{stamp(days[0]["date"])}. Choose a day to read its entries.</p>'
            f'<ul>{"".join(cards)}</ul></section>')


def reader(day, stamp, newer, older):
    jumps = [f'<a href="{BASE}#day-{day["date"]}">All dates</a>']
    if newer:
        jumps.append(f'<a href="{route(newer)}" rel="prev">← Newer</a>')
    if older:
        jumps.append(f'<a href="{route(older)}" rel="next">Older →</a>')
    pager = f'<div class="day-links">{"".join(jumps)}</div>'
    photo_link = '<a href="#pictures">Jump to pictures ↓</a>' if day["pictures"] and day["notes"] else ""
    parts = [f'<div class="wrap journal reader">{pager}<div class="day-intro">'
             f'<p class="eyebrow"><a href="{BASE}">Broken Symmetry</a> · Devlog</p>'
             f'<h1 id="day-{day["date"]}">{stamp(day["date"])}</h1>'
             f'<p class="day-links">{count(day)} {photo_link}</p></div>']
    if day["notes"]:
        parts.append('<section class="day-notes"><h2 class="heading-rule">Notes</h2>')
        if len(day["notes"]) > 3:
            contents = "".join(f'<li><a href="#entry-{i}">{escape(n["title"])}</a></li>'
                               for i, n in enumerate(day["notes"], 1))
            parts.append(f'<details><summary>Find a note</summary><ol>{contents}</ol></details>')
        for i, item in enumerate(day["notes"], 1):
            parts.append(f'<article id="entry-{i}"><h3><a href="#entry-{i}">{escape(item["title"])}</a></h3>'
                         f'<p>{escape(item["text"])}</p></article>')
        parts.append('</section>')
    if day["pictures"]:
        parts.append('<section id="pictures"><h2 class="heading-rule">Pictures</h2><div class="day-shots">')
        for i, item in enumerate(day["pictures"], 1):
            src = IMAGES + item["file"]
            # A repeated picture can have a distinct title or caption.
            parts.append(f'<figure id="picture-{i}"><a href="{src}"><img loading="lazy" decoding="async" '
                         f'src="{src}" alt="{escape(item["alt"])}" width="{item["width"]}" '
                         f'height="{item["height"]}"></a><figcaption><strong>{escape(item["title"])}</strong>'
                         f'{escape(item["caption"])}</figcaption></figure>')
        parts.append('</div></section>')
    parts.append(f'<div class="day-end">{pager}<a href="{SOURCE}#day-{day["date"]}">Original log ↗</a>'
                 f'<a href="#content">Back to top ↑</a></div></div>')
    return "\n".join(parts)


def publish(days, page, stamp):
    for i, day in enumerate(days):
        newer = days[i-1] if i else None
        older = days[i+1] if i+1 < len(days) else None
        page(route(day), f'Broken Symmetry · {day["date"]} · New Galahad Studios',
             f'{count(day)} from Broken Symmetry. {preview(day)}', reader(day, stamp, newer, older))


def feed(days, url):
    rss = ET.Element("rss", version="2.0")
    channel = ET.SubElement(rss, "channel")
    ET.SubElement(channel, "title").text = "Broken Symmetry · Development log"
    ET.SubElement(channel, "link").text = url + BASE
    ET.SubElement(channel, "description").text = "Development notes and pictures from New Galahad Studios."
    for day in days:
        item = ET.SubElement(channel, "item")
        first = (day["notes"] or day["pictures"])[0]
        ET.SubElement(item, "title").text = day["date"] + " · " + first["title"]
        for key in ("link", "guid"):
            ET.SubElement(item, key).text = url + route(day)
        ET.SubElement(item, "description").text = count(day) + ". " + (first.get("text") or first["caption"])
    ET.indent(rss)
    return ET.tostring(rss, encoding="unicode", xml_declaration=True) + "\n"
