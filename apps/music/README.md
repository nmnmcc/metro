# Music

A Metro re-creation of the Windows 8 Music app experience: an orange-red accent and lowercase hub sections. The original was dark only; this version follows the system light or dark theme (Settings → Preferences → Theme), while the full-screen now playing view stays dark like an immersive media view. Every artist, album, song and biography is fictional. Songs are generated in the browser (`src/synthesis.ts`, rendered in a worker), album art is drawn with SVG, and artist pictures come from the shared demo photos.

## What it covers

- **Home hub** (pans sideways at 80em and wider): now playing (large current-album tile, up-next tiles, play all music, play/pause and next tiles), my music (album tiles and a go to collection tile), spotlight, new releases, top albums and genres.
- **My music**: albums, artists, songs and playlists views with a sort list (A to Z, release year, date added, artist). Albums, artists and songs have Semantic Zoom (letter or group overview; Ctrl + Minus, Ctrl + wheel, pinch or the zoom-out button).
- **Album**: art, artist, year, genre, label, song count and length, numbered songs with times; Play album, Add to now playing, Explore artist.
- **Artist**: about, top songs, albums, biography and related artists.
- **Now playing**: drifting, cross-fading artist pictures (or an album mosaic), song, artist and album in large type, seek bar with elapsed and remaining time, Shuffle, Previous, Play/Pause, Next, Repeat (off, all, one) and a volume flyout; up next list.
- **Playlists**: create, rename, delete, add songs from any selection, remove and reorder (drag or Alt + arrow keys). Stored in `localStorage` with the collection and now playing list.
- **App bars**: a top navigation bar (Home, My music, Playlists, Now playing) and a bottom bar with transport, Shuffle and Repeat on every page, page commands (Pin to Start, Delete, Rename, Add to my music, New playlist, Save as playlist) and selection commands at the start edge (Clear selection, Play, Add to now playing, Add to playlist, Explore artist, Delete or Remove). An `AppBarGroup` opens and closes both bars together.
- **Charms**: Search (artists, albums and songs, with suggestions), Share (the current song) and Settings (Preferences, About, Privacy).

## Layouts

- 80em and wider: 120 px start guide, title baseline at 100 px, content from 140 px, hub sections 80 px apart.
- 48em to 80em: the hub stacks and scrolls down; grids keep their sideways pan.
- Below 64em, now playing puts playback controls before the up-next list.
- Below 48em (snapped, 320 px): one column, lists instead of grids, now playing stacks art, info, controls and up next.
- On short snapped canvases, now playing puts the cover beside the song details so playback stays within reach.
- Phone (coarse pointer below 40em): the phone app bar and 480-unit canvas.

## Run

```sh
pnpm --filter @nmnmcc/metro-music dev
pnpm --filter @nmnmcc/metro-music build
pnpm --filter @nmnmcc/metro-music check
```
