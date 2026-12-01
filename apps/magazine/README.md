# Reader

A re-creation of the Windows 8.1 document reader, built with Metro for the web. Folder and package name stay `magazine` / `@nmnmcc/metro-magazine`.

## What it covers

- **Start page.** The title, a Browse tile (opens a text file or a picture from the device), and recent files with page thumbnails, name, folder and last-opened date, grouped by Today, Yesterday, Earlier this week, Last week, Earlier this month and Older. Select files (right-click, Ctrl+click, cross-slide) to show Remove from list and Clear selection in the bottom app bar.
- **Documents.** Five original sample files: three magazine issues on letter paper, reading group notes on A4, and a one-page tide table. Pages are fixed-size sheets on a dark surround.
- **Views.** Continuous (vertical scroll), One page and Two pages (swipe, drag on the surround, Page Up/Down, arrows, Home/End). Fit width and Fit page. Rotate turns every page 90°.
- **Zoom.** Ctrl+wheel, touchpad or touch pinch, Ctrl+Plus/Minus, Ctrl+0. Zooming out past the smallest size opens the semantic zoom page overview; pick a page to go back to it.
- **App bars.** Right-click, Win+Z or an edge swipe opens both bars. The top bar lists open files as thumbnails with Close and Open (+). The bottom bar has Find, View, Rotate, Info, Bookmarks, Notes and More (Save as, Print, Close file).
- **Find.** Ctrl+F, F3 or the Search charm. Shows the match count, previous and next, and highlights matches on the pages.
- **Annotations.** Select text to get Copy, Highlight and Add a note. Click a highlight to change its color or remove it. Note markers open the note. Highlights, notes, bookmarks, rotation, view and last page are kept per document in local storage.
- **Settings charm.** Options (theme: system, light or dark; default view; page shadows), About and Privacy statement.
- **Narrow and phone.** Below 500 px and on phones, files open in Continuous view fitted to the width. The start page becomes a vertical list.

## Run

```sh
pnpm --filter @nmnmcc/metro-magazine dev      # http://localhost:5183
pnpm --filter @nmnmcc/metro-magazine build
pnpm --filter @nmnmcc/metro-magazine preview
```
