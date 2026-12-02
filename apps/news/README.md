# News

A re-creation of the Windows 8.1 News app with Metro. All articles, people and publishers are fictional; photos come from `apps/shared/photos`.

## What it covers

- **Daily** hub: a full-height lead photo with rotating lead stories, then Top Stories, World, Nation, Business, Technology, Science, Entertainment, Sports, Health and Lifestyle. Each section mixes a large photo tile, smaller tiles, accent text tiles and text headlines with source and time. Section headers open the section page. Semantic Zoom (Ctrl + Minus, Ctrl + wheel, pinch or the zoom-out button) shows a grid of sections.
- **Top navigation bar** (right-click, Win+Z, edge swipe or the "…" button): Daily, My News, Sources, Topics. The bottom app bar opens with it.
- **My News**: one section per followed topic, a reading list, an "Add a section" tile and flyout, and a context menu to move or remove a section. Saved on this device.
- **Sources** and **Topics**: grouped tiles (text wordmarks for publishers) with Semantic Zoom over the groups; each opens a front page.
- **Reader**: title, deck, byline, lead photo with caption, body in columns that pan sideways, a pull quote, related articles and Next article. Previous and Next arrows at the edges, arrow keys at the ends of the article (Ctrl + arrow anywhere). Bottom bar: Previous, Next, Text size, Reading list, Pin to Start, Refresh.
- **Settings charm**: Options (text size, theme, show images, refresh), About, Privacy statement. Search charm searches the edition.
- Loading dots on first load and on refresh.

## Layouts and themes

- Wide (≥ 64em and ≥ 36em tall): browsing pages pan sideways. At 1366 × 768, the title baseline is 100 px, the content starts at 140 px, and the start margin is 120 px.
- Search results scroll down at every size so the results can follow the search field and a wrapping title.
- Narrow and snapped (down to 320 px): sections stack and scroll down; the reader is one column.
- Phone (coarse pointer, < 40em): a panorama on Daily, phone page headers and the phone app bar, which also carries navigation and settings.
- Light and dark: follows the system by default; Options → Theme overrides it. Photos keep their dark scrims and light headlines in both themes.

## Run

```sh
pnpm --filter @nmnmcc/metro-news dev      # http://localhost:5177
pnpm --filter @nmnmcc/metro-news build
pnpm --filter @nmnmcc/metro-news check
```
