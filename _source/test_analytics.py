"""Check the actual public pages as well as future store-link rendering."""
from pathlib import Path
import re
import unittest

import platforms

ROOT = Path(__file__).resolve().parents[1]


class Analytics(unittest.TestCase):
    def test_consent_controls_and_destinations(self):
        pages = [ROOT / '404.html', ROOT / 'index.html']
        for directory in ('games', 'devlog', 'support', 'studio', 'roblox'):
            pages.extend((ROOT / directory).rglob('index.html'))
        for page in pages:
            with self.subTest(page=page.relative_to(ROOT)):
                html = page.read_text(encoding='utf-8')
                excluded = 'privacy' in page.parts or page.name == '404.html'
                self.assertEqual(html.count('src="/assets/analytics.js?'), 1)
                self.assertIn(f'data-measure="{"no" if excluded else "yes"}"', html)
                self.assertNotRegex(html, r'<(?:script|img|iframe|source)[^>]+src="(?:https?:)?//')
                self.assertNotRegex(html, r'<link[^>]+rel="(?:preconnect|dns-prefetch)"')
                self.assertIn('id="analytics-panel" aria-labelledby="analytics-title" hidden', html)
                self.assertIn('class="privacy-choice"', html)
                for choice in ('yes', 'no'):
                    self.assertEqual(html.count(f'data-choice="{choice}"'), 1)
                if excluded:
                    self.assertIn("connect-src 'none'", html)
                    self.assertNotIn('googletagmanager.com', html)
                else:
                    self.assertIn("script-src 'self' https://www.googletagmanager.com;", html)
                self.assertNotIn('unsafe-inline', html)
        legacy = (ROOT / 'privacy/index.html').read_text(encoding='utf-8')
        self.assertNotIn('analytics.js', legacy)
        self.assertIn('/games/make-the-desert-green/privacy/', legacy)

    def test_public_labels(self):
        for path in ['index.html', 'games/index.html', 'devlog/index.html']:
            content = (ROOT / path).read_text(encoding='utf-8')
            cards = re.findall(r'<article [^>]*class="(?:entry|note)"[^>]*>', content)
            self.assertTrue(cards)
            for card in cards:
                self.assertRegex(card, r'data-game="[a-z0-9-]+"')
        for path in ['index.html', 'support/index.html']:
            content = (ROOT / 'games/make-the-desert-green' / path).read_text(encoding='utf-8')
            topics = re.findall(r'<details\b[^>]*>', content)
            self.assertTrue(topics)
            for topic in topics:
                self.assertRegex(topic, r'data-topic="[a-z0-9-]+"')

    def test_announced_and_listed_stores_are_separate(self):
        planned = platforms.status({'steam': {'state': 'planned'}}, 'Game')
        self.assertIn('data-search="steam"', planned)
        self.assertNotIn('data-store=', planned)
        for store in platforms.STORES:
            live = platforms.status({store: {'state': 'live', 'url': 'https://example.org/'}}, 'Game')
            self.assertIn(f'data-store="{store}"', live)
            self.assertNotIn('data-search=', live)
