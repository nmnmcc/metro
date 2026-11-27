# Metro UI

Metro is a React 19 component library based on the [Metro design rules](docs/METRO.md). UI SDK handles state, keyboard input, and ARIA for complex controls. Links, buttons, fields, and file pickers use built-in browser elements. Motion uses UI SDK's open and close states, CSS transitions, and browser animations.

## Try Metro

Open [Storybook on GitHub Pages](https://nmnmcc.github.io/metro/) to use the components. Pick **Demo Apps** in the sidebar to open a full app.

| App | Local address | What you can do |
| --- | --- | --- |
| [Todo](https://nmnmcc.github.io/metro/?path=/story/demo-apps--todo) | `http://localhost:5173` | Add, edit, and filter tasks. Use the context menu to act on one task and the bottom app bar to clear done tasks. You can undo a deletion. |
| [Notes](https://nmnmcc.github.io/metro/?path=/story/demo-apps--notes) | `http://localhost:5174` | Search and edit plain text notes. The app saves as you type. Use the app bar to pin or download a note. On a narrow screen, switch between the list and the editor. |
| [Field Notes](https://nmnmcc.github.io/metro/?path=/story/demo-apps--field-notes) | `http://localhost:5175` | Read articles about city life on static pages. Use the table of contents, topic filters, and search suggestions based on the full text. |
| [Commons](https://nmnmcc.github.io/metro/?path=/story/demo-apps--commons) | `http://localhost:5176` | Browse discussions in a Hub that pans sideways. Filter, post, vote, and comment. Pick up drafts you have yet to send. |

Todo, Notes, and Commons save your work in the current browser. Field Notes gets its articles from [posts.ts](apps/blog/src/posts.ts).

## Run locally

```sh
pnpm install
pnpm dev
```

Run `pnpm dev` at the root to start all four apps, or in an app folder to start that app alone. Run `pnpm storybook` to open Storybook at `http://localhost:6006`. It builds the demos when it starts. Start Storybook again after you change demo code, or use the app's own dev server while editing the app.

```sh
pnpm check
pnpm build
pnpm build:apps
pnpm --filter @nmnmcc/metro-todo exec playwright install chromium webkit
pnpm test
pnpm test:e2e
```

`pnpm build` writes the library's ESM files, type declarations, and CSS. `pnpm build:apps` writes the apps and Storybook to their own `dist/` folders. The Storybook output includes the four apps under `demos/`. GitHub Actions builds and publishes that output on pushes to `main`. You can also run the **Deploy Storybook** workflow by hand.

The TypeScript checks use strict mode, exact optional property types, checked index access, explicit returns on all required paths, and isolated declarations for the library. Library and demo type checks also check dependency declarations.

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
