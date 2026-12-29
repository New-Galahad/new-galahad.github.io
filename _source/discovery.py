"""Describe public, visible content. Keep searches, plans, prices and ratings out of offers."""
from html import escape, unescape
import json
import re
import textwrap
from xml.etree import ElementTree as ET


def linked_data(nodes):
    # Script tags end at a literal </script> even inside a JSON string.
    content = json.dumps({"@context": "https://schema.org", "@graph": nodes},
                         ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    return '<script type="application/ld+json">' + content + '</script>'


def sitemap(origin, pages):
    tree = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9",
                      **{"xmlns:image": "http://www.google.com/schemas/sitemap-image/1.1"})
    for path, html in pages.items():
        if not path.endswith("/"):
            continue
        entry = ET.SubElement(tree, "url")
        ET.SubElement(entry, "loc").text = origin + path
        seen = set()
        for src in re.findall(r'<img\b[^>]*? src="(/[^"]+)"', html):
            if src in seen or src.endswith((".svg", "/title.png")) or path.endswith("/privacy/"):
                continue
            seen.add(src)
            ET.SubElement(ET.SubElement(entry, "image:image"), "image:loc").text = origin + unescape(src)
            if len(seen) == 1000:
                break
    ET.indent(tree)
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(tree, encoding="unicode") + '\n'


class Index:
    def __init__(self, origin, studio, games, titles, notes, days):
        self.origin = origin
        self.studio = studio
        self.games = {g["source"].name: g for g in games}
        self.titles = titles
        self.notes = notes
        self.days = {d["date"]: d for d in days}
        self.organization = {"@type": "Organization", "@id": origin + "/#studio", "name": studio,
                             "url": origin + "/", "logo": origin + "/assets/apple.png"}
        self.publisher = {"@id": self.organization["@id"]}
        self.site = {"@type": "WebSite", "@id": origin + "/#site", "name": studio,
                     "url": origin + "/", "publisher": self.publisher, "inLanguage": "en"}

    def breadcrumbs(self, path, parts):
        crumbs = [("Home", self.origin + "/")]
        labels = {"games": "Games", "support": "Player support", "devlog": "Development log",
                  "roblox": "Roblox games", "privacy": "Privacy policy"}
        for i, part in enumerate(parts):
            if part == "studio" and i == 0:
                continue
            label = self.titles.get(part) if i == 1 else None
            crumbs.append((label or labels.get(part, part), self.origin + '/' + '/'.join(parts[:i+1]) + '/'))
        return {"@type": "BreadcrumbList", "@id": self.origin + path + "#breadcrumbs",
                "itemListElement": [{"@type": "ListItem", "position": i, "name": name, "item": url}
                                    for i, (name, url) in enumerate(crumbs, 1)]}

    def game_info(self, slug, html):
        g = self.games[slug]
        url = self.origin + g["base"] + '/'
        art = self.origin + g["art"] + '/'
        info = {"@type": "VideoGame", "@id": url + "#game", "name": self.titles[slug],
                "url": url, "description": unescape(g["description"]), "publisher": self.publisher,
                "image": art + "cover.jpg", "screenshot": [art + shot["file"] for shot in g["shots"]]}
        if g["play_modes"]:
            info["playMode"] = ["https://schema.org/" + mode for mode in g["play_modes"]]
        video = g.get("trailer")
        if video:
            info["inLanguage"] = re.findall(r'<li lang="([^"]+)">', html)
            info["trailer"] = {"@type": "VideoObject", "@id": url + "#trailer",
                               "name": self.titles[slug] + " gameplay trailer",
                               "contentUrl": art + video["file"], "thumbnailUrl": art + video["poster"],
                               "uploadDate": video["uploaded"], "duration": video["duration"],
                               "description": video["summary"]}
        return info

    def log(self, url, slug, day):
        def posting(permalink, headline, date, image=""):
            return {"@type": "BlogPosting", "@id": permalink, "url": permalink, "headline": headline,
                    "datePublished": date, "author": self.publisher, "publisher": self.publisher,
                    **({"image": self.origin + image} if image else {})}

        if day:
            original = self.days[day]
            posts = [posting(url + "#entry-" + str(i), entry["title"], day)
                     for i, entry in enumerate(original["notes"], 1)]
        else:
            posts = [posting(self.origin + "/devlog/" + e["game"] + "/#note-" + e["id"],
                             e["title"], e["date"], e["image"])
                     for e in self.notes if not slug or e["game"] == slug]
        if not posts:
            return {"@type": "ImageGallery", "url": url, "name": "Broken Symmetry • " + day}
        return {"@type": "Blog", "name": self.titles.get(slug, self.studio) + " development log",
                "url": url, "blogPost": posts}

    def describe(self, path, title, description, share, alt, body):
        if path == "/404.html":
            return description, share, alt, "", ""
        parts = path.strip("/").split("/")
        area, slug, day = (parts + ["", ""])[:3]
        url = self.origin + path
        kind = "WebPage"
        nodes = [self.organization, self.site]
        entity = None
        extra = '<meta name="robots" content="max-image-preview:large, max-video-preview:-1">'
        if area == "devlog":
            kind = "CollectionPage"
            entity = self.log(url, slug, day)
            if day:
                pictures = self.days[day]["pictures"]
                if pictures:
                    share = "/assets/broken-symmetry/" + pictures[0]["file"]
                    alt = escape(pictures[0]["alt"])
                extra += f'\n<meta property="article:published_time" content="{day}">'
            elif slug:
                notes = [n for n in self.notes if n["game"] == slug]
                headline = notes[0]["title"]
                if not headline.endswith((".", "!", "?")):
                    headline += "."
                description = escape(textwrap.shorten(
                    f'{self.titles[slug]} development log. {headline} {notes[0]["body"][0]}',
                    width=159, placeholder="…"))
                photo = next((n for n in notes if n["image"]), None)
                if photo:
                    share, alt = photo["image"], escape(photo["alt"])
            else:
                description = "Read development notes from New Galahad Studios, with gameplay screenshots, prototype stories and design decisions from across the studio."
        elif area == "games" and slug and len(parts) == 2:
            entity = self.game_info(slug, body)
        elif path in ("/", "/games/", "/roblox/"):
            if area:
                kind = "CollectionPage"
            cards = re.findall(r'<article class="(?:entry|lab-game)" data-game="([a-z0-9-]+)">', body)
            if cards:
                entity = {"@type": "ItemList", "name": "Roblox games" if area == "roblox" else "Our games",
                          "itemListElement": [{"@type": "ListItem", "position": i, "name": self.titles[key],
                            "url": self.origin + ("/games/" if key in self.games else "/devlog/") + key + "/"}
                            for i, key in enumerate(cards, 1)]}
        elif area == "support" or day == "support":
            kind = "ContactPage"
        page = {"@type": kind, "@id": url + "#webpage", "url": url, "name": unescape(title),
                "description": unescape(description), "isPartOf": {"@id": self.site["@id"]},
                "publisher": self.publisher, "image": self.origin + share, "inLanguage": "en"}
        if entity:
            page["mainEntity"] = entity
        if path != "/":
            crumbs = self.breadcrumbs(path, parts)
            nodes.append(crumbs)
            page["breadcrumb"] = {"@id": crumbs["@id"]}
        return description, share, alt, extra, linked_data(nodes + [page])
