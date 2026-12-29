import json
from pathlib import Path
import tempfile
import unittest

import platforms


class Availability(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "_source").mkdir()

    def load(self, data):
        (self.root / "_source/platforms.json").write_text(json.dumps(data))
        return platforms.load(self.root, {"game": "Game"})

    def test_live_and_planned(self):
        url = "https://store.steampowered.com/app/123/Game/"
        row = self.load({"game": {"steam": {"state": "live", "url": url},
                                  "google-play": {"state": "planned"}}})
        html = platforms.status(row["game"])
        self.assertIn(f'href="{url}"', html)
        self.assertIn("Live on", html)
        self.assertIn("Planned for", html)
        self.assertEqual(html.count("href="), 1)
        self.assertNotIn("Live", platforms.status({}))

    def test_unverified_or_nonpublic_state(self):
        for row in ({"state": "live"}, {"state": "beta"}, {"state": "planned", "date": "2035-01-01"},
                    {"state": "planned", "url": "https://store.steampowered.com/app/123/"},
                    {"state": "live", "url": "https://store.steampowered.com.example.org/app/123/"},
                    {"state": "live", "url": "https://play.google.com/store/apps/details?id=org.game"},
                    {"state": "live", "url": "https://store.steampowered.com/app/123/?secret=value"}):
            with self.subTest(row=row), self.assertRaises(ValueError):
                self.load({"game": {"steam": row}})

    def test_require_explicit_review_for_every_title(self):
        with self.assertRaises(ValueError):
            self.load({})
        self.assertEqual(self.load({"game": {}}), {"game": {}})

    def test_roblox_only_allows_a_public_listing_format(self):
        url = "https://www.roblox.com/games/123"
        row = self.load({"game": {"roblox": {"state": "live", "url": url}}})
        self.assertIn(f'href="{url}"', platforms.status(row["game"]))
        for bad in (url+"?privateServerLinkCode=x", url+"#share", url+"/test",
                    url.replace("123", "0"), url.replace(".com", ".com.example.org"),
                    url.replace("https:", "http:"), url.replace("/games/", "/share/")):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                self.load({"game": {"roblox": {"state": "live", "url": bad}}})
