# Reading List

A re-creation of the Windows 8.1 Reading List app with Metro for the web. Everything it shows is original: the
articles and sources are made up and use `.example` addresses. The pictures come from `@metro-demo/photos` and
`src/images`.

## What it covers

- **Saved items by date.** Items are grouped into Today, Yesterday, Earlier this week, Last week, Earlier this month,
  Last month and Older. Each one shows a picture, or a purple block with the source's initial, then its title, source,
  saved time and a line of description. Semantic Zoom (pinch, Ctrl + wheel, Ctrl + Minus/Plus or the zoom-out button)
  shows the date groups as purple tiles. Picking a tile goes back to that group.
- **Categories.** The start edge lists All items, your categories with counts, "new category" and Recently deleted.
  Right-click or press and hold a category to rename or delete it. Narrow layouts use a header menu instead.
- **Reading side by side.** Opening an item shows it in a reading pane beside the list, as if the source app opened
  next to Reading List. Drag the divider or use the arrow keys on it to resize; Enter shrinks the list to its
  smallest size and back. The pane has Full width and Close. Back closes it. On narrow windows and phones the
  article opens as its own page with Back.
- **Selection.** Right-click, cross-slide, Ctrl or Shift+click, or Space selects items. The bottom app bar then shows
  Delete, Add to category (a flyout with your categories and a new-category field) or Remove from category, Clear
  selection and Select all. Delete also works from the keyboard. A notice offers Undo.
- **Recently deleted.** Deleted items stay for 30 days. You can restore them or delete them permanently (with a
  confirmation flyout).
- **Search** at the top end filters the current view by title, source, description and address.
- **Share target.** Add in the app bar opens the Share pane as if another app had shared a page to Reading List. It
  has a preview and fields for the title, address and source, a choice of picture, a category, and Add.
- **Settings charm** (hot corners, an edge swipe, Win+I, or Settings in the app bar's "…" menu) lists Options (sync and
  show thumbnails, and emptying Recently deleted), About and Privacy.
- **Light and dark.** The app follows the system theme by default. Options → Theme can choose Use system setting,
  Light or Dark, and the choice applies at once. The purple accent, the initial-letter blocks, the date tiles, the
  reading pane, the divider, the panes, the bars and the flyouts use theme tokens in both themes. This is a deliberate
  update to the original, which had only a light theme.
- Items, categories, deletions, settings (including the theme) and the divider position are saved in `localStorage`.

## Layouts

| Width                    | Layout                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------------- |
| Pane ≥ 900 px            | Title on the 120 px guide, categories (240 px), then the list 80 px further in           |
| Pane 600–900 px          | Header menu for categories above the list                                                |
| Pane < 600 px            | Single-column grouped list with a jump list on the group headers                         |
| Window < 640 px or phone | No side-by-side view; articles open as a page. Phones use the phone title and app bar    |

The list and the reading pane each sit in their own Metro provider, so each adapts to its own width like two snapped
apps.

## Run and build

- `pnpm dev`: start the app on port 5175.
- `pnpm build`: write a self-contained `dist/` with relative URLs. Storybook copies it under its own path.
- `pnpm check`: check types.
- `pnpm test:e2e`: build, serve and run the Playwright tests. They cover opening items, categories, deleting with
  undo and restoring, search, Semantic Zoom, persistence, the share target, Settings, the theme setting after a reload and the snapped
  layout. They run axe in both the light and dark system color schemes.

The overlays, collections and shell packages are resolved from the workspace sources through aliases in
`vite.config.ts` and `paths` in `tsconfig.json`.
