# Paint

A re-creation of the Windows 8 natural-media painting app, built with `@nmnmcc/metro`.

## What it covers

- **Home hub** that pans sideways: New painting (blank tile on the default paper, plus other papers), My paintings (thumbnails, newest first), Activities (original line-art pictures to paint in) and Photos (paint over a photo). Select paintings with right-click, Ctrl+click, Space or press-and-hold; the bottom app bar then offers Clear selection, Delete, Duplicate and Export. New painting sits at the end of the bar.
- **Painting view**: the canvas fills the screen above a tool palette with the drying indicator and hair-dryer action, Undo, a tray of brushes (oil, watercolor, pastel, pencil, palette knife, eraser), a size control, 18 paint wells and a mixing palette (tap a well, or drag paint onto the palette to mix; tap the mix to paint with it).
- **Paint simulation on the GPU** (WebGL 2): a wet layer of water, pigment and oil over a dry layer. Watercolor bleeds into wet paint, gathers at the drying edge and granulates in the paper's tooth. Oil is thick, shows bristle streaks and picks up wet paint already on the canvas. Pastel and pencil catch the tooth of the paper. Pressure changes size and opacity, and pen tilt widens pastel and pencil. Paint dries over time or at once with the hair dryer.
- **App bar** (right-click, Win+Z or swipe from the edge): Paper, Clear, Undo, Redo, Save picture, Share and New, plus a top bar with Home that opens and closes with it (`AppBarGroup`). Undo is unlimited within a session.
- **Storage**: paintings, wet paint included, autosave to IndexedDB with thumbnails and a full-size picture.
- **Settings charm**: Options (default paper and color, drying speed, theme, pen pressure), About and Privacy.
- **Theme**: follows the system by default; Options can set Light or Dark. All chrome uses theme tokens. Paper, paint, paint wells, the mix and thumbnails are content and keep their own colors.
- **Layouts**: wide hub at 80em and up; stacked hub below that. Under 900 px wide (snapped and phone) the palette becomes one row: brush, color, Undo and Dry, with brushes and colors in flyouts.

Keyboard: 1–6 choose a brush, [ and ] change the size, D dries, Ctrl+Z and Ctrl+Y undo and redo.

## Run it

```sh
pnpm --filter @nmnmcc/metro-ink dev      # http://localhost:5181
pnpm --filter @nmnmcc/metro-ink build
pnpm --filter @nmnmcc/metro-ink preview
```

Paint needs WebGL 2 with floating-point render targets; without them it shows a message instead of the canvas.
