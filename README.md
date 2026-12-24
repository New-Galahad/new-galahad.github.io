# New Galahad Studios

[Studio](https://newgalahad.com/) · [Games](https://newgalahad.com/games/) · [Player support](https://newgalahad.com/support/) · [Website privacy](https://newgalahad.com/studio/privacy/)

GitHub Pages serves the checked-in HTML from the root of main. Run `python3 _source/build.py` from this folder after editing the templates or game content. Preview with `python3 -m http.server 8717 --bind 127.0.0.1`, then open [the local site](http://127.0.0.1:8717/). Commit the sources, assets and rebuilt pages together. No JavaScript is required to read the pages.

## Add a title

1. Give the game a permanent lowercase slug such as `make-the-desert-green`. Create `_source/games/<slug>/`. Use the existing game.json as a field guide. Lower order numbers come first.
2. Add overview.html, support.html and privacy.html in that folder. Write a policy specific to the game's actual behavior. The templates accept `$name`, `$base` (the game path without its trailing slash), `$email` and `$art`. Escape a literal dollar sign as `$$`.
3. Put hero.webp (panorama), hero-mobile.webp, title.png (transparent), cover.jpg (1200 × 630) and at least one 16:9 screenshot under `games/<slug>/art/`. List the screenshot files, alt text and captions in game.json.
4. Rebuild and verify the catalog, support directory, website privacy directory and sitemap. The game page, player support, and game policy are generated at `/games/<slug>/`, `/games/<slug>/support/` and `/games/<slug>/privacy/`. Link directly to the last URL in the app and store.

Keep `/privacy/` reserved for the oldest Make the Desert Green clients. It permanently points at that game's policy regardless of catalog order. Website privacy lives separately under `/studio/privacy/`.
