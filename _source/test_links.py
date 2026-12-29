from html.parser import HTMLParser
from pathlib import Path
import unittest
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree as ET

import build


class References(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.links = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key == "id":
                self.ids.append(value)
            if key == "srcset":
                for item in value.split(","):
                    ref, *descriptor = item.split()
                    if descriptor and (len(descriptor) != 1 or not descriptor[0].endswith("w")
                                       or int(descriptor[0][:-1]) <= 0):
                        raise ValueError("Malformed image width " + item)
                    self.links.append(ref)
            if key in ("href", "src", "data-thumb", "poster"):
                self.links.append(value)


class SiteLinks(unittest.TestCase):
    def test_pages(self):
        root = Path(__file__).resolve().parents[1]
        paths = [urlsplit(item.text).path for item in ET.parse(root / "sitemap.xml").iterfind("{*}url/{*}loc")]
        self.assertIn("/devlog/", paths)
        pages = {}
        for path in paths + ["/404.html", "/privacy/"]:
            page = root / path[1:]
            if path.endswith("/"):
                page /= "index.html"
            doc = References()
            doc.feed(page.read_text(encoding="utf-8"))
            self.assertEqual(len(doc.ids), len(set(doc.ids)), path)
            pages[path] = doc
        for path, doc in pages.items():
            for ref in doc.links:
                url = urlsplit(urljoin(build.URL + path, ref))
                if url.netloc != urlsplit(build.URL).netloc:
                    continue
                with self.subTest(page=path, link=ref):
                    self.assertTrue(url.path in pages or (root / url.path[1:]).is_file())
                    if url.fragment:
                        self.assertIn(url.fragment, pages[url.path].ids)

    def test_covers_and_platforms(self):
        import journal
        import platforms
        from urllib.parse import quote_plus
        root = build.ROOT
        titles, _ = journal.load(root)
        stores = platforms.load(root, titles)
        lab = (root / "roblox/index.html").read_text(encoding="utf-8")
        selected = {slug for slug in titles if "roblox" in stores[slug]}
        self.assertEqual(lab.count('class="lab-game"'), len(selected))
        self.assertEqual(lab.count("Play on Roblox"), sum(
            stores[slug]["roblox"]["state"] == "live" for slug in selected))
        for path in ("index.html", "games/index.html"):
            html = (root / path).read_text(encoding="utf-8")
            self.assertEqual(html.count('class="cover"'), len(titles) - len(selected))
            self.assertIn('href="/roblox/"', html)
            self.assertNotIn("/play/unsettled", html)
            for slug, title in titles.items():
                devlog = (root / "devlog" / slug / "index.html").read_text(encoding="utf-8")
                if slug in selected:
                    self.assertNotIn(f'/devlog/{slug}/', html)
                    self.assertNotIn(f'/assets/covers/{slug}.', html)
                    self.assertIn(f'/devlog/{slug}/', lab)
                    if "url" in stores[slug]["roblox"]:
                        self.assertIn(stores[slug]["roblox"]["url"], lab)
                else:
                    self.assertNotIn(f'/devlog/{slug}/', lab)
                for page in ([devlog] if slug in selected else [html, devlog]):
                    self.assertIn(platforms.status(stores[slug], title), page)
                    if stores[slug].get("steam") == {"state": "planned"}:
                        self.assertIn("store.steampowered.com/search/?term=" + quote_plus(title), page)
