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
            if key in ("href", "src", "srcset"):
                self.links.append(value)


class SiteLinks(unittest.TestCase):
    def test_pages(self):
        root = Path(__file__).resolve().parents[1]
        paths = [urlsplit(item.text).path for item in ET.parse(root / "sitemap.xml").iterfind(".//{*}loc")]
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
