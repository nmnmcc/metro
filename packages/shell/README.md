# @nmnmcc/metro-shell

Metro app bars, charms, the status bar, toasts and host services for React 19.

```tsx
import { AppBar, AppBarButton, AppBarGroup, AppBarNavItem, CharmsBar, ShellProvider } from "@nmnmcc/metro-shell";
import "@nmnmcc/metro-shell/styles.css";
```

The CSS uses `@layer metro.shell`. All colors come from `@nmnmcc/metro-core` tokens, so the styles work in light, dark and forced colors.

## AppBar

```tsx
<AppBar label="Photo commands" canvasRef={canvas} start={<AppBarButton icon="check" label="Select all" keepOpen />} create={<AppBarButton icon="add" label="Add" />}>
  <AppBarButton icon="share" label="Share" />
  <AppBarMenuItem label="Settings" />
</AppBar>
```

- Desktop bars are manual popovers that slide in from their edge (`edge="top"` or `"bottom"`, the default). Commands that do not fit move into the "…" menu. On phones the bar stays at the bottom and shows up to four round buttons.
- **Opening.** The trigger, a right-click on the canvas, the shell shortcut (see [Keyboard shortcuts](#keyboard-shortcuts)) and an inward swipe from the top or bottom edge toggle the bar. Escape, a command, or an outside press (unless `sticky`) closes it, and focus returns to where it was.
- **Right-click.** `canvasRef` names the canvas. A right-click anywhere inside it toggles the bar, on tiles and sections too. Text fields, selected text, and elements marked `data-native-context-menu` keep the browser's menu. A handler that calls `preventDefault()` on `contextmenu` first, such as a selectable item, also keeps the event.
- **Trigger.** `trigger` (default `true` on desktop) renders the focusable "…" entry point. `triggerPlacement="corner"` pins it to the end corner of the bar's edge, above the canvas. The default, `inline`, leaves it in the page flow; place it with `triggerClassName`.
- **Icons.** `icon` takes a Metro icon name or any element, such as an `<svg className="metro-icon">` for a glyph outside the icon set.

### Reserving space

A desktop bar normally covers the edge of the canvas. A full-height layout whose last row must stay visible sets `reserveSpace`. While the bar is open it writes the bar's height to `--metro-bar-bottom-inset` (or `--metro-bar-top-inset`) on the nearest `MetroProvider`. Phone bars set it whenever they are fully opaque.

```css
.my-full-height-view {
  padding-block-end: var(--metro-bar-bottom-inset, 0px);
}
```

## AppBarGroup

Metro shows the top navigation bar and the bottom app bar together. Put both inside an `AppBarGroup` and leave out their `open` props. Any trigger, right-click, shortcut or swipe then opens and closes both.

```tsx
<AppBarGroup>
  <Page />
  <AppBar edge="top" label="Navigation" trigger={false}>
    <AppBarNavItem label="Home" image={<img src={home} alt="" />} current />
    <AppBarNavItem label="Destinations" image={<img src={map} alt="" />} href="/destinations" />
  </AppBar>
  <AppBar label="Page commands" canvasRef={canvas} triggerPlacement="corner">
    <AppBarButton icon="refresh" label="Refresh" />
  </AppBar>
</AppBarGroup>
```

- `open`, `defaultOpen` and `onOpenChange` control the shared state. `useAppBarGroup()` returns `{ open, setOpen }` (or `null` outside a group) for app commands that show or hide the bars.
- A bar with its own `open` prop keeps its own state.

## AppBarNavItem

A picture tile with a label band for the top navigation bar: one per hub, section or peer page. `image` fills the tile, and the accent color shows when there is no image. On an accent bar (`<AppBar appearance="accent">`, as in a calendar's view bar) tiles without an image take a darker or lighter shade of the accent, and labels and the current outline use the on-accent color. `current` outlines the tile and sets `aria-current="page"`. `href` renders a link. A client-side router can call `preventDefault()` in `onClick`. In the "…" menu and on phones it becomes a text item. Choosing it closes the bars.

## CharmsBar and ShellProvider

Render one `CharmsBar` inside a `ShellProvider`. Pages register Search, Share, Devices and Settings handlers with `useCharms()`. The bar opens from the end edge: from a hot corner, an inward swipe, the shell shortcut, or `charms.show()`. Search, Share, Devices and Settings open their panes from the same edge. Escape, a tap outside, or Back closes a pane. In a narrow viewport, the pane also offers Close.

## Keyboard shortcuts

Metro's shell shortcuts use the Windows logo key. Browsers report it as `Meta`. Windows reserves most of these shortcuts, so they reach the page only where the host passes them through, such as Linux desktops, remote sessions and kiosk shells. On Apple platforms ⌘ is `Meta` and belongs to editing and the browser, so the shell uses Control+Shift with the same letter there.

| Action | Windows and other platforms | macOS, iPadOS |
| --- | --- | --- |
| Open or close the app bars | Win+Z | ⌃⇧Z (Control+Shift+Z) |
| Open the charms | Win+C | ⌃⇧C |
| Search | Win+Q | ⌃⇧Q |
| Share | Win+H | ⌃⇧H |
| Devices | Win+K | ⌃⇧K |
| Settings | Win+I | ⌃⇧I |

The shortcuts work wherever focus is on the page. Why Control+Shift on Apple platforms:

- ⌘ combinations are undo, redo, cut, copy, paste, find and the browser's own commands.
- Control alone is used by the text-editing keys of macOS (⌃K, ⌃H, ⌃A and others).
- Option types characters, and Control+Option is the VoiceOver modifier.
- Control+Shift with these six letters has no editing, browser or screen reader binding.

Turn shortcuts off with `shortcut={false}` on `AppBar` and `shortcuts={false}` on `CharmsBar`. `shellShortcut(key)` returns the platform's label (`Win+I` or `⌃⇧I`) and its `aria-keyshortcuts` value (`Meta+I` or `Control+Shift+I`) for help text and settings pages.

## StatusBar and toasts

`StatusBar` shows the phone status bar with the clock, signal, network and battery. `ToastRegion` shows toasts from `useToasts()` or a `createToastQueue()`, at the top end on desktop and as a band at the top on phones.

## References

These sources show the behavior behind the components. Metro uses its own React and web APIs and names.

| URL | Documents |
| --- | --- |
| https://support.apple.com/en-us/102650 | Mac keyboard shortcuts: ⌘ and Control combinations taken by editing and the system |
| https://support.apple.com/guide/voiceover/welcome/mac | VoiceOver uses Control+Option as its modifier |
| https://www.w3.org/TR/wai-aria-1.2/#aria-keyshortcuts | `aria-keyshortcuts` values |
