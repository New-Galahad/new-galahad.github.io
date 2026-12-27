"""Run from the site root with python3 -B -m unittest discover -s _source."""
from contextlib import redirect_stdout
from html import escape
import io
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from xml.etree import ElementTree as ET

import build
import journal


ROOT = Path(__file__).resolve().parents[1]


class Journal(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        (self.root / "_source").mkdir()
        self.note = dict(game="orchard", date="2026-12-25", id="seeds", kind="Design",
                         title="Tiny & tall", body=["A seed grew."], image="", alt="", caption="")

    def load_note(self, **changes):
        data = {"titles": {"orchard": "Orchard"}, "entries": [{**self.note, **changes}]}
        (self.root / "_source/devlog.json").write_text(json.dumps(data), encoding="utf-8")
        return journal.load(self.root)

    def test_invalid_dates(self):
        for day in ("2026-02-29", "2026-12-32", "20261225", "today"):
            with self.subTest(day=day), self.assertRaises(ValueError):
                self.load_note(date=day)

    def test_missing_media(self):
        with self.assertRaises(ValueError):
            self.load_note(image="/assets/devlog/missing.jpg", alt="A tree", caption="First bloom")

    def test_unknown_fields(self):
        with self.assertRaises(ValueError):
            self.load_note(private_note="Draft only")

    def test_escape_text_and_image_attributes(self):
        text = 'A "sprout" & <em>petals</em>'
        path = self.root / "assets/devlog/tree.webp"
        path.parent.mkdir(parents=True)
        path.write_bytes(b"fixture")
        titles, entries = self.load_note(title=text, body=[text], image="/assets/devlog/tree.webp",
                                         alt=text, caption=text)
        html = journal.card(entries[0], titles, True)
        self.assertNotIn("<em>", html)
        self.assertIn(f'alt="{escape(text)}"', html)
        self.assertIn(f'<p>{escape(text)}</p>', html)

    def test_published_games_and_permalinks(self):
        pages = {}

        def collect(path, title, description, body):
            pages[path] = body

        titles, entries, listings = journal.pages(ROOT, [], collect, build.STUDIO, "")
        self.assertTrue({"Make the Desert Green", "Broken Symmetry", "Unsettled",
                         "Fill the Grand Canyon"} <= set(titles.values()))
        self.assertEqual(set(listings), set(titles))
        dates = [entry["date"] for entry in entries]
        self.assertEqual(dates, sorted(dates, reverse=True))
        feed = ET.fromstring(journal.feed(titles, entries, build.URL, build.STUDIO))
        items = feed.findall("./channel/item")
        self.assertEqual(len(items), len(entries))
        self.assertEqual(len({item.findtext("guid") for item in items}), len(entries))
        for entry, item in zip(entries, items):
            path = f'/devlog/{entry["game"]}/'
            anchor = "note-" + entry["id"]
            href = path + "#" + anchor
            day = entry["date"]
            with self.subTest(href=href):
                self.assertEqual(item.findtext("guid"), build.URL + href)
                self.assertEqual(item.findtext("link"), build.URL + href)
                self.assertIn(day, item.findtext("description"))
                self.assertIn(f'href="{href}"', pages["/devlog/"])
                self.assertIn(f'href="{path}"', pages["/devlog/"])
                self.assertIn(f'id="{anchor}"', pages[path])
                self.assertIn(f'<time datetime="{day}"', pages[path])
                self.assertEqual(pages[path].count(f'id="day-{day}"'), 1)
                for other in titles:
                    if other != entry["game"]:
                        self.assertNotIn(f'id="{anchor}"', pages[f"/devlog/{other}/"])

    def test_check_rejects_stale_output_without_overwriting(self):
        for folder in ("assets", "games", "_source"):
            shutil.copytree(ROOT / folder, self.root / folder, dirs_exist_ok=True)
        shutil.copyfile(ROOT / "CNAME", self.root / "CNAME")
        with patch.multiple(build, ROOT=self.root, SRC=self.root / "_source", PAGES={}), redirect_stdout(io.StringIO()):
            build.build()
            build.build(check=True)
            page = self.root / "devlog/index.html"
            self.assertTrue(page.is_file())
            self.assertTrue((self.root / "devlog/feed.xml").is_file())
            page.write_text("stale", encoding="utf-8")
            with self.assertRaises(SystemExit):
                build.build(check=True)
            self.assertEqual(page.read_text(encoding="utf-8"), "stale")
