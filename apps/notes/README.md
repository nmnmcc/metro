# Notes

A Metro re-creation of the Windows 8.1 touch-first notebook app: notebooks, coloured section tabs and pages, free-form note containers, ink, and the radial menu. It uses original sample content and the shared demo photos.

## What it covers

- **Navigation pane** at the start edge. The notebooks list (with cover colours and Recent notes) or a notebook's sections as coloured tabs, next to the section's pages. Subpages are indented. **+ Notebook**, **+ Section** and **+ Page** sit at the foot of each column, and the search button searches every notebook. Right-click or press and hold a row for Rename, Change color, Make subpage, Pin and Delete. The round button beside the page title collapses the pane, and the Options setting remembers the choice.
- **Page canvas**: the title, with the date and time it was created below it in muted text. Click anywhere to start a note container there. Drag a container's top bar to move it and its end edge to resize it (with the keyboard, use the arrow keys on those handles and Delete). Notes hold bold, italic, underline, strikethrough, highlight, font colour and size, bullets, numbering, indent, To Do / Important / Question tags (Ctrl+1 cycles To Do), tables with Add row, Add column, Delete row and Delete column (Tab moves between cells), pictures and links.
- **Radial menu**: a round button follows the caret. It opens a ring of eight wedges: Undo, Bold, Font, List, To Do, Highlight, Copy and Insert. A wedge's outer arrow opens its sub-ring, and font size, font colour and highlight colour are dials. Use it with a mouse, touch or pen (tap a wedge, or press the button and flick outward), or with the keyboard: Shift+F10 or the Menu key opens it, the arrow keys move around the ring, Enter runs a wedge, and Escape steps back. It is the shared `RadialMenu` from `@nmnmcc/metro-overlays`, so it uses menu, menuitem, menuitemcheckbox and menuitemradio semantics, and each sub-ring is named after its wedge.
- **Ink**: Draw in the bottom app bar switches to pen, highlighter and eraser, with colour and thickness, and the radial menu changes to ink tools. A pen draws on the page even outside Draw mode (this can be turned off in Options).
- **Bottom app bar** (right-click the canvas or use the … button): Undo and Redo; Draw, Picture, Table; Pin to Start and Delete page; New page.
- **Themes**: light and dark, following the system by default. Options → Theme overrides it and is saved. Automatic ink and font colour follow the theme's text colour, and highlights keep dark text in the dark theme.
- **Settings charm**: Options (theme, show navigation, default notebook, pen behaviour, radial button), Accounts, About and Privacy. The Search charm suggests page titles.
- Every change autosaves to `localStorage`. The page header shows "Saving…" and then "Saved", and a warning appears when storage is full or unreadable.

## Editing

Each note container is the shared `RichTextEditor` with the `richTextTables`, `richTextImages` and `richTextMarkers` extensions (`src/note-content.ts`), so a note's document holds formatted text, lists, links, tables, pictures and the To Do, Important and Question tags. The radial menu runs the editor's commands on the note that last had focus (`src/editing.ts`). Each note saves its document as JSON; notes saved as HTML by earlier versions open as before. The page keeps one undo history across notes, ink and containers, so the editors run with `history={false}`, and paste keeps only the text.

## Layouts

- Wide windows (1366 px and up): two navigation columns beside the page.
- Medium windows: narrower navigation columns.
- Narrow and snapped windows (under 42em) and phones: notebooks, pages and the page are separate screens with Back, and the browser's Back works too. Note containers stack in one column.

## Run

```sh
pnpm --filter @nmnmcc/metro-notes dev        # http://localhost:5174
pnpm --filter @nmnmcc/metro-notes build
pnpm --filter @nmnmcc/metro-notes test:e2e   # Playwright and axe
```
