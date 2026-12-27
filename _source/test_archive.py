import copy
from html import escape
import json
from pathlib import Path
import tempfile
import unittest
from xml.etree import ElementTree as ET

import archive
import journal

ROOT = Path(__file__).resolve().parents[1]


class Archive(unittest.TestCase):
    def test_day_pages_match_reviewed_log(self):
        days = json.loads((ROOT / "_source/broken-symmetry.json").read_text(encoding="utf-8"))["days"]
        pages = {}
        archive.publish(days, lambda path, title, desc, body: pages.update({path: body}), journal.stamp)
        self.assertEqual(len(pages), len(days))
        index = archive.index(days, journal.stamp)
        for i, day in enumerate(days):
            address = archive.route(day)
            self.assertIn(f'href="{address}"', index)
            self.assertIn(f'id="day-{day["date"]}"', index)
            html = pages[address]
            self.assertEqual(html.count("<article "), len(day["notes"]))
            self.assertEqual(html.count("<figure "), len(day["pictures"]))
            self.assertEqual('rel="prev"' in html, i > 0)
            self.assertEqual('rel="next"' in html, i + 1 < len(days))
            for note in day["notes"]:
                self.assertIn(escape(note["title"]), html)
                self.assertIn(escape(note["text"]), html)
            for photo in day["pictures"]:
                self.assertIn(f'src="{archive.IMAGES}{photo["file"]}"', html)
                self.assertIn(escape(photo["caption"]), html)
                self.assertIn(escape(photo["alt"]), html)
            self.assertNotIn('src="https:', html)

    def test_interrupted_download(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "_source").mkdir()
            photo = next(day["pictures"][0] for day in archive.read(ROOT) if day["pictures"])
            data = dict(revision="a" * 40, days=[dict(date="2026-12-26", notes=[], pictures=[photo])])
            (root / "_source/broken-symmetry.json").write_text(json.dumps(data))
            folder = root / "assets/broken-symmetry"
            folder.mkdir(parents=True)
            (folder / photo["file"]).write_bytes(b"\xff\xd8partial")
            with self.assertRaisesRegex(ValueError, "Truncated JPEG"):
                archive.read(root)

    def test_daily_feed(self):
        days = archive.read(ROOT)
        url = "https://example.org"
        items = ET.fromstring(archive.feed(days, url)).findall("./channel/item")
        self.assertEqual([item.findtext("guid") for item in items], [url + archive.route(d) for d in days])

    def test_notes_and_picture_days(self):
        mixed = next(d for d in archive.read(ROOT) if d["notes"] and d["pictures"])
        for omitted, heading in (("notes", "Notes"), ("pictures", "Pictures")):
            day = copy.deepcopy(mixed)
            day[omitted] = []
            html = archive.reader(day, journal.stamp, None, None)
            self.assertNotIn(f'>{heading}</h2>', html)
            self.assertNotIn('href="#pictures"', html)
