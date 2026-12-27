import json
from pathlib import Path
import tempfile
import unittest

import add_notes
import build


class Intake(unittest.TestCase):
    def setUp(self):
        self.note = dict(game="unsettled", date="2026-12-26", id="fixture-hall",
                         title="A dark hall", kind="Design", body=["Which way would you go?"])

    def test_batch_and_retry(self):
        other = dict(self.note, game="fill-the-grand-canyon", id="fixture-canyon")
        path, before, after, added = add_notes.prepare(build.ROOT, [self.note, other, self.note])
        self.assertEqual(path.read_bytes(), before)
        self.assertEqual([r["game"] for r in added], ["unsettled", "fill-the-grand-canyon"])
        self.assertEqual(json.loads(after)["entries"][2:], json.loads(before)["entries"])
        current = json.loads(before)["entries"][0]
        self.assertEqual(add_notes.prepare(build.ROOT, current)[2:], (before, []))

    def test_error_rejects_whole_batch(self):
        for changes in (dict(evidence="private"), dict(title="Duplicate"), dict(id="wrong date", date="bad"),
                        dict(body=["https://example.com/test"]), dict(game="test-only"),
                        dict(game="broken-symmetry", date="2000-01-01"), dict(image="/assets/missing.jpg")):
            entry = {**self.note, "id": "fixture-second", **changes}
            if "title" in changes:
                entry["id"] = self.note["id"]
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                add_notes.prepare(build.ROOT, [self.note, entry])

    def test_edit_after_validation(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "journal.json"
            path.write_bytes(b"existing")
            add_notes.replace(path, b"existing", b"new")
            with self.assertRaises(ValueError):
                add_notes.replace(path, b"existing", b"later")
            self.assertEqual(path.read_bytes(), b"new")
