# Metro UI

Metro is a React 19 component library based on the [Metro design rules](docs/METRO.md). UI SDK handles state, keyboard input, and ARIA for complex controls. Links, buttons, fields, and file pickers use built-in browser elements. Motion uses UI SDK's open and close states, CSS transitions, and browser animations.

## Try Metro

Open [Storybook on GitHub Pages](https://nmnmcc.github.io/metro/) to use the components. Pick **Demo Apps** in the sidebar to open a full app.

The demo apps re-create the information design, navigation, commands and motion of the Windows 8 and 8.1 inbox apps with Metro components. All their text, data, artwork and icons are original. They update the originals in one limited way: every app supports both light and dark themes. Each app follows the system theme by default, and its Settings pane offers Light or Dark.

| App | Local address | What you can do |
| --- | --- | --- |
| [Start](https://nmnmcc.github.io/metro/?path=/story/demo-apps--start) ([source](apps/start)) | `http://localhost:5184` | Open every demo from a Start screen of live tiles. Each tile flips into the app's splash screen. Return with the Windows key, Ctrl+Esc or the bottom corner. Switch between running apps, browse the Apps view, and rearrange, resize and personalize tiles. |
| [Mail](https://nmnmcc.github.io/metro/?path=/story/demo-apps--mail) ([source](apps/forum)) | `http://localhost:5176` | Read mail in three columns: folders, the message list and the reading pane. Reply, forward, flag, move, sweep and mark mail as junk. Compose with formatting and attachments. Drafts save as you type. |
| [Calendar](https://nmnmcc.github.io/metro/?path=/story/demo-apps--calendar) ([source](apps/todo)) | `http://localhost:5173` | Switch between What's next, Day, Work week, Week and Month from the top app bar. Page through dates, add an event from a quick flyout, and edit every detail, including repeats, on the event page. |
| [People](https://nmnmcc.github.io/metro/?path=/story/demo-apps--people) ([source](apps/people)) | `http://localhost:5180` | Pan across favorites and an A–Z contact list, or zoom out to the letters. Open a contact to act on them, edit or add contacts, and follow What's new from fictional networks. |
| [Weather](https://nmnmcc.github.io/metro/?path=/story/demo-apps--weather) ([source](apps/weather)) | `http://localhost:5179` | See current conditions over a photo that matches the weather, plus 10-day, hourly, map and historical sections. Save places, open World Weather, and switch °C/°F. |
| [News](https://nmnmcc.github.io/metro/?path=/story/demo-apps--news) ([source](apps/news)) | `http://localhost:5177` | Pan across the Daily edition and its sections, then read articles laid out in columns that pan sideways. Build My News from topics, and browse fictional sources. |
| [Travel](https://nmnmcc.github.io/metro/?path=/story/demo-apps--travel) ([source](apps/travel)) | `http://localhost:5178` | Browse featured destinations, regions and 360° panoramas. Each destination has photos, attractions, hotels, restaurants, a map and a travel guide. Search for flights and hotels. |
| [Music](https://nmnmcc.github.io/metro/?path=/story/demo-apps--music) ([source](apps/music)) | `http://localhost:5182` | Browse the now playing, collection and spotlight sections. Play original synthesized tracks with shuffle, repeat and an up-next queue, and build playlists. |
| [Reader](https://nmnmcc.github.io/metro/?path=/story/demo-apps--reader) ([source](apps/magazine)) | `http://localhost:5183` | Open documents and read them as single pages, page spreads or one continuous scroll. Zoom, find text, rotate, and add bookmarks, highlights and notes. |
| [Reading List](https://nmnmcc.github.io/metro/?path=/story/demo-apps--reading-list) ([source](apps/blog)) | `http://localhost:5175` | Save articles through a simulated share pane, sort them into categories, and read them beside the list. Deleted items stay in Recently deleted until you restore them. |
| [Notes](https://nmnmcc.github.io/metro/?path=/story/demo-apps--notes) ([source](apps/notes)) | `http://localhost:5174` | Organize notebooks, coloured section tabs and pages. Click anywhere on a page to write, format text from the radial menu, and draw with pen and highlighter. |
| [Paint](https://nmnmcc.github.io/metro/?path=/story/demo-apps--paint) ([source](apps/ink)) | `http://localhost:5181` | Paint with watercolour, oil, pastel, pencil and a palette knife on textured paper. Mix colours on the palette, let paint dry or dry it at once, and paint over photos or line-art templates. |

Every app saves its state in the current browser. Paint stores paintings in IndexedDB; the others use local storage. In Storybook, Start opens the other demos from the same site. When you run it with `pnpm dev`, it opens each app's own dev server, so start the apps you want to launch as well.

## Run locally

```sh
pnpm install
pnpm dev
```

Run `pnpm dev` at the root to start all apps, or in an app folder to start that app alone. Run `pnpm storybook` to open Storybook at `http://localhost:6006`. It builds the demos when it starts. Start Storybook again after you change demo code, or use the app's own dev server while editing the app.

```sh
pnpm check
pnpm build
pnpm build:apps
pnpm --filter @nmnmcc/metro-todo exec playwright install chromium webkit
pnpm test
pnpm test:e2e
```

`pnpm build` writes the library's ESM files, type declarations, and CSS. `pnpm build:apps` writes the apps and Storybook to their own `dist/` folders. The Storybook output includes the standalone apps under `demos/`. GitHub Actions builds and publishes that output on pushes to `main`. You can also run the **Deploy Storybook** workflow by hand.

The TypeScript checks use strict mode, exact optional property types, checked index access, explicit returns on all required paths, and isolated declarations for the library.

## Use Metro in React

```tsx
import { Button, Checkbox, MetroProvider, Page } from "@nmnmcc/metro";
import "@nmnmcc/metro/styles.css";

export function ImportPage() {
  return (
    <MetroProvider>
      <Page title="Import photos">
        <form action="/import" method="post" encType="multipart/form-data">
          <label htmlFor="photos">Photos</label>
          <input id="photos" name="photos" type="file" accept="image/*" multiple />
          <Checkbox name="keep-date" label="Keep the original dates" defaultChecked />
          <Button type="submit" variant="primary">Import</Button>
        </form>
      </Page>
    </MetroProvider>
  );
}
```

Use `MetroProvider` to set writing direction and theme variables. The root provider follows the system's light or dark theme by default. A nested provider gets its parent's theme by default. On desktop and phone, set `theme="light"` or `theme="dark"` to pick a theme, or `theme="system"` to follow the system. Set `lang` and `dir` on the root document. Keep any state needed to open an overlay where it can last through a component render. Translate button, link, choice, and status text as well as image descriptions. Use `Intl` to format data. After changing theme colors, check contrast against the actual background in each state.

| Task | Exports |
| --- | --- |
| Pages, layout, text, and links | `MetroProvider`, `Page`, `Text`, `Button`, `IconButton`, `Link`, `ContentTile`, `Icon` |
| Input, choice, and switching views | `Checkbox`, `RadioGroup`, `Switch`, `Slider`, `Select`, `TextField`, `Tabs` |
| Page and item commands | `AppBar`, `Menu`, `ContextMenu`, `Flyout`, `Tooltip`, `Dialog`, `AlertDialog` |
| Waiting, feedback, and notices | `Notice`, `ProgressBar`, `ProgressRing`, `useTask`, `publishHostNotice`, `watchNoticeExpiry`, `browserNotificationAdapter` |
| Collections, browsing, and going back | `Hub`, `HubSection`, `PanRegion`, `SemanticZoom`, `ListView`, `GridView`, `animateCollectionChange`, `moveItem`, `Frame`, `RouterLink` |
| Host services | `browserHost`, `useHostStart`, `useResume`, `resolveLaunchTile` |

### Collections and state

- For a wide Hub, put `HubSection` children in a `Hub` inside `Page axis="responsive"`. `Hub` provides the pan region. Give each content item a stable `data-metro-anchor`. Use a stable `data-metro-focus` or `id` for actions that should get focus back.
- Use `Frame` with TanStack Router to restore the scroll position, content anchor, and focus for each browser history entry. Use `RouterLink` to keep normal link actions such as opening in a new tab. Save app data such as fields, filters, sort order, and the media position for each visit as needed.
- Give `SemanticZoom` the groups from one collection. Set each group ID as a `data-metro-anchor` in the item view. When users pick a group in the overview, bring that group and a suitable focus target into view. Choose group sizes so that users can read the overview in three screens.
- In a collection with one scroll axis, `ListView` and `GridView` can use Cross-slide to select items. Give users a visible way to select items too. When building a custom gesture, check its limits against the supported devices' PPI, drawing scale, and actual touch behavior. Keep both pan directions for content that scrolls on two axes.
- Mark nodes with `data-metro-motion-item` and use `animateCollectionChange` when you add, remove, or move items. Turn on `reorderable` in `ListView` or `GridView` for drag and drop with a drop preview, return on cancel, and Alt+arrow keys to move items. Provide a visible keyboard command when users need one.

### Commands and feedback

- Keep the main task on the canvas. `AppBar` starts closed by default. Put selection commands in `start` and a New, Add, or Compose command with a plus icon in `create`. Aim for at most ten commands including Close. On narrow screens, commands can wrap and the bar can scroll. Use `reserveSpace` on a bar that stays open to leave room for the last row.
- Use up to five commands in a `ContextMenu`. Editable text keeps the browser's own context menu. Use `Menu` to group commands. Use `Tooltip` with icon buttons to give pointer and keyboard users a hint. If a tooltip and another overlay share a trigger, apply both sets of trigger props and join handlers that have the same name.
- A `Dialog` gives initial focus to its cancel action when one is set. When it closes, focus returns to its opener if it is still on the page. If an action removes the opener, give focus to a control that stays on the page. Use the `Flyout` close callback after a one-time command. Leave the flyout open while the user can still edit a setting.
- Use `TextField`'s `hint` and `error` for input help. Use `Notice` for a page problem the user can fix. Keep the surface mounted and change `open` to let its entry and exit motion finish. `useTask` passes an `AbortSignal` to the work and waits 500 ms before showing progress by default. Show the task name near the progress and show the result when it ends, is canceled, or fails.

### Host services

Use the host's way to go back, pick files, share, print, and change system settings when possible. `browserHost` offers Web Share when the browser supports it. `useHostStart` works with hosts that have a start screen. `useResume` lets the app refresh when the page comes to the front or returns from the back/forward cache. Give `resolveLaunchTile` a fixed square entry to show if the live tile expires, is invalid, is off, or would show private content.

Choose which events need a prompt host notice. Set `group` based on the time period and kind of event. Reuse the key so each update replaces the last notice in its group. Stop the last expiry watch before you update that group. Use the host's notice click handler to open the `href`. The browser adapter uses the app's installed service worker and can clear notices by group. Whether expiry can run while the host sleeps depends on what the app can do in the background.

[How Metro meets the design rules and how we test it](docs/CONFORMANCE.md) · [UI SDK docs](https://ui-sdk.dev/docs)
