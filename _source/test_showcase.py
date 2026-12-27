"""Check the generated Make the Desert Green overview and its local media."""
from html.parser import HTMLParser
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT / 'games/make-the-desert-green'


class Tags(HTMLParser):
    def __init__(self, markup):
        super().__init__()
        self.tags = []
        self.feed(markup)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

    def find(self, tag):
        return [a for t, a in self.tags if t == tag]


class Showcase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = Tags((GAME / 'index.html').read_text(encoding='utf-8'))

    def test_movie(self):
        video, = self.page.find('video')
        self.assertEqual(video['preload'], 'none')
        self.assertNotIn('autoplay', video)
        self.assertTrue({'controls', 'playsinline', 'aria-describedby'} <= video.keys())
        self.assertTrue((ROOT / video['poster'].lstrip('/')).is_file())
        movie, = [s for s in self.page.find('source') if s.get('type') == 'video/mp4']
        path = ROOT / movie['src'].lstrip('/')
        self.assertEqual(path, GAME / 'art/trailer.mp4')
        with path.open('rb') as stream:
            header = stream.read(512)
        self.assertEqual(header[4:8], b'ftyp')
        self.assertIn(b'moov', header)

    def test_subtitles(self):
        tracks = self.page.find('track')
        locales = 'en-CA de-DE es-ES fr-FR pl-PL pt-BR ru-RU zh-CN ja-JP ko-KR'.split()
        self.assertCountEqual([t['srclang'] for t in tracks], locales)
        self.assertEqual(sum('default' in t for t in tracks), 1)
        timings = set()
        for track in tracks:
            src = ROOT / track['src'].lstrip('/')
            self.assertEqual(src, GAME / 'art' / (track['srclang'] + '.vtt'))
            cues = src.read_text(encoding='utf-8')
            self.assertTrue(cues.startswith('WEBVTT\n'))
            times = re.findall(r'^(\d\d:\d\d:\d\d\.\d{3} --> \d\d:\d\d:\d\d\.\d{3})\n\S', cues, re.M)
            self.assertEqual(len(times), 5)
            timings.add(tuple(times))
        self.assertEqual(len(timings), 1)
        self.assertEqual(len([li for li in self.page.find('li') if 'lang' in li]), 10)

    def test_photos(self):
        self.assertEqual(len(self.page.find('figcaption')), 11)
        shots = [img for img in self.page.find('img') if img.get('alt') and img['src'].endswith('.webp')]
        self.assertEqual(len({img['src'] for img in shots}), 16)
        for shot in shots:
            self.assertTrue((ROOT / shot['src'].lstrip('/')).is_file())

    def test_restoration(self):
        scenes = [a for a in self.page.find('div') if 'data-scene' in a]
        self.assertEqual([s['data-scene'] for s in scenes], ['Solstice Mill', 'Mosaic Baths', 'Festival of Rain'])
        self.assertEqual(['hidden' in s for s in scenes], [False, True, True])
        photos = {Path(i['src']).name: i for i in self.page.find('img') if i.get('alt')}
        for scene in ('mill', 'baths', 'lantern'):
            before, after = [photos[f'{scene}-{phase}.webp'] for phase in ('before', 'after')]
            self.assertNotEqual(before['alt'], after['alt'])
            for img in (before, after):
                self.assertEqual((img['width'], img['height']), ('1920', '1080'))
                self.assertEqual(img['loading'], 'lazy')
        slider, = self.page.find('input')
        self.assertEqual(slider['type'], 'range')
        self.assertTrue(slider['aria-label'])

    def test_navigation(self):
        ids = [a['id'] for _, a in self.page.tags if 'id' in a]
        self.assertEqual(len(set(ids)), len(ids))
        for link in self.page.find('a'):
            if link['href'].startswith('#'):
                self.assertIn(link['href'][1:], ids)
        support = (GAME / 'support/index.html').read_text(encoding='utf-8')
        for anchor in ('accessibility', 'languages'):
            self.assertIn(anchor, ids)
            self.assertIn('/games/make-the-desert-green/#' + anchor, support)
        self.assertIn('/games/make-the-desert-green/support/', [a['href'] for a in self.page.find('a')])
