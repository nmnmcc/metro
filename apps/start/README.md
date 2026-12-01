# Start

A re-creation of the Windows 8.1 Start screen built with `@nmnmcc/metro`. It opens the other eleven demo apps with the classic launch flip and keeps them running, so going back to an app resumes it where you left it. The user (Robin Calloway), every tile update and every pattern are made up; app logos use Remix Icon paths, and photos come from `apps/shared/photos`.

## What it covers

- **Start**: the Light "Start" title on the 120 px guide, the account (name and a drawn portrait, with a menu), Power (Sleep, Shut down, Restart) and Search at the top end. Groups of small, medium, wide and large tiles pan sideways; the mouse wheel pans too, and the background pattern moves at a quarter of the speed. Tiles fly in, a column at a time, whenever Start appears.
- **Live tiles** (the `LiveTile` layouts with their slide, peek and cycle motion): Mail (unread badge, sender and subject), Calendar (next event and date), People (portrait mosaic), Weather (temperature and forecast over a photo), News (headline banners), Travel (destination peeks), Music (now playing), Reader (recent document), Reading List (count), Notes (recent page) and Paint (recent painting). Desktop, Photos, Store, PC settings and Web fill out the screen and say they aren't part of the demo.
- **Launching**: a click, a tap or Enter tilts the tile, then the tile turns on its vertical axis while it grows toward the centre. At the edge-on moment the app's splash screen (its colour with its logo) turns the rest of the way while it grows to fill the screen. The app loads in a frame behind the splash, and the splash fades once the frame has loaded. A running app skips the splash and zooms in. All of it is transform and opacity on the Web Animations API with Metro's curves; with reduced motion the switch is instant.
- **Going back**: the Start key on its own or Ctrl+Esc, the Start charm, or the bottom-start hot corner (a Start thumbnail). The app shrinks and fades while the tiles fly in. The top-start corner shows the last app; moving down the edge opens the switcher of running apps (also Ctrl+Alt+Tab).
- **Apps view**: the arrow under the tiles (or Ctrl+Tab) slides it up. Sort by name, category or most used; Semantic Zoom over the groups; a search box. Right-click or Space selects apps for Pin to Start or Unpin from Start.
- **Customize**: right-click, Ctrl+click, Space or a slide down selects tiles. Drag a tile straight away to move it; a click without movement still opens it. While a tile is dragged, the gaps between and after the groups open to start a new group. In Customize, Space picks up a tile and the arrow keys move it; moving it past the end of its group starts a new group, Space drops it and Esc puts it back. The bottom app bar offers Unpin from Start, Resize (the sizes the tile supports), Turn live tile off or on, Customize (name groups) and Clear selection. Layout, sizes and live settings stay in `localStorage`.
- **Settings charm**: Personalize (seven original patterns, background and accent colours), Tiles (Show more tiles, Clear personal info from my tiles), Options (Use system setting, Light or Dark for the Apps view, panes, menus and the app bar), About and Privacy.
- **Keyboard**: arrow keys move between tiles, Enter opens, Space selects (in Customize, Space picks up a tile to move), and typing anywhere on Start opens Search with what you typed.
- **Phones**: a vertical Windows Phone 8.1 tile grid; swipe left or use All apps for the list.

## How launching finds the apps

Each app runs in its own full-screen frame:

| Mode | Address |
| --- | --- |
| `pnpm dev` | `http://localhost:<port>/` — Mail 5176, Calendar 5173, People 5180, Weather 5179, News 5177, Travel 5178, Music 5182, Reader 5183, Reading List 5175, Notes 5174, Paint 5181 |
| Built (Storybook) | `../<folder>/`, since Storybook serves every demo at `demos/<folder>/` beside `demos/start/` |

In dev the frames are cross-origin, so the keys inside an app belong to the app; use the bottom-start hot corner to come back. In the built site the frames share the origin, and Start also listens for the Start key and Ctrl+Esc inside them.

## Run it

```sh
pnpm --filter @nmnmcc/metro-start dev     # Start alone on port 5184
pnpm dev                                  # every demo, so the tiles open real apps
pnpm --filter @nmnmcc/metro-start build
```

To try launching from a build, serve a folder that holds each app's `dist` as `<folder>/` and Start's as `start/`, as `pnpm build:apps` does for Storybook.
