"""Public availability only. The editor verifies the actual listing before changing state."""
from html import escape
import json
import re

STORES = {
    "steam": ("Steam", r"https://store\.steampowered\.com/app/[1-9][0-9]*/(?:[A-Za-z0-9_-]+/?)?"),
    "google-play": ("Android · Google Play", r"https://play\.google\.com/store/apps/details\?id=[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+"),
    "app-store": ("iOS · App Store", r"https://apps\.apple\.com/(?:[a-z]{2}/)?app/(?:[a-zA-Z0-9-]+/)?id[1-9][0-9]*/?"),
}


def unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate platform or game field " + key)
        result[key] = value
    return result


def load(root, titles):
    source = root / "_source/platforms.json"
    by_title = json.loads(source.read_text(encoding="utf-8"), object_pairs_hook=unique)
    if not isinstance(by_title, dict) or set(by_title) != set(titles):
        raise ValueError("Give every title a platform record, even if empty")
    for slug, stores in by_title.items():
        if not isinstance(stores, dict):
            raise ValueError("Expected a store map for " + slug)
        for store, row in stores.items():
            if store not in STORES or not isinstance(row, dict):
                raise ValueError("Unknown store or malformed entry for " + slug)
            if row == {"state": "planned"}:
                continue
            if (set(row) != {"state", "url"} or row["state"] != "live"
                    or not isinstance(row["url"], str) or not re.fullmatch(STORES[store][1], row["url"])):
                raise ValueError(f"{slug}/{store} needs a plan or a live product link. Omit dates.")
    return by_title


def status(stores):
    labels = []
    for state, label in (("live", "Live on"), ("planned", "Planned for")):
        names = []
        for store, row in stores.items():
            if row["state"] == state:
                name = STORES[store][0]
                if state == "live":
                    name = f'<a href="{escape(row["url"])}">{name} ↗</a>'
                names.append(name)
        if names:
            labels.append(f'<span><strong>{label}</strong> {", ".join(names)}</span>')
    return " / ".join(labels) or "No platforms announced"


def directory(titles, listings):
    rows = "".join(f'<li><a href="/devlog/{slug}/">{escape(name)} →</a>'
                   f'<div>{status(listings[slug])}</div></li>' for slug, name in titles.items())
    return ('<section class="availability" id="platforms"><h2 class="heading-rule">Platforms</h2>'
            f'<ul>{rows}</ul></section>')
