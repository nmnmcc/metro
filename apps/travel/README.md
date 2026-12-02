# Travel

A Metro design study of a tablet-first travel guide, built with `@nmnmcc/metro` and its TanStack Router integration.

## What it covers

- **Home hub** that pans sideways: a full-bleed featured destination that cross-fades through five places (name, country, tagline, Learn more), then Favorites, Featured destinations, Panoramas (360° tiles), Magazine and Best of the web.
- **Top navigation bar** (right-click, Win+Z, edge swipe or the corner button): Home, Destinations, Panoramas, Flights, Hotels.
- **Destinations**: a grid grouped by region with Semantic Zoom to the regions (pinch, Ctrl + wheel, Ctrl + Minus, or the zoom-out button).
- **Destination hub**: hero photo, Overview, Photos (opens a full-screen photo viewer with captions and a slide show), Panoramas, Attractions, Hotels, Restaurants (rating, price level, description), a stylized map with pins, and the Travel guide (Overview, History, Getting around, monthly weather chart, currency converter). The bottom app bar has Pin to Start, Favorite and Home.
- **360° panorama viewer**: drag with momentum, wraps forever, arrow keys and side buttons.
- **Flights**: round trip or one way, airport suggestions, dates, travelers and class, then a sortable list of fictional airlines.
- **Hotels**: destination, dates, guests and rooms, then results with photo, rating, nightly and total price, a rating filter and sort.
- **Settings charm**: Options (theme: system, light or dark; temperature; distance units; display currency), About, Privacy statement.

All destinations, fares, hotels and articles are invented sample content.

## Layouts

- At least 80em wide and 48rem tall: hubs pan sideways on the wide grid (title baseline 100 px, content top 140 px, start margin 120 px).
- At smaller sizes: sections stack and scroll down; below 48em wide (snapped, 320–500 px) everything is one column with 20 px margins.
- Phones (coarse pointer, narrower than 40em): phone page header and an always-present app bar whose menu holds the sections.

## Run

```sh
pnpm --filter @nmnmcc/metro-travel dev      # http://localhost:5178
pnpm --filter @nmnmcc/metro-travel build
pnpm --filter @nmnmcc/metro-travel check
```

Photo credits are in `src/photos/CREDITS.md` and `apps/shared/photos/README.md`.
