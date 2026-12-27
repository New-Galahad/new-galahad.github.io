"""Validate one or more approved studio notes from standard input. Never push or deploy."""
import argparse
import json
import os
from pathlib import Path
import re
import sys
import tempfile

import archive
import build
import journal
import platforms


def prepare(root, records):
    """Return the updated file and only the entries that were not already present."""
    source = root / "_source/devlog.json"
    if source.is_symlink():
        raise ValueError("Use a regular devlog file")
    old = source.read_bytes()
    data = json.loads(old, object_pairs_hook=platforms.unique)
    journal.validate(root, data)
    existing = {entry["id"]: entry for entry in data["entries"]}
    additions = []
    if isinstance(records, dict):
        records = [records]
    if not isinstance(records, list) or not records:
        raise ValueError("Provide one public note or a nonempty array of notes")
    for row in records:
        if not isinstance(row, dict):
            raise ValueError("Expected a note object")
        item = {"image": "", "alt": "", "caption": "", **row}
        if set(item) != journal.FIELDS or not isinstance(item["id"], str):
            raise ValueError("Use only the public note fields in the site README")
        if item["id"] in existing:
            if existing[item["id"]] != item:
                raise ValueError("That ID already has different content. Review corrections separately.")
            continue
        for field in (item["title"], item["alt"], item["caption"], *item["body"]):
            if re.search(r"://|www\.|mailto:|[\w.-]+@[\w.-]+\.|[<>]", field, re.I):
                raise ValueError("Use plain player-facing text without links, markup or email addresses")
        existing[item["id"]] = item
        additions.append(item)
    data["entries"] = additions + data["entries"]
    titles, _ = journal.validate(root, data)
    platforms.load(root, titles)
    days = {day["date"] for day in archive.read(root)}
    if any(e["game"] == "broken-symmetry" and e["date"] not in days for e in additions):
        raise ValueError("Import the public log day before featuring it")
    new = (json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode() if additions else old
    return source, old, new, additions


def replace(source, old, new):
    with tempfile.NamedTemporaryFile(dir=source.parent, delete=False) as handle:
        path = Path(handle.name)
        handle.write(new)
    try:
        path.chmod(source.stat().st_mode & 0o777)
        if source.read_bytes() != old:
            raise ValueError("Devlog changed. Run again against the latest version.")
        os.replace(path, source)
    finally:
        path.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Update the local checkout and rebuild")
    args = parser.parse_args()
    records = json.load(sys.stdin, object_pairs_hook=platforms.unique)
    source, old, new, additions = prepare(build.ROOT, records)
    if not additions:
        print("All submitted IDs already match. No changes.")
        return
    for entry in additions:
        print("Proposed", journal.permalink(entry))
    if not args.apply:
        print("Dry run. Use --apply after public review.")
        return
    build.build(check=True)
    replace(source, old, new)
    build.build()
    build.build(check=True)
    print("Updated locally. Review and test the diff before publication.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, TypeError, KeyError, OSError, AttributeError) as exc:
        raise SystemExit(str(exc))
