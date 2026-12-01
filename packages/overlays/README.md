# @nmnmcc/metro-overlays

Metro flyouts, menus, context menus, dialogs, the settings pane and tooltips for React 19.

Native popovers (`popover="auto"` and `popover="hint"`) can close on an outside action or Escape. CSS anchor positioning puts them near their trigger. The native `<dialog>` handles modal focus and the backdrop.

`@nmnmcc/metro-motion` plays the animations, including the phone swivel, the opening of the context menu, and page zoom. A new open or close request picks up from the current position. Only the latest request can finish closing a modal. Discrete top-layer transitions keep popovers visible while they animate out.

```tsx
import { ContextMenu, Dialog, Flyout, Menu, MenuItem, RadialMenu, SettingsPane, Tooltip } from "@nmnmcc/metro-overlays";
import "@nmnmcc/metro-overlays/styles.css";
```

The CSS uses `@layer metro.overlays`. All colors come from `@nmnmcc/metro-core` tokens, so the styles work in light, dark, and forced colors. Each surface uses `useMetroPlatform()` to pick its layout and behavior.

## Components

| Export | Use it for | Desktop | Phone |
| --- | --- | --- | --- |
| `Flyout` | Options, more information, short input, or a confirmation the user just asked for | Anchored surface | Anchored surface |
| `Menu`, `MenuItem`, `MenuCheckboxItem`, `MenuSeparator` | Related commands that do not fit on the canvas ("Sort") | Anchored list | Anchored list |
| `ContextMenu` | Local commands for an object or a selection, at most five | List above the pointer or finger | Full-width band, page zooms out |
| `Dialog`, `AlertDialog` | Ask for a choice or confirmation before the app can go on | Full-width band, centered | Band that turns in from the top |
| `SettingsPane` | Settings, account, help, about | Panel at the end edge, 346 or 646 px | Full screen |
| `Tooltip` | A short hint for a control | 400 ms hover, keyboard focus, press-and-hold | Same, in the theme colors |
| `RadialMenu`, `RadialMenuItem`, `RadialMenuSpacer` | Formatting or drawing commands right beside the content, for mouse, touch, pen and keyboard | Round button that opens into a 300 px ring | Same |

### Shared behavior

- **Outside actions and Escape.** Flyout, Menu, ContextMenu, and Tooltip use native popovers. Tapping or clicking outside, or pressing Esc, closes them. The settings pane uses a modal `<dialog>`. A click on its clear backdrop closes it. It checks that the press and click both happen outside the panel.
- **Focus.** When the surface opens, focus moves to the first focusable thing in the flyout, the first enabled item in the menu, Back in the settings pane, or the safe action in the dialog. Focus returns to its earlier place on close. Modal dialogs use `showModal()` to make the page inert.
- **Presence.** UI SDK's panel binding (`bindPanel`) tracks each surface's entry and exit. It writes `data-open`, `data-closed`, `data-starting-style`, and `data-ending-style`, makes a leaving surface inert, and moves focus from a closing popover to its invoker. Dialogs and the settings pane stay in the top layer until the Metro exit keyframes finish. Popovers leave through the browser's `display` and `overlay` transitions.
- **Triggers.** `trigger` takes an element, such as `<Button>Sort</Button>`, or a function that renders one from the trigger props. An element is cloned with the props: the overlay's ids and ARIA win, `style` merges, and its own event handlers run first. Use an element to keep the trigger inline without a nested component.
- **Placement.** Anchored surfaces can use `top`, `bottom`, `start`, or `end`. The default is `top`. The start and end sides follow the writing direction. The surface stays 4 px from the anchor and uses the other side when it needs more room.
- **Theme.** Anchored surfaces use the nearest Metro theme through their portal host. The fill and outline make the overlay stand out from the canvas in both themes.
- **Landmarks.** Flyouts and dialogs are `<dialog>` elements. Menus and context menus render into the landmark around their trigger, such as `<main>` or a named `<section>`, so their items stay inside a landmark for assistive technology. Without a landmark inside the provider, they use the portal host. An `AppBar` measures its commands without a portal host, so a command's flyout or menu exists once.
- **Motion.** Anchored surfaces slide 50 px away from the anchor over 367 ms (decelerate) while they fade in over
  83 ms, and fade out over 83 ms. Dialogs fade with their scrim on desktop and swivel on phones. The settings pane enters from the end edge over 550 ms and leaves through the same edge over 333 ms. With reduced motion all changes happen at once.

## Flyout

```tsx
<Flyout title="Delete this album?" trigger={(props) => <Button {...props}>Delete album</Button>}>
  {(close) => <Button onClick={() => { remove(); close(); }}>Delete</Button>}
</Flyout>
```

- A non-modal `<dialog popover="auto">`. If it has a `title`, the title names it through `aria-labelledby`.
- Use a 2 px border and padding of 17 px above and 20 px on the other sides. The size runs from 70 × 54 px to 450 × 718 px within the viewport. Taller content scrolls.
- `placement="full"` centers the flyout in the window.
- `anchor` places the flyout against any element, or a ref to one, instead of its trigger: a calendar cell, an app bar command, or a marker at the point the user tapped. Without a trigger, focus returns to where it was before the flyout opened.
- Children can be a function that receives `close`. Use it to close the flyout after a command that runs once.

## Menu

```tsx
<Menu trigger={(props) => <Button {...props}>Sort</Button>}>
  <MenuItem onClick={() => sortBy("date")}>Date taken</MenuItem>
  <MenuCheckboxItem checked={captions} onCheckedChange={setCaptions}>Show captions</MenuCheckboxItem>
  <MenuSeparator />
  <MenuItem disabled>Rating</MenuItem>
</Menu>
```

- The popover has `role="menu"`. Its buttons have `menuitem` or `menuitemcheckbox` roles. One item at a time can take focus with Tab.
- On the trigger, ArrowDown opens the first item and ArrowUp opens the last. Arrow keys wrap and skip disabled items. Home and End go to the first and last enabled items. Type a letter or word to find an item. The text stays in the buffer for 500 ms, and repeated letters cycle through matches. Enter or Space runs the item. Esc or Tab closes the menu and focus returns to the trigger.
- Picking an item runs `onClick` and closes the menu. Call `event.preventDefault()` to keep it open. A checkbox item changes its checked state and closes the menu.
- The border is 2 px, with 5 px above and below the list. Items use 14.667 px semibold text from the caption token, 10 / 20 / 12 px padding, and an input area of at least 48 px. Hover and keyboard focus use the hover token. A press uses the inverse pressed color and disabled items use the disabled token. A 16 px check mark and 10 px gap give every label a 26 px indent when any item can be checked. Separators are 1 px lines with 9 / 20 / 10 px around them.

## ContextMenu

```tsx
<ContextMenu label="Photo actions" items={<><MenuItem onClick={open}>Open</MenuItem><MenuItem>Delete</MenuItem></>}>
  <PhotoTile photo={photo} />
</ContextMenu>
```

- Open with a right click, a touch or pen hold, Shift+F10, or the Menu key. The keyboard works when the menu owner has focus. Hold for 500 ms on desktop or 1 s on a phone. A move of 10.2 px cancels the hold. The click at the end of a hold has no effect. From code, set `open` and an `anchor` point or selection rectangle in viewport coordinates. Set `placement` to `above` (the default), `below`, `start`, or `end`.
- Text fields, `contenteditable` and anything inside `[data-native-context-menu]` keep the browser's clipboard menu.
- Use up to five commands. A sixth throws a `RangeError`.
- **Desktop.** The context menu uses the same sizes as Menu. It sits just above the pointer or finger, centered on it so the user's hand stays clear. It moves below when there is no room. For a selection or keyboard request, it opens on the preferred side of the rectangle.
- **Phone.** The menu is a full-width band in the theme's surface colors. It uses semilight 32 phone px text, padding of 25 / 10, list padding of 18 above and 28 below, a 2 px surface line, and a 2 px band on each side. In portrait, place it below the owner when it fits, then try above it, then at the finger. If none of these fit, put it at the bottom, or at the top if taller than the screen. In landscape, use a full-height column 480 phone px wide on the half away from the finger. A thin bar grows across the screen from the start edge from 0 to 300 ms at a steady speed. The items open down from 300 to 420 ms. The far edge line appears at 410 ms. Over the same 420 ms, the page scales to 94% around the screen center and fades 30% toward the canvas. The exponential ease-in-out uses exponent 2 with its exact samples in `linear()`. The owner stays above the shade at full size and brightness. Closing removes the menu at once and returns the page to full size over 420 ms. Back (Esc) or a tap outside closes it. The tap stops at the menu backdrop.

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

- Open the modal `<dialog>` with `showModal()`. The page behind it is inert and dimmed by `--metro-scrim`. Use the default `dialog` role for a normal dialog. Use `AlertDialog` or `role="alertdialog"` for an error or confirmation that interrupts work.
- Desktop takes one to three actions. A phone takes one or two. The type is a tuple of one to three actions. A third action on a phone throws a `RangeError`. If you leave out `actions`, the dialog has one Close action named by `closeLabel`.
- `defaultAction` sets the action Enter runs if focus is outside a control and away from the message. It uses the accent color on desktop and defaults to the first action. `cancelAction` runs on Esc and Back (`closedby="closerequest"`). With one action, that action is also Cancel. With several and no cancel action, Esc has no effect (`closedby="none"`).
- Focus starts on the cancel action when there is one. With none, it starts on the default action for a regular dialog or the message for an alert dialog. It also starts on the message if the safe action is disabled. Give the dialog a cancel action when a stray key press would be costly. Focus stays inside while the dialog is open and returns to the opener on close if it is still on the page.
- Both bands use the chrome color so the dialog stands out from the shade in either theme.
- **Desktop.** The band fills the width and sits at the vertical center of the app window. The title uses the light 26 px title token. It shares a centered column with the message, at most 680 px wide, or about half of a 1366 px screen. Actions sit at the end edge, at least 120 px wide with gaps of 10 px. The band and shade fade in over 333 ms and out over 167 ms.
- **Phone.** The band fills the top edge in the chrome color. The title is semibold at 32 phone px, with 8 above and 24 at the sides. The message is semilight at 22.667, with 11 above and 18 below. Two half-width buttons sit 24 phone px from the edges and each other, with 3 px borders and semibold 25.333 text. The band turns around its horizontal axis when it opens or closes. The shade fades at 60% of the canvas color.

## SettingsPane

```tsx
<SettingsPane title="Options" icon={<img src={logo} alt="" />} open={open} onOpenChange={setOpen}>
  …
</SettingsPane>
```

- The modal `<dialog>` fills the height at the end edge, on the right in left-to-right writing and on the left in right-to-left writing. Use `width="narrow"` (346 px, the default) or `"wide"` (646 px). It fills the screen on phones.
- The header is 80 px high. It holds Back, the title, and an optional 30 × 30 logo. Use the launch tile's brand color as `headerBackground`. The default is the accent. Set `headerForeground` for the text. Its default is the on-accent token. The 1 px inner border uses the header color 20% darker, through CSS relative color syntax.
- Back runs `onBack` if set, for example to return to a list of settings. Otherwise Back closes the pane. Esc and a click outside also close the pane and focus returns to where it was.
- Content scrolls under the header with 40 px padding at the sides and 39 px at the bottom. Changes take effect at once without a Save button.
- Slides in from the edge over 550 ms (`--metro-ease`) and out through it over 333 ms (`--metro-ease-in`).

## Tooltip

```tsx
<Tooltip content="Add to favorites" trigger={(props) => <IconButton {...props} icon="favorite" label="Favorite" />} />
```

- Uses `popover="hint"` with `manual` as the fallback, and `role="tooltip"`. The trigger points to it with `aria-describedby`.
- Shows after 400 ms of mouse hover, 400 ms after keyboard focus, or after a 400 ms touch or pen press-and-hold.
  Hides on blur, Esc, a mouse press, or when the finger lifts. When the pointer leaves the trigger, wait 100 ms so it can reach the tooltip. The click at the end of a hold cannot run the control.
- Leave 12 px between the tip and trigger for keyboard, 20 px for mouse, and 45 px for touch. This keeps the text clear of the finger.
- Use 12 px text, padding of 6 / 10 / 7 px, a 2 px border in the muted color, and square corners. Fade in and out without moving.
- It stays until the user dismisses it, moves away, or takes focus off it. This meets the WCAG 1.4.13 rule for content that opens on hover or focus.

## RadialMenu

```tsx
<RadialMenu label="Text formatting" icon={<Icon name="edit" />} anchor={caretPoint} open={open} onOpenChange={setOpen}>
  <RadialMenuItem id="bold" label="Bold" icon={<Icon name="bold" />} checked={bold} onSelect={toggleBold} />
  <RadialMenuItem id="size" label="Font size" icon={<Icon name="font" />} dial>
    <RadialMenuItem id="11" label="11 point" text="11" checked={size === 11} onSelect={() => setSize(11)} />
  </RadialMenuItem>
  <RadialMenuSpacer />
</RadialMenu>
```

- Build the ring from `RadialMenuItem` children, or pass plain data in `items`. Slots go clockwise from the top; a spacer or `null` leaves one empty. Eight slots fill the ring.
- `anchor` is the center in viewport coordinates. While `anchor` is set, a 48 px round button shows there. Opening grows it into a 300 px ring kept 8 px inside the window. The ring turns in from 60° and 25% scale over 280 ms (decelerate), and a sub-ring turns in from 30° over 220 ms. Closing shrinks it over 167 ms (accelerate). With reduced motion all changes happen at once.
- A wedge with `onSelect` runs it and closes the menu. A wedge with nested items opens its own ring; with `onSelect` too, the rim arrow (or a release past the rim, or a flick from the center) opens the ring. A `dial` ring picks one value and previews it in the center while the pointer sweeps around.
- The center steps back one ring, or closes the menu. A press outside closes it.
- Each ring is a `menu`. Wedges are `menuitem`, `menuitemcheckbox` when `checked` is set, or `menuitemradio` on a dial. Arrow keys, Home and End move around the ring, and the arrows follow the writing direction. Enter or Space runs, Esc steps back, and Tab closes. Focus returns to the element that had it when the menu opened, or `onReturnFocus` moves it, for example to restore a text selection.
- The ring mirrors in right-to-left layouts. `closeLabel`, `backLabel` and `moreLabel` translate the generated names.

## Decisions

- Native popovers provide outside dismissal, Esc, the top layer, and focus return. The menu adds tested support for arrow keys, Home, End, and type-ahead to match the WAI-ARIA menu pattern.
- Render a dialog with `open` and handle its events through `onAction` and `onOpenChange`. Overlay APIs use props and callbacks.
- The phone Back key sends the same close request as Esc.

## References

These sources show the behavior, sizes, and colors behind the components. Metro uses its own React and web APIs and names.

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
| https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/ | Menu button and menu keyboard pattern, which the radial menu follows around its ring |
| https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/ | Modal dialog focus and keyboard |
| https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html | Tooltips stay until dismissed (no timeout) |

Measurements from apps of the time and later recreations include the phone context menu's opening time (300 ms across and 120 ms down), page zoom (94%, 30% shade, 420 ms, exponential ease-in-out with exponent 2), band sizes (semilight 32, padding 25/10, and list padding 18/28), and places to open in portrait and landscape. Measurements also include the phone dialog's turn and band sizes (32 semibold title, 22.667 semilight message, 24 px insets, half-width buttons, and 60% canvas shade) and the tooltip times and gaps (400 ms for hover and touch, with gaps of 12/20/45 px).
