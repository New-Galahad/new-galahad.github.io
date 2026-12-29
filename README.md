# New Galahad Studios

[Studio](https://newgalahad.com/) · [Games](https://newgalahad.com/games/) · [Player support](https://newgalahad.com/support/) · [Website privacy](https://newgalahad.com/studio/privacy/)

GitHub Pages serves the checked-in HTML from the root of main. Run `python3 _source/build.py` from this folder after editing the templates or game content. Preview with `python3 -m http.server 8717 --bind 127.0.0.1`, then open [the local site](http://127.0.0.1:8717/). Commit the sources, assets and rebuilt pages together. No JavaScript is required to read the pages.

## Game cards

The homepage and games page share one catalog. Roblox games have [their own section](https://newgalahad.com/roblox/). A game without a full page uses its public devlog as the destination. Add its description and alt text to `_source/covers.json` and one image to `assets/covers/<slug>.webp` or `.png` at roughly 1.91:1 (16:9 for Roblox). Remove the preview entry when adding a full page. Keep test builds unlinked. The three initial preview covers are original AI-generated title illustrations, separate from gameplay captures.

Planned Steam targets link to a title search until a public listing is verified. Never infer availability from a search. A verified live listing replaces the search link automatically.

### Roblox games

Use the same titles, devlog and cover process. The `roblox` store key puts the game on `/roblox/` only, with one shared Roblox link in the navigation and log filters. The all-games journal and RSS still include the notes. Set the store to planned for an approved preview. Only a verified live listing gets a play button. Use `https://www.roblox.com/games/<numeric-start-place-id>` without a title, query or invite code. Verify public access on an eligible ordinary account. Live games appear first and the newest Roblox note follows the collection. When retiring a title, check both catalogs before deployment because removing the key also removes the section assignment.

## Add a title

1. Give the game a permanent lowercase slug such as `make-the-desert-green`. Create `_source/games/<slug>/`. Set up the devlog and platforms below first. Use the existing game.json as a field guide. Lower order numbers come first.
2. Add overview.html, support.html and privacy.html in that folder. Write a policy specific to the game's actual behavior. The templates accept `$name`, `$base` (the game path without its trailing slash), `$email` and `$art`. Escape a literal dollar sign as `$$`.
3. Put hero.webp (panorama), hero-mobile.webp, title.png (transparent), cover.jpg (1200 × 630) and at least one 16:9 screenshot under `games/<slug>/art/`. List the screenshot files, alt text and captions in game.json.
4. Rebuild and verify the catalog, support directory, website privacy directory and sitemap. The game page, player support, and game policy are generated at `/games/<slug>/`, `/games/<slug>/support/` and `/games/<slug>/privacy/`. Link directly to the last URL in the app and store.

Keep `/privacy/` reserved for the oldest Make the Desert Green clients. It permanently points at that game's policy regardless of catalog order. Website privacy lives separately under `/studio/privacy/`.

## Development log and platforms

Use Python 3.10 or newer. Both [the devlog](https://newgalahad.com/devlog/) and the platform directory work without JavaScript. A game may have a log long before it has the artwork and policies for a full game page. For a new title, first add its permanent slug and display name to `titles` in `_source/devlog.json`, a first public note and a matching entry in `_source/platforms.json`. Use the same slug and name if you later add a full game page.

**This is a public repository.** Prepare drafts and review permissions privately. Add only reviewed text and images. Avoid private filenames, personal information, hidden test links, unreleased builds, internal notes and images with metadata. Check the rendered result before sharing a branch.

### Add a note

Any writing tool can supply a JSON object or array through standard input. Prepare it outside this public checkout, one stable ID per story. In a single publisher checkout, use the first command for a dry run. After reviewing the exact public text and any pictures, the second command adds the notes locally, rebuilds the site and checks the output.

~~~sh
python3 -B _source/add_notes.py < ../approved-notes.json
python3 -B _source/add_notes.py --apply < ../approved-notes.json
~~~

This example repeats an existing note so you can test a retry without adding a post.

~~~json
{
  "game": "fill-the-grand-canyon",
  "id": "one-cup",
  "date": "2026-12-26",
  "kind": "Design",
  "title": "One cup against a canyon",
  "body": [
    "Stand on the rim of the Grand Canyon with a cup of water. Tip it out. From up here, would you even see where it landed?",
    "That’s the problem we started with in Fill the Grand Canyon. In a game about pouring a little more water each time, the first cup has to feel worth the trip. How soon should you be able to look down and pick out your own little patch of blue?"
  ]
}
~~~

For a picture, supply `image`, `alt` and `caption` together. The reviewed image must already exist in this checkout. Keep evidence and internal instructions outside this file. An identical note is a no-op. A reused ID with different content stops the entire batch for review. Correct an existing entry in `_source/devlog.json` directly, keeping its ID. Run the verification steps below and review the diff. These commands have no publishing credentials and never commit, push or deploy.

- Use an existing entry as the field guide. Choose a permanent, globally unique ID and the date of the note or original development day. This is separate from a release date. Choose Design, In development, Playtest or Released. Keep one idea per note. Describe a concrete moment in play, what changed and any relevant limitation. Label experiments accurately.
- Write plain text paragraphs. Use a reviewed image in `assets/devlog/` or the game's public art directory. Include alt text and a caption with useful context. For text only, leave image, alt and caption as empty strings.
- The studio log is a selection. For Broken Symmetry, use the game's log (its `design/roadmap/progress.json`, built by its `tools/site/build.py`), preserve test conditions and verify the corresponding day. The initial pond, falls and shore images are copies of the game's public pictures 63267c872f8c8013, b97d8831cdafbb66 and 0b83b5996399a9da respectively.
- Preserve the slug and ID when correcting a note. Permanent links, dated sections, the sitemap and the [RSS feed](https://newgalahad.com/devlog/feed.xml) are generated together. The feed covers all titles.

### Refresh the Broken Symmetry archive

The [studio archive](https://newgalahad.com/devlog/broken-symmetry/) has a local page per day, a [daily feed](https://newgalahad.com/devlog/broken-symmetry/feed.xml) and all approved photos. The all-games feed keeps the editorial highlights. The archive is a reviewed snapshot, and since the game's ADR 0665 it is Broken Symmetry's only public log: the old dedicated site is taken down.

After the game files new log entries, build its log locally with the game's privacy gate, from a clean checkout of the game at its `origin/main`, into a scratch folder outside both repositories (the game's `tools/site/README.md`, "Publish", gives every step). Compare new entries and pictures with the prior revision in `_source/broken-symmetry.json`. Confirm publication rights, captions and privacy for the studio site before copying files. Keep children, personal data, private links and internal records out. Preserve exclusions in `_source/import_log.py`. Never copy a whole source directory or run an upstream generator in this checkout.

~~~sh
LOG=<the scratch folder the game's build.py wrote>
REV=<the game's origin/main commit the log was built from>
python3 -B _source/import_log.py "$LOG/log.html" --revision "$REV" --copy-reviewed
python3 -B _source/import_log.py "$LOG/log.html" --revision "$REV" --check
~~~
Run the verification steps below. Inspect a day with notes, a gallery-only day, the newest pictures and the feed. The importer refuses unexpected markup, a smaller history or a changed image under the same name. If a public correction removes content, review the affected entries and retire obsolete files explicitly before regenerating. Keep day URLs stable. A new date in this archive does not require a new highlight.

### Change a platform

Use only `_source/platforms.json` for availability. It supplies the homepage, directory, game pages and per-game log. Each title has a map of stores. An empty map means no platform announced. The current store keys are `steam`, `google-play`, `app-store` and `roblox`. Add a checked product URL format and tests when supporting a new store.

- For an announced target use `{"state": "planned"}`. Omit release dates and estimates. Keep private testing, submissions and review status outside the public file.
- For a release use `{"state": "live", "url": "…"}` with the permanent HTTPS product link. Verify the product, intended market and ordinary customer access first. A wishlist, demo or invitation does not establish a live full game. The build checks URL format only.
- Remove withdrawn stores promptly. Use planned again only for a confirmed return. Review the listing on the actual site after deployment.

### Search previews, media and measurement

Page metadata, breadcrumbs, structured data and the image sitemap come from the public catalog and reviewed stories. Keep game.json in sync with visible play modes and real trailer metadata. The trailer upload date is the original public site addition. Check links, dates, descriptions and media on every update. Keep unverified prices, ratings and release plans out of search markup.

For [optional website measurement](./_source/measurement.md), keep the consent controls, the privacy page and the event definitions in sync. After editing scripts or styles, change their version in the page template or builder. Run the JavaScript tests below with Node 20 or later. They have no network dependencies.

The standard Python build uses checked-in responsive sizes. New pictures work immediately with their originals. To prepare smaller variants for new or replaced artwork, use a separate temporary tools directory with Node 22 or later. Review the new images and sizes.json, remove any obsolete variants after checking references, then rebuild. Full-size originals remain the links for enlarged photos.

~~~sh
TOOLS=$(mktemp -d)
npm install --prefix "$TOOLS" --no-audit --no-fund sharp@0.35.6
NODE_PATH="$TOOLS/node_modules" node _source/optimize.cjs
~~~

### Verify an edit

~~~sh
python3 _source/build.py
python3 _source/build.py --check
python3 -B -m unittest discover -s _source
node --test _source/test_analytics.cjs
git diff --check
~~~

Preview the homepage, `/games/#platforms`, `/devlog/`, the game's log, links, RSS and affected game page on small and large screens. Check the game gallery, support and legacy privacy links. Review obsolete pages explicitly. Commit source, approved assets and generated outputs together.
