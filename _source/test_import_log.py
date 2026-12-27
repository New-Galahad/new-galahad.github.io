"""Use small, public-shaped fixtures. No network, game files or image reads."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import import_log

REV = "a" * 40
NOTE = '<article><h3>Mill &amp; bridge</h3><p>It&#x27;s  wet. 日本語 &amp;quot;</p></article>'
PHOTO = ('<figure><img src="pictures/abcdef0123456789.jpg" alt="A &quot;mill&quot;" '
         'width="100" height="70" decoding="async"><figcaption>'
         '<span class="when">3 May 2026</span><span class="what">Mill</span>'
         'A different caption.</figcaption></figure>')
PAGE = f"""<title>Log · Broken Symmetry</title>
<header>Never include the site header.</header>
<main class="wrap">
<h1>Development log</h1>
<p class="lede">Latest notes.</p>
<h2 id="day-2026-05-04">4 May 2026</h2><div class="log">
{NOTE}
{NOTE}
</div>
<h2 id="day-2026-05-03">3 May 2026</h2><div class="log">
{PHOTO}
{PHOTO}
</div>
</main>
<footer>Never include the footer.</footer>"""


class ImportLog(unittest.TestCase):
    def test_duplicates_order_and_entities(self):
        first, last = import_log.parse(PAGE, REV)["days"]
        self.assertEqual(first["notes"], [dict(title="Mill & bridge", text="It's  wet. 日本語 &quot;")] * 2)
        self.assertEqual(last["notes"], [])
        self.assertEqual(last["pictures"], [dict(file="abcdef0123456789.jpg", alt='A "mill"',
                                                width=100, height=70, title="Mill",
                                                caption="A different caption.")] * 2)

    def test_editorial_exclusions(self):
        html = PAGE.replace("abcdef0123456789.jpg", next(iter(import_log.WITHHELD)), 1)
        data = import_log.parse(html, REV)
        self.assertEqual(len(data["days"][1]["pictures"]), 1)
        data["days"][1]["pictures"][0]["file"] = next(iter(import_log.WITHHELD))
        with self.assertRaises(ValueError):
            import_log.validate(data)

    def test_malformed_and_truncated(self):
        for old, new in [("</main>", ""), ("</div>", ""), ("2026-05-04", "2026-02-31"),
                         (NOTE, ""), (NOTE, "<div>New format</div>"), ("4 May", "8 June"),
                         ("width=\"100\"", "width=\"0\""), ("pictures/", "../private/"),
                         ("pictures/", "https://example.invalid/"), ("Mill", "&lt;em&gt;"),
                         ("Mill", "<b>Mill</b>"), ("Mill", "file:///tmp/file")]:
            with self.subTest(old=old, new=new), self.assertRaises(ValueError):
                import_log.parse(PAGE.replace(old, new), REV)
        with self.assertRaises(ValueError):
            import_log.parse(PAGE, "main")

    def test_scoped_media_and_read_only_compare(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, dest = Path(tmp) / "upstream", Path(tmp) / "local"
            source.mkdir()
            data = import_log.parse(PAGE, REV)
            name = data["days"][1]["pictures"][0]["file"]
            (source / name).write_bytes(b"\xff\xd8fixture\xff\xd9")
            (source / "unlisted.jpg").write_bytes(b"not included")
            import_log.media(data, source, dest, False)
            self.assertEqual(list(dest.iterdir()), [dest / name])
            import_log.media(data, source, dest, True)
            (dest / name).write_bytes(b"changed")
            for check in (True, False):
                with self.assertRaises(ValueError):
                    import_log.media(data, source, dest, check)
                self.assertEqual((dest / name).read_bytes(), b"changed")

    def test_unapproved_fields(self):
        data = import_log.parse(PAGE, REV)
        data["days"][0]["notes"][0]["evidence"] = "private"
        with self.assertRaises(ValueError):
            import_log.validate(data)

    def test_existing_history_survives_bad_refresh(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "log.html"
            output = path.with_suffix(".json")
            original = json.dumps(import_log.parse(PAGE, REV))
            output.write_text(original, encoding="utf-8")
            path.write_text(PAGE.replace(NOTE + "\n", "", 1), encoding="utf-8")
            with patch.object(import_log, "OUTPUT", output), patch("sys.argv", ["tool", str(path), "--revision", REV]):
                with self.assertRaisesRegex(ValueError, "History shrank"):
                    import_log.main()
            self.assertEqual(output.read_text(encoding="utf-8"), original)
