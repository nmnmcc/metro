# @nmnmcc/metro-overlays

Metro flyouts, menus, context menus, dialogs, the settings pane and tooltips for React 19.

Native popovers (`popover="auto"` and `popover="hint"`) provide light dismiss and Escape. CSS anchor positioning
places them near the trigger, and `<dialog>` supplies modal focus and backdrop behavior.
`@nmnmcc/metro-motion` owns surface playback, including the phone swivel, context menu unfold and page zoom.
A new open or close request retargets the active animation, and only the current request may complete a modal
exit. Discrete top-layer transitions keep native popovers rendered through their Motion exit.

```tsx
import { ContextMenu, Dialog, Flyout, Menu, MenuItem, SettingsPane, Tooltip } from "@nmnmcc/metro-overlays";
import "@nmnmcc/metro-overlays/styles.css";
```

All rules live in `@layer metro.overlays`. Colors come only from `@nmnmcc/metro-core` tokens, so light, dark and
forced colors work without overrides. Every surface branches on `useMetroPlatform()`.

## Components

| Export | Use it for | Desktop | Phone |
| --- | --- | --- | --- |
| `Flyout` | Options, more information, short input, or a confirmation the user just asked for (METRO.md §5, §6.2) | Anchored light surface | Same, in the theme colors |
| `Menu`, `MenuItem`, `MenuCheckboxItem`, `MenuSeparator` | Related commands that do not fit on the canvas ("Sort") | Anchored white list | Same, in the theme colors |
| `ContextMenu` | Local commands for an object or a selection, at most five | White list above the pointer or finger | Full-width band, page zooms out |
| `Dialog`, `AlertDialog` | The app cannot go on until the user decides | Full-width band, centered | Top band with swivel |
| `SettingsPane` | Settings, account, help, about | End-edge panel, 346 or 646 px | Full screen |
| `Tooltip` | A short hint for a control | 400 ms hover, keyboard focus, press-and-hold | Same, in the theme colors |

### Shared behavior

- **Light dismiss.** Flyout, Menu, ContextMenu and Tooltip are native popovers: tapping or clicking outside, or Esc,
  closes them. The settings pane is a modal `<dialog closedby="any">` whose transparent backdrop closes it on click
  (with a click-position fallback where `closedby` is missing).
- **Focus.** Focus moves into the surface when it opens (first focusable element of a flyout, first enabled menu
  item, the Back button of the settings pane, the safe action of a dialog) and returns to where it was when it closes.
  Modal dialogs make the page inert (`showModal()`).
- **Placement.** `top` (the default for anchored surfaces), `bottom`, `start` and `end`; `start` and `end` follow the
  writing direction. Surfaces flip to the opposite side when there is no room and stay 4 px from the anchor.
- **Desktop surfaces are white.** On desktop, flyouts, menus, the context menu and tooltips are drawn white with a
  black 2 px border in both themes, so they read as a layer above the canvas. A `display: contents` scope reuses the
  light theme tokens and recomputes the accent text color against white (4.5:1). On phones they follow the theme.
- **Motion** (METRO.md §8). Anchored surfaces slide 0.75 rem away from the anchor and fade in over 333 ms
  (`--metro-ease`) and fade out over 167 ms. Dialogs fade with their scrim on desktop and swivel on phones. The
  settings pane enters through the end edge over 550 ms and leaves through it over 333 ms. With reduced motion every
  change is immediate.

## Flyout

```tsx
<Flyout title="Delete this album?" trigger={(props) => <Button {...props}>Delete album</Button>}>
  {(close) => <Button onClick={() => { remove(); close(); }}>Delete</Button>}
</Flyout>
```

- Non-modal `<dialog popover="auto">` named by its optional `title` (`aria-labelledby`).
- Metrics: 2 px border, content padding 17 px top and 20 px elsewhere, 70 × 54 px minimum and 450 × 718 px maximum
  (always within the viewport), scrolls when taller.
- `placement="full"` centers the flyout in the window.
- Children can be a function that receives `close`, for one-shot commands that close the flyout once they run.

## Menu

```tsx
<Menu trigger={(props) => <Button {...props}>Sort</Button>}>
  <MenuItem onClick={() => sortBy("date")}>Date taken</MenuItem>
  <MenuCheckboxItem checked={captions} onCheckedChange={setCaptions}>Show captions</MenuCheckboxItem>
  <MenuSeparator />
  <MenuItem disabled>Rating</MenuItem>
</Menu>
```

- `role="menu"` popover; items are buttons with `menuitem` / `menuitemcheckbox` roles and roving focus.
- Keyboard (WAI-ARIA menu pattern): ArrowDown or ArrowUp on the trigger opens on the first or last item; arrows move
  and wrap, skipping disabled items; Home and End jump; printable keys type ahead (500 ms buffer, a repeated letter
  cycles); Enter or Space activates; Esc or Tab closes and focus returns to the trigger.
- Activating an item runs `onClick` and closes the menu (`event.preventDefault()` keeps it open). A checkbox item
  toggles and closes.
- Metrics: 2 px border, 5 px above and below the list. Items are semibold 14.667 px (the caption token) with padding
  10 / 20 / 12 px and at least a 48 px input area (METRO.md §7.1); hover and keyboard focus fill with the hover token,
  pressing inverts to the pressed token, disabled items use the disabled token. A check mark is a 16 px glyph with a
  10 px gap; when any item can be checked, every label keeps that 26 px indent. Separators are 1 px rules with
  9 / 20 / 10 px around them.

## ContextMenu

```tsx
<ContextMenu label="Photo actions" items={<><MenuItem onClick={open}>Open</MenuItem><MenuItem>Delete</MenuItem></>}>
  <PhotoTile photo={photo} />
</ContextMenu>
```

- Opens by right-click, by press-and-hold with touch or pen (500 ms on desktop, 1 s on phones; 10.2 px of movement
  cancels the hold, and the click that ends a hold is suppressed), by Shift+F10 or the Menu key on the focused owner,
  or by the app (`open` plus `anchor`, a point or a selection rectangle in viewport coordinates, with `placement`
  `above` (default), `below`, `start` or `end`).
- Text fields, `contenteditable` and anything inside `[data-native-context-menu]` keep the browser's clipboard menu.
- At most five commands (METRO.md §5); more throws a `RangeError`.
- **Desktop:** the menu (menu metrics above) sits just above the pointer or finger, centered on it, so the hand never
  covers it, and flips below when there is no room. For a selection or a keyboard request it opens on the preferred
  side of the rectangle.
- **Phone:** a full-width band in the text color with canvas-colored items (semilight 32 phone px, padding 25 / 10,
  list padding 18 above and 28 below, a 2 px canvas rule plus a 2 px band on each side). Portrait placement: directly
  below the owner if it fits, else directly above it, else at the finger, else pinned to the bottom (or to the top
  when taller than the screen). Landscape: a full-height column 480 phone px wide on the half away from the finger.
  It unfolds: a thin bar grows across the screen from the start edge (0–300 ms, linear), then the items open downward
  (300–420 ms), and the far edge rule appears at 410 ms. Meanwhile the page zooms out about the screen center to 94 %
  and fades 30 % toward the canvas over 420 ms on an exponential ease-in-out (exponent 2, sampled exactly into a
  `linear()` easing). The owner stays lifted above the shade at full size and brightness. Closing removes the menu at
  once and zooms the page back in over the same 420 ms. A tap outside or Back (Esc) closes it; the tap never reaches
  the page.

## Dialog

```tsx
<Dialog
  title="No internet connection"
  actions={[{ label: "Try again", onAction: retry }, { label: "Close" }]}
  defaultAction={0}
  cancelAction={1}
  open={open}
  onOpenChange={setOpen}
>
  Check that you're connected, then try again.
</Dialog>
```

- Modal `<dialog>` opened with `showModal()`: the page behind is inert and dimmed by `--metro-scrim`. `role` is
  `dialog` by default; `AlertDialog` (or `role="alertdialog"`) is for errors and confirmations that interrupt.
- One to three actions on desktop, one or two on phones (typed as a one-to-three tuple; a third action on a phone
  throws a `RangeError`). Without `actions` the dialog has a single Close action (`closeLabel`).
- `defaultAction` (default: the first) runs on Enter when focus is not on another button and is drawn in the accent
  color on desktop. `cancelAction` runs on Esc and Back (`closedby="closerequest"`); with one action it is that
  action; with several and no cancel action, Esc does nothing (`closedby="none"`).
- Initial focus is the cancel action (or the default action when there is none), so a stray key press cannot
  confirm a dangerous action (METRO.md §6.2). Focus is trapped and returns to the opener on close.
- Both bands use the chrome color so they stand out from the scrim in either theme.
- **Desktop:** a full-width band centered vertically in the app window; title (light, 26 px title token) and message
  in a centered column (at most 680 px, the middle half of a 1366 px screen), actions at the end edge, 10 px apart,
  each at least 120 px wide. Fades in over 333 ms with the scrim; fades out over 167 ms.
- **Phone:** a band across the top of the screen in the chrome color. Title semibold 32 phone px (margin 8 above,
  24 at the sides), message semilight 22.667 (11 above), 18 below the text, two half-width buttons (24 phone px
  inset and apart, 3 px borders, semibold 25.333). It swivels in about its horizontal axis and swivels out before it
  closes; the scrim (60 % of the canvas color) fades.

## SettingsPane

```tsx
<SettingsPane title="Options" icon={<img src={logo} alt="" />} open={open} onOpenChange={setOpen}>
  …
</SettingsPane>
```

- Full-height modal `<dialog>` at the end edge (right in left-to-right layouts, left in right-to-left ones),
  `width="narrow"` (346 px, default) or `"wide"` (646 px); full screen on phones.
- Header: 80 px tall in `headerBackground` (default: the accent; use the app's brand color, the same as its launch
  tile) with `headerForeground` text (default: the on-accent token), holding Back, the title and an optional 30 × 30
  logo. The inner edge has a 1 px border in the header color 20 % darker (relative color syntax).
- Back runs `onBack` (for example to return to a list of settings) or closes the pane. Esc and a click outside close
  it; focus returns to where it was.
- Content scrolls under the header with 40 px side padding and 39 px at the bottom. Changes apply at once; there is
  no Save button.
- Slides in from the edge over 550 ms (`--metro-ease`) and out through it over 333 ms (`--metro-ease-in`).

## Tooltip

```tsx
<Tooltip content="Add to favorites" trigger={(props) => <IconButton {...props} icon="favorite" label="Favorite" />} />
```

- `popover="hint"` (falls back to `manual`), `role="tooltip"`, referenced by the trigger's `aria-describedby`.
- Shows after 400 ms of mouse hover, 400 ms after keyboard focus, or after a 400 ms touch or pen press-and-hold.
  Hides when the pointer leaves (after a 100 ms grace period so it can be hovered), on blur, on Esc, on a mouse
  press, and when the finger lifts; the click that ends a hold does not activate the control.
- Gap to the trigger: 12 px for keyboard, 20 px for mouse, 45 px for touch so the finger never covers the text.
- Metrics: 12 px text, padding 6 / 10 / 7 px, 2 px border in the muted token, square corners. Fades in and out
  without moving.
- It does not hide itself after a timeout: WCAG 1.4.13 requires hover and focus content to stay until dismissed.

## Decisions

- Menu keyboard support is a small, tested implementation of the WAI-ARIA menu pattern on native popovers rather
  than a state machine library, because the platform already provides light dismiss, Esc, the top layer and focus
  return; only arrow keys, Home/End and type-ahead are added.
- Overlays are declarative; there is no promise-returning imperative API. A dialog is rendered with `open` and
  reports through `onAction` and `onOpenChange`.
- The phone back key is mapped to Esc (the close request every surface already handles).

## References

These document the experience the components reproduce. They are used only for observed behavior, metrics and
colors; no API shape or name is taken from them.

| URL | Documents |
| --- | --- |
| https://learn.microsoft.com/en-us/previous-versions/windows/apps/dn531038(v=win.10) | Flyout surface: 2 px border, 20/17/20/20 padding, 70 × 54 to 450 × 718 limits, white surface with black border in both themes |
| https://learn.microsoft.com/en-us/previous-versions/windows/apps/dn531042(v=win.10) | Menu surface: 5 px list padding, same limits and colors |
| https://learn.microsoft.com/en-us/previous-versions/windows/apps/dn531041(v=win.10) | Menu items: 10/20/12 padding, semibold 14.667 px, hover/focus, pressed and disabled colors, 26 px check indent |
| https://learn.microsoft.com/en-us/previous-versions/windows/apps/dn531043(v=win.10) | Menu separator: 1 px rule with 9/20/10 spacing |
| https://learn.microsoft.com/en-us/previous-versions/windows/apps/dn531044(v=win.10) | Checkable menu item: 16 × 14 check mark with a 10 px gap |
| https://learn.microsoft.com/en-us/previous-versions/windows/apps/jj709932(v=win.10) | Tooltip: 12 px text, 10/6/10/7 padding, 2 px border, white in both themes, fade in and out |
| https://learn.microsoft.com/en-us/previous-versions/windows/apps/dn518235(v=win.10) | Theme colors for flyouts, menus, tooltips and the settings pane header in both themes |
| https://learn.microsoft.com/en-us/previous-versions/windows/apps/dn386878(v=win.10) | Flyouts are shown only in response to a tap or click and are always dismissed by tapping outside |
| https://learn.microsoft.com/en-us/uwp/api/windows.ui.popups.messagedialog | Message dialog: up to three commands on desktop and two on phones, default (Enter) and cancel (Esc) commands, a dimmed and blocked page |
| https://learn.microsoft.com/en-us/uwp/api/windows.ui.popups.popupmenu | Context menu: shown at a point or above a selection, at most six commands (Metro guidance narrows this to five) |
| https://marcominerva.wordpress.com/2013/08/05/adding-settings-to-windows-8-1-store-apps-with-the-new-settingsflyout-control/ | Settings pane widths: 346 px narrow, 646 px wide |
| https://apprize.best/c/windows_1/9.html | Settings pane guidelines: full height, 80 px header with Back, title and 30 px logo in the tile color, border 20 % darker, light dismiss, no commit buttons |
| https://github.com/timheuer/callisto | A period recreation of the full-width dialog band and the settings pane header |
| https://dlaa.me/blog/post/10063348 | Phone context menu: press-and-hold, the page zooms out behind the menu |
| https://www.smartdomotik.com/2011/08/19/wp7-contextmenu-in-depth-part1-key-concepts-and-api/ | Phone context menu behavior: placement relative to the owner and the finger, closing by tap outside and Back |
| https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/ | Menu button and menu keyboard pattern |
| https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/ | Modal dialog focus and keyboard |
| https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html | Tooltips stay until dismissed (no timeout) |

Observed values without a public page (measured from period apps and recreations): the phone context menu's unfold
timing (300 ms across, 120 ms down), page zoom (94 %, 30 % shade, 420 ms, exponential ease-in-out with exponent 2),
band metrics (semilight 32, padding 25/10, list padding 18/28) and portrait/landscape placement rules; the phone
message band's metrics (title 32 semibold, message 22.667 semilight, 24 px insets, half-width buttons, 60 % canvas
scrim) and its swivel; tooltip timings (400 ms hover and touch, offsets 12/20/45 px).
