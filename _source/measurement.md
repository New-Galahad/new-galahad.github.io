# Reading the studio website reports

The web stream covers consenting visitors to public studio pages. It measures website interest only. Game usage, purchases, installs, wishlists and the content of email messages are outside this stream. Visitors can change their choice in the footer. Read the [website privacy policy](https://newgalahad.com/studio/privacy/#analytics) for retention and choices.

## Questions to ask

- **How do people discover games?** Compare landing pages by session source and medium. Break down game card impressions, game opens and development log opens by Game and Placement. Visitors can arrive directly at a game, so use a funnel with an open first step when appropriate.
- **Which stories and pictures attract interest?** In Explore, use a free form table with Game and Content label as rows, Event name as columns, and Total users and Event count as values. Filter to the events in one row of the table below. Compare reach and deliberate actions separately.
- **Do trailers keep viewers?** Build a funnel for video_start, video_progress at 25, 50 and 75, then video_complete. Compare by device category. Progress uses actual playback ranges. A completion requires reaching the end after at least 90% has played.
- **Where do visitors need help?** Filter topic_open by Page type and Content label, then compare with contact_click. A topic can be opened repeatedly. A contact click only opens a mail client.
- **Does interest lead to a store?** Break down the store events by Store and Game. A Steam title search can return other games. Only store_visit means a click to a verified listing. Neither event proves a sale.

## Event definitions

| Events | Meaning |
| --- | --- |
| page_view, scroll_depth | One view on activation. Scroll milestones are 25, 50, 75 and 90% of page height reached with the bottom of the viewport. |
| game_impression, section_view, note_view | At least 75% of the relevant heading intersected the viewport once. A view alone cannot establish reading time. |
| catalog_open, game_open, section_jump | Clicks to a collection, a full game page or a section within a page. |
| devlog_open, log_photo, rss_open | Clicks to a devlog or note, full-size devlog picture or feed. |
| video_start, video_progress, video_complete, video_error | First playback, milestones, completion and first playback error per page. |
| scene_select, compare_use | A landscape choice and first slider movement per landscape. |
| gallery_view, gallery_expand | Deliberate gallery navigation and enlarging the current screenshot. |
| support_open, topic_open, contact_click | Help link, opening a labeled disclosure or clicking an email link. |
| store_search, store_visit | Title search and public product links respectively. |

Use event-scoped [custom dimensions](https://support.google.com/analytics/answer/14239696) for Game (`game_slug`), Page type (`page_kind`), Placement (`placement`), Content label (`item_label`), Store (`store_name`) and Progress threshold (`milestone`). The game on a link is its destination or enclosing card, otherwise the current game or studio. Count video_complete, store_search and store_visit as distinct key events once per session without assigning money.

## Maintaining measurement

- The [Google-only tag](https://developers.google.com/tag-platform/gtagjs) already has its Analytics destination. Set send_page_view to false on the initialization tag. Keep the site’s set command before js and emit one explicit page_view. An extra config command or automatic page view can double-count visits. Recheck two distinct paths in Realtime pages after publishing either side of this change.
- Keep [enhanced measurement](https://support.google.com/analytics/answer/9216061) off. The site explicitly sends one canonical page URL and curated interactions. Avoid duplicate automatic links, searches and scroll events. Keep ad features off.
- Use fixed public campaign names. A supported example is `?utm_source=youtube&utm_medium=video&utm_campaign=trailer`. The allowlists are in assets/analytics.js. Never put personal identifiers in campaign links.
- Preserve data-game on cards and stories, data-topic on interactive help, data-search for searches and data-store for public product links. Use stable labels from the public page.
- No Analytics script loads on localhost, a mirror, a privacy page or an unknown path. Use the offline tests to inspect commands. In production, verify one consenting visit in Realtime, then withdraw through Cookie settings. Keep report data and screenshots private.
