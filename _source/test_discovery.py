"""Check public search previews, linked data and responsive media against page content."""
import json
from pathlib import Path
import re
import unittest
from xml.etree import ElementTree as ET

import build
import discovery
import media
from test_showcase import Tags

ROOT = Path(__file__).resolve().parents[1]


def graph(html):
    content, = re.findall(r'<script type="application/ld\+json">([^<]*)</script>', html)
    return json.loads(content)['@graph']


class Discovery(unittest.TestCase):
    def test_pages_match_sitemap(self):
        urls = ET.parse(ROOT / "sitemap.xml").findall("{*}url")
        seen, titles, descriptions = set(), set(), set()
        for entry in urls:
            url = entry.findtext("{*}loc")
            with self.subTest(url=url):
                self.assertNotIn(url, seen)
                seen.add(url)
                self.assertTrue(url.startswith(build.URL + '/'))
                html = (ROOT / url[len(build.URL)+1:] / 'index.html').read_text(encoding='utf-8')
                page = Tags(html)
                self.assertEqual(len(page.find("h1")), 1)
                self.assertEqual([a["href"] for a in page.find('link') if a["rel"] == 'canonical'], [url])
                nodes = graph(html)
                doc = nodes[-1]
                self.assertEqual(doc["url"], url)
                meta = {a.get("property", a.get("name")):a.get("content") for a in page.find("meta")}
                self.assertEqual(meta['og:url'], url)
                self.assertEqual(meta['og:title'], doc['name'])
                self.assertEqual(meta['description'], doc['description'])
                self.assertEqual(meta['og:image'], doc['image'])
                self.assertEqual(meta['twitter:image'], doc['image'])
                self.assertNotIn('noindex', meta['robots'])
                self.assertTrue((ROOT / doc['image'][len(build.URL)+1:]).is_file())
                self.assertNotIn(doc["name"], titles)
                self.assertNotIn(doc["description"], descriptions)
                titles.add(doc["name"])
                descriptions.add(doc["description"])
                if url != build.URL + '/':
                    trail = nodes[-2]['itemListElement']
                    self.assertEqual(trail[-1]['item'], url)
                    self.assertTrue(all((ROOT / e["item"][len(build.URL)+1:] / "index.html").is_file()
                                        for e in trail))
                for el in entry.findall('{*}image/{*}loc'):
                    self.assertIn(el.text.removeprefix(build.URL), [img.get('src') for img in page.find('img')])
                    self.assertTrue((ROOT / el.text[len(build.URL)+1:]).is_file())
        self.assertNotIn(build.URL + '/404.html', seen)
        self.assertNotIn(build.URL + '/privacy/', seen)
        self.assertNotIn('application/ld+json', (ROOT / '404.html').read_text())

    def test_game_is_described_without_fictional_store_claims(self):
        html = (ROOT / "games/make-the-desert-green/index.html").read_text()
        game = graph(html)[-1]["mainEntity"]
        self.assertEqual(game["@type"], "VideoGame")
        self.assertNotIn("offers", game)
        self.assertNotIn("aggregateRating", game)
        self.assertNotIn("datePublished", game)
        self.assertEqual(len(game["inLanguage"]), 10)
        self.assertEqual(len(game["screenshot"]), 10)
        video = game["trailer"]
        self.assertEqual(video["@type"], "VideoObject")
        self.assertEqual(video["duration"], "PT40S")
        self.assertIn('src="' + video["contentUrl"].removeprefix(build.URL) + '"', html)
        self.assertIn('poster="' + video["thumbnailUrl"].removeprefix(build.URL) + '"', html)

    def test_graph_is_safe_and_links_to_real_articles(self):
        self.assertEqual(discovery.linked_data(["</script><script>"]).count('</script>'), 1)
        for path in (ROOT / "devlog").rglob('index.html'):
            html = path.read_text()
            blog = graph(html)[-1]["mainEntity"]
            for post in blog.get("blogPost", []):
                self.assertIn('id="' + post["url"].split("#")[-1] + '"', html)
                self.assertRegex(post['datePublished'], r'^\d{4}-\d{2}-\d{2}$')

    def test_previews_are_small_and_originals_remain_available(self):
        variants = media.variants()
        for src, item in variants.items():
            for width, filename in item["images"].items():
                self.assertLessEqual(int(width), item['width'])
                if int(width) <= 320:
                    self.assertLess((ROOT / filename[1:]).stat().st_size, 48000)
        overview = Tags((ROOT / 'games/make-the-desert-green/index.html').read_text())
        photos = [img for img in overview.find('img') if img.get('data-thumb')]
        self.assertGreaterEqual(len(photos), 10)
        for photo in photos:
            self.assertEqual(photo['loading'], 'lazy')
            self.assertIn('srcset', photo)
            self.assertNotEqual(photo['src'], photo['data-thumb'])
