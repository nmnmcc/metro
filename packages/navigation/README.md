# @nmnmcc/metro-navigation

Metro information architecture for React 19: `Page`, `Hub` + `HubSection`, `PanRegion`, `Panorama` +
`PanoramaSection`, `Pivot` + `PivotTab`, `SemanticZoom` and `FlipView`. Styles live in `@layer metro.navigation`
(`@nmnmcc/metro-navigation/styles.css`).

All components read `useMetroPlatform()`: `desktop` uses the 20 px wide-page grid, `phone` uses logical pixels of
a 480 px screen (`calc(n * var(--metro-wp))`). Everything mirrors for right-to-left through logical properties and
direction-aware gesture math. Breakpoints are container queries on the `MetroProvider` (`container: metro`), so a
page lays out for the space available to the app (METRO.md §2, §9.1).

Touch and pen pan native scroll-snap containers with oversized snap areas for wide sections. Motion drives
programmatic scrolling and view switches, and scroll-linked effects follow the same position for Panorama
parallax and the Pivot header. New input can retarget an active scroll from its current position. Native
`scrollend` commits touch and pen selection, while Motion completion commits programmatic selection.
Wraparound, release velocity, wheel stepping, and the semantic pinch use gesture math tested in
`src/gesture/gesture.test.ts`.

## Page

```tsx
<Page title="Library" back={{ label: "Back", onBack }} utilities={<Button>Settings</Button>} axis="responsive">
  <Hub label="Browse photos">…</Hub>
</Page>
```

| Prop | |
| --- | --- |
| `title` | The `h1` (`tabIndex=-1`, `data-metro-page-heading`) that names where the user is. |
| `appTitle` | Phone only: the application title in capitals above the page title. |
| `back` | `{ label, onBack }` for the round Back button, or a ready-made element (the router's Back). Desktop only; on phone the system Back key goes back. |
| `utilities` | Commands aligned to the end of the header. |
| `axis` | `vertical` (default) or `responsive` (content runs edge to edge so a hub can pan). |
| `pageKey` / `animate` | When `pageKey` changes, header and content enter against the reading direction (`enterPage`). Pass `animate={false}` when a router runs its own transition. |

`PageHeader` is exported for custom page layouts.

Desktop metrics (container width): wide ≥ 80em — title start 120 px, baseline 100 px, content top 140 px, bottom
space 60 px (so content ends at y = 708 in a 1366 × 768 window), title 56/68 Light; medium 48–80em — 60 / 90 /
120 px, title 48/60; narrow < 48em — 20 / 64 / 88 px, title 38/48; below 36em a title next to Back keeps a 58 px
inset. The Back button sits in the margin 20 px before the title guide on wide pages and before the title
elsewhere. Phone: title panel 12,17,0,28; application title 20 px in capitals at x = 24; page title 72 px
SemiLight at x = 21 (its side bearing lands on the 24 px guide), −7 px below the application title; content on the
24 px guide.

## Hub, HubSection and PanRegion

```tsx
<Hub label="Browse photos">
  <HubSection header="Recent" value="recent">…</HubSection>
  <HubSection header="Albums" value="albums" headerLink={<a href="/albums" />} viewAll={<Link href="/albums">View all</Link>}>…</HubSection>
</Hub>
```

- Wide views (≥ 80em) pan sideways: sections side by side, 80 px apart, starting on the page's start guide; the
  end padding is part of the scroll range so the last section ends on the same margin. Below 80em the sections
  stack and scroll down (METRO.md §11.2). `orientation` forces `horizontal` or `vertical`.
- The vertical wheel pans sideways (not with Shift/Ctrl/Alt, nor over `textarea`, `select` or
  `[data-metro-native-scroll]`). The focused region pans with Left/Right (60 px), Page Up/Down (one viewport)
  and Home/End.
- Section headers: a `headerLink` element (cloned with the header text and a chevron) or `onHeaderClick` (a
  button) makes the header interactive and opens the full section (METRO.md §4); otherwise it is static text.
  On a header, Left/Right (mirrored for RTL; Up/Down when stacked) move focus to the previous/next interactive
  header and bring its section into view; Page Up/Down do the same and align it with the start guide; Home/End pan
  to the ends and leave focus.
- `value` becomes the section's `data-metro-anchor`, so `SemanticZoom` and view restore can find it. When the axis
  changes with the window, the focused (or first visible) `data-metro-anchor` item is scrolled back into view and
  keeps focus.
- `PanRegion` is the bare pan surface (the hub without section keyboard handling), for wide content that is not a
  hub.

## Panorama

```tsx
<Panorama title="music+videos" background="url(/bg.jpg)" backgroundWidth={1024} defaultValue="history">
  <PanoramaSection value="collection" header="collection">…</PanoramaSection>
  <PanoramaSection value="photos" header="all photos" wide>…</PanoramaSection>
</Panorama>
```

Behavior:

- Three layers move at their own rates: sections 1:1 with the finger; the title and the background in
  proportion to their extra width (`(layerWidth − viewport) / (last section position)`), so the rate of motion is
  set by the width of the content relative to the width of the layer. A title narrower than the screen stays
  still. Typical phone values (four 432 px sections, 1024 px background, 700 px title): background 0.42×, title
  0.17× the section speed.
- Sections are `min(viewport − 48, 432)` logical px wide, so 48 px of the next section peeks in; wider screens
  show more sections.
- A flick moves exactly one section (`scroll-snap-stop: always`); a slow pan snaps to the nearest section. A
  `wide` section is laid out sideways and may exceed the screen: it pans freely inside and snaps to either edge,
  and its header drifts at half speed.
- Wraparound: from the last section the first follows (and the last precedes the first). The background
  repeats seamlessly; the title leaves through the start edge while its copy enters from the end. Wrapping turns
  off when all sections fit on the screen.
- Mouse: drag with release velocity (same snapping rules); vertical wheel moves one section per notch unless a
  list inside the section can scroll. Keyboard on the focused region: Left/Right (mirrored for RTL) move one
  section (a wide section first stops at its far edge), Home/End go to the first/last.
- Reduced motion: smooth pans become instant and the layers hold still.

Phone metrics: title 186.667 px Light, 10 px start inset; sections start 196 px from the top; section headers 72 px
SemiLight with 26 px below; section content on a 24 px start inset, scrolling vertically inside the section.

Accessibility: the canvas is a focusable `region` named by the title, each section a `group` named by its header.
A panorama is one continuous page of peer sections that are all present and readable in order, not a set of
mutually exclusive panels, so it is not a tab list: there are no tab headers, and every section's content stays
in the reading and focus order (focusing into a section brings it into view). The current section is announced
politely ("history 2 of 4", `positionLabel`). Wrap copies are `inert` and hidden from assistive technology.

## Pivot

```tsx
<Pivot title="Mail" defaultValue="all" lazy>
  <PivotTab value="all" header="all">…</PivotTab>
  <PivotTab value="unread" header="unread">…</PivotTab>
</Pivot>
```

`PivotTab` children (composition, like the tabs it renders) rather than an `items` array: each tab owns arbitrary
React content and its own panel props, headers are React nodes, and `value` keys selection, so composition reads
naturally and keeps content colocated.

- Header strip: the selected header is first at the start edge in the text color; the others follow in order in
  the muted color, and the ones before the selected header wrap to the end. Headers that do not fit are clipped.
  While swiping, the strip travels with the content (one page of swipe moves it by one header) and the previous
  header waits just before the start edge.
- Swiping moves to the next/previous view and loops from the last to the first. Tapping a header switches
  directly: the strip slides to its new order and the new content enters (`enterContent`).
- Tabs pattern: `tablist` / `tab` / `tabpanel`, automatic activation, Left/Right (mirrored) with wrap, Home/End.
  Unselected panels are `inert`.
- `lazy`: content renders once shown, plus the neighbors of the selected tab so a swipe never shows an empty page.
- Phone metrics: title 20 px in capitals at x = 24, 17 px from the top; headers 72 px SemiLight, first header text
  on the 24 px guide, 22 px between headers; panels 28 px below the headers on the 24 px guide. Desktop: the pivot
  sits on the page guide; caption-size title, 34 px Light headers.
- The muted header color is the theme's `--metro-muted` token (4.5:1 against the canvas), which keeps the
  selected/unselected contrast while meeting METRO.md §3.2.

## SemanticZoom

```tsx
<SemanticZoom label="Months" groups={[{ id: "2026-01", label: "January 2026", summary: "12 photos" }]}
  showOverviewLabel="Show groups" showItemsLabel="Show photos">
  {itemsWithDataMetroAnchorPerGroup}
</SemanticZoom>
```

- Item view (`children`) and overview (`overview`, or the standard tile overview built from `groups`) share
  `data-metro-anchor` values.
- Zoom out: pinch closed (two touch contacts whose distance shrinks on two consecutive moves and by ≥ 10 px),
  Ctrl + wheel down (also touchpad pinch), Ctrl + Minus, the desktop zoom-out button, or the optional visible switch.
  Zoom in: spread, Ctrl + wheel up, Ctrl + Plus, or pick a group.
- The anchor in view (the focused one, else the first visible) is scrolled into view in the other view and focus
  moves to its first focusable element (a group heading with `tabIndex=-1` works). Picking a group opens the item
  view at that group (METRO.md §4).
- Transition: desktop scales the outgoing view to 0.65 (`zoomFactor`, 0.2–0.8) and the incoming one from 1/0.65,
  cross-fading, 333 ms ease-in-out, around the point of the gesture; phone cross-fades; reduced motion switches at
  once. Trying to zoom past the last view nudges it.
- Desktop zoom-out button: a 25 px square 21 px above the bottom and 4 px from the end edge (48 px input area); it
  fades in when the mouse moves more than 8 px and fades out 3 s after it rests. It is a pointer affordance
  (`aria-hidden`, out of the tab order) because Ctrl + Minus/Plus and the optional visible switch cover keyboard
  and assistive technology users.
- `locked` keeps the current view; `zoomedOut` / `defaultZoomedOut` / `onZoomedOutChange` control it; `axis`
  keeps the overview on the same pan axis as the items.

## FlipView

```tsx
<FlipView label="Trip photos" items={photos} getKey={(photo) => photo.id} renderItem={(photo) => <img … />} indicator />
```

- One item at a time; touch swipes follow the finger and snap one item per flick; no wrap.
- Mouse: the previous/next buttons (20 × 36 px squares centered on the side edges, 70 × 16 px on the top and
  bottom when vertical, in 48 px input areas) fade in while the mouse moves, hide 3 s after it rests, hide on touch,
  and are absent on the first/last item. Mouse drag flicks with release velocity.
- Keyboard on the focused view: Left/Right (mirrored) or Up/Down when vertical, Page Up/Down, Home/End.
- `transition`: `fade` (desktop default) — the current item fades out (167 ms) while the next enters 40 px against
  the reading direction (1 s decelerate); `slide` (phone default) — the items slide like a swipe.
- Only `overscan` (default 1) items on each side of the current one are rendered.
- Accessibility: a focusable `region`; each item a `group` named "2 of 5" (`positionLabel`); items out of view are
  `inert`; the position is announced politely. The edge buttons are pointer affordances (`aria-hidden`, out of the
  tab order) because the keys do the same.
- `indicator` draws a context indicator (one square per item, the current one filled).

## Migrating from the previous Page / PanRegion / HubSection / SemanticZoom

| Before | Now |
| --- | --- |
| `<PanRegion label>` + `<HubSection>` children | `<Hub label>` + `<HubSection>` (or `PanRegion` for non-hub wide content). The pan element keeps `.metro-pan` / `[data-metro-pan]`; the row is `.metro-pan-content.metro-hub-sections`. |
| `HubSection label` | `header` |
| `HubSection headingAction={<Link …>{label}<Icon name="next" /></Link>}` | `headerLink={<Link … />}` (text and chevron are added) or `onHeaderClick` |
| `.metro-section-header` | `.metro-hub-section-header`; title `.metro-hub-section-title`; link `.metro-hub-section-header-link`; chevron `.metro-hub-section-chevron`; view-all `.metro-hub-section-view-all` |
| `.metro-page*` classes and `--metro-page-start`, `--metro-content-top`, `--metro-page-bottom`, `--metro-title-baseline` | unchanged; breakpoints are now container queries on the provider; `.metro-page-back` is a wrapper around the Back button; the title is no longer `.metro-text--page-title` |
| `.metro-page-content` CSS entrance animation | `enterPage` on `pageKey` change only (`animate={false}` to turn off) |
| `.metro-semantic`, `--responsive` | `.metro-semantic-zoom`, `--responsive` / `--vertical` |
| `.metro-overview-toggle` | `.metro-semantic-zoom-toggle` |
| `.metro-semantic-stage`, `.metro-semantic-view` | `.metro-semantic-zoom-stage`, `.metro-semantic-zoom-view` |
| `.metro-overview-grid`, `.metro-overview-group` | `.metro-semantic-zoom-groups`, `.metro-semantic-zoom-group` |
| `SemanticZoom` props `label`, `showOverviewLabel`, `showItemsLabel`, `groups`, `children`, `axis` | unchanged; adds `overview`, `zoomedOut`/`defaultZoomedOut`/`onZoomedOutChange`, `locked`, `zoomOutLabel`, `zoomFactor` |

## References

Experience references (behavior and metrics were recorded from these; no API shapes or names were taken):

- https://learn.microsoft.com/en-us/previous-versions/windows/apps/hh202912(v=vs.105) — phone panorama design
  guidance: wraparound, five sections or fewer, title rate slower than the content and the background, section
  title behavior for sections wider than the screen, background art sizes (480–1024 × 800).
- https://learn.microsoft.com/en-us/previous-versions/windows/apps/ff941126(v=vs.105) — panorama anatomy: three
  layers moving in unison from a pan on any layer, title leaving in its direction of travel and re-entering from the
  other side on wrap, sections moving 1:1, background stretched to the height, wide sections snapping to both
  edges and panning freely, optional section headers that take no space when absent.
- https://learn.microsoft.com/en-us/previous-versions/windows/apps/hh202919(v=vs.105) — phone pivot guidance:
  looping from the last view to the first, fixed header height, no nesting.
- https://learn.microsoft.com/en-us/previous-versions/windows/apps/ff941097(v=vs.105) — pivot anatomy: current
  header highlighted, headers shown until they exceed the width.
- https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/pivot — pivot header carousel: the active
  header moves into the first position; tapping a header navigates.
- https://jeffwilcox.blog/2010/08/looking-ahead-at-panorama-and-pivot/ — panorama and pivot behavior: flicks move
  quickly between items, panning past a threshold snaps, both wrap, returning users to the last section.
- http://tableless.github.io/exemplos/pdf/guidelines-interface-mobiles/UI%20Design%20and%20Interaction%20Guide%20for%20Windows%20Phone%207%20v2.0.pdf
  — phone UI guide: panorama layer rates set by layer widths, wrap of the background, capitals for application
  titles and lowercase page titles, 480 × 800 screen.
- https://learn.microsoft.com/en-us/archive/msdn-magazine/2014/march/modern-apps-a-look-at-the-hub-project-and-control-in-windows-store-apps
  — desktop hub experience: sections side by side under one page title, interactive section headers marked with a
  chevron that open the section, section headers that scroll with their sections.
- https://learn.microsoft.com/en-us/windows/apps/design/controls/semantic-zoom — semantic zoom experience: the
  same collection in two views, pinch, Ctrl + wheel and Ctrl + Plus/Minus switching, picking a group jumps to it,
  a zoom-out button for mouse users. The 0.65 zoom factor, 333 ms scale and cross-fade, two-move pinch
  recognition and the button's 8 px / 3 s show and hide rules were observed on the desktop experience.
- https://learn.microsoft.com/en-us/windows/apps/design/controls/flipview — flip view experience: one item at a
  time, previous/next buttons on mouse hover, keyboard stepping, context indicator. The 20 × 36 and 70 × 16 px
  buttons, their 3 s fade, the fade-out/enter-content navigation and the keyboard map (arrows, Page Up/Down,
  Home/End, no wrap) were observed on the desktop experience; the hub's header keyboard navigation (arrows move
  between headers, Page Up/Down align a header with the start, Home/End pan without moving focus) likewise.
- `docs/METRO.md` — the binding grid (§2), navigation and Semantic Zoom rules (§4), gestures (§7), motion (§8),
  layout changes (§9.1), RTL (§10) and reference layouts (§11).
