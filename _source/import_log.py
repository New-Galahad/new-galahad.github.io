"""Import only the public, generated Broken Symmetry log. Read approved public media only on request."""
import argparse
from datetime import date
from html import unescape
import json
from pathlib import Path
import re

# Never re-import images withheld during editorial review.
WITHHELD = {"fd0693c655486e9b.jpg", "e90bce6c18c5da84.jpg", "77392e5e1bf0a988.jpg", "fa5be509615ea23f.jpg"}
OUTPUT = Path(__file__).with_name("broken-symmetry.json")
# The upstream generator emits one complete record per line. Stop on format changes.
DAY = re.compile(r'<h2 id="day-([0-9-]+)">([^<]+)</h2><div class="log">')
NOTE = re.compile(r'<article><h3>([^<]+)</h3><p>([^<]+)</p></article>')
PHOTO = re.compile(
    r'<figure><img src="pictures/([a-f0-9]{16}\.jpg)" alt="([^"]+)" '
    r'width="([0-9]+)" height="([0-9]+)" (?:loading="lazy" )?decoding="async">'
    r'<figcaption><span class="when">([^<]+)</span><span class="what">([^<]+)</span>'
    r'([^<]+)</figcaption></figure>')
MONTHS = "January February March April May June July August September October November December".split()


def require(ok, message="Unexpected public log schema"):
    if not ok:
        raise ValueError(message)


def fields(row, keys):
    require(isinstance(row, dict) and set(row) == set(keys.split()))


def plain(value):
    require(isinstance(value, str) and value.strip() and not re.search(
        r'[<>\x00-\x1f]|://|www\.|mailto:|javascript:|file:|\.\./', value, re.I),
        "Expected plain public text")


def validate(data):
    fields(data, "revision days")
    require(isinstance(data["revision"], str) and re.fullmatch("[a-f0-9]{40}", data["revision"]))
    require(isinstance(data["days"], list) and data["days"])
    previous = None
    for day in data["days"]:
        fields(day, "date notes pictures")
        stamp = day["date"]
        require(isinstance(stamp, str) and date.fromisoformat(stamp).isoformat() == stamp)
        require(previous is None or stamp < previous, "Expected distinct days newest first")
        previous = stamp
        require(isinstance(day["notes"], list) and isinstance(day["pictures"], list))
        require(day["notes"] or day["pictures"], "Empty day")
        for note in day["notes"]:
            fields(note, "title text")
            plain(note["title"])
            plain(note["text"])
        for photo in day["pictures"]:
            fields(photo, "file width height alt title caption")
            require(isinstance(photo["file"], str) and re.fullmatch(r"[0-9a-f]{16}\.jpg", photo["file"]))
            require(photo["file"] not in WITHHELD, "Withheld screenshot")
            for key in ("width", "height"):
                require(type(photo[key]) is int and photo[key] > 0)
            for key in ("alt", "title", "caption"):
                plain(photo[key])
    return data


def parse(source, revision):
    require(source.count("<main") == source.count("</main>") == 1, "Missing or repeated log")
    _, opening, rest = source.partition('<main class="wrap">')
    require(opening and "<title>Log · Broken Symmetry</title>" in source, "Expected public log.html")
    lines = rest.partition("</main>")[0].strip().splitlines()
    require(len(lines) > 2 and lines[0] == "<h1>Development log</h1>"
            and re.fullmatch(r'<p class="lede">[^<]+</p>', lines[1]), "Unknown log header")
    days = []
    current = None
    for line in lines[2:]:
        if current is None:
            match = DAY.fullmatch(line)
            require(match, "Expected dated section")
            stamp, label = match.groups()
            d = date.fromisoformat(stamp)
            require(label == f"{d.day} {MONTHS[d.month-1]} {d.year}", "Date label mismatch")
            current = dict(date=stamp, notes=[], pictures=[])
            days.append(current)
        elif line == "</div>":
            current = None
        elif match := NOTE.fullmatch(line):
            require(not current["pictures"], "Unexpected change in record order")
            title, text = match.groups()
            current["notes"].append(dict(title=unescape(title), text=unescape(text)))
        elif match := PHOTO.fullmatch(line):
            file, alt, width, height, when, title, caption = match.groups()
            require(when == label, "Photo date mismatch")
            if file in WITHHELD:
                continue
            current["pictures"].append(dict(file=file, width=int(width), height=int(height),
                                            alt=unescape(alt), title=unescape(title), caption=unescape(caption)))
        else:
            raise ValueError("Unrecognized record in " + stamp)
    require(current is None, "Truncated log")
    return validate(dict(revision=revision, days=days))


def media(data, source, destination, check):
    """Review first. Copy just the referenced files, keeping previous releases intact."""
    names = {item["file"] for day in data["days"] for item in day["pictures"]}
    require(not source.is_symlink() and not destination.is_symlink(), "Use ordinary picture directories")
    if not check:
        destination.mkdir(exist_ok=True)
    for name in sorted(names):
        src, dest = source / name, destination / name
        require(not src.is_symlink() and not dest.is_symlink(), "Unexpected linked picture")
        image = src.read_bytes()
        require(image.startswith(b"\xff\xd8") and image.endswith(b"\xff\xd9"), "Expected JPEG")
        if check or dest.exists():
            require(dest.is_file() and image == dest.read_bytes(), "Check picture " + name)
        else:
            with dest.open("xb") as stream:
                stream.write(image)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("log", type=Path)
    parser.add_argument("--revision", required=True)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--copy-reviewed", action="store_true", help="Copy only reviewed public pictures")
    mode.add_argument("--check", action="store_true", help="Compare log and images without writing")
    args = parser.parse_args()
    data = parse(args.log.read_text(encoding="utf-8"), args.revision)
    days = data["days"]
    if OUTPUT.exists():
        old = validate(json.loads(OUTPUT.read_text(encoding="utf-8")))
        counts = {d["date"]: d for d in days}
        for day in old["days"]:
            new = counts.get(day["date"])
            require(new and all(len(new[k]) >= len(day[k]) for k in ("notes", "pictures")),
                    "History shrank. Review the public correction before replacing this archive.")
    content = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    if args.check:
        require(OUTPUT.is_file() and OUTPUT.read_text(encoding="utf-8") == content,
                "The public log and studio snapshot differ")
    if args.copy_reviewed or args.check:
        media(data, args.log.parent / "pictures", OUTPUT.parents[1] / "assets/broken-symmetry", args.check)
    if not args.check:
        OUTPUT.write_text(content, encoding="utf-8")
    print(len(days), "days,", sum(len(d["notes"]) for d in days), "notes,",
          sum(len(d["pictures"]) for d in days), "pictures")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as error:
        raise SystemExit(str(error))
