# @nmnmcc/metro-navigation

This React 19 package provides `Page`, `Hub` and `HubSection`, `PanRegion`, `Panorama` and `PanoramaSection`, `Pivot` and `PivotTab`, `SemanticZoom`, `FlipView`, `HubHero`, and `Splitter`. Import `@nmnmcc/metro-navigation/styles.css` for the `metro.navigation` CSS layer.

Each component reads `useMetroPlatform()`. Desktop uses the 20 px wide-page grid. Phone sizes use logical pixels on a 480-unit screen, written as `calc(n * var(--metro-wp))`. CSS logical properties and gesture rules mirror the layout and input for right-to-left writing. Container queries on `MetroProvider` (`container: metro`) use the space the app actually has.

Touch and pen use native scroll snapping. A wide section has a snap area large enough to pan within it. Motion scrolls from code and animates view changes. Panorama and Pivot use the scroll position to move the extra layers and the header. New input can change the scroll target from its current position. Native `scrollend` sets the selection for touch and pen. Motion sets it when a scroll from code ends. Gesture tests in `src/gesture/gesture.test.ts` cover wrapping, speed at release, wheel steps, and the Semantic Zoom pinch.

## Page

```tsx
<Page title="Library" back={{ label: "Back", onBack }} utilities={<Button>Settings</Button>} axis="responsive">
  <Hub label="Browse photos">…</Hub>
</Page>
```

| Prop | What it does |
| --- | --- |
| `title` | The `h1` names the current page and has `tabIndex=-1` and `data-metro-page-heading`. |
| `appTitle` | On phones, the app name in capitals above the page title. |
| `back` | Pass `{ label, onBack }` for a round Back button, or an element such as the router's Back button. Phones use the system Back key. |
| `utilities` | Commands at the end edge of the header. |
| `axis` | `vertical` by default. Use `responsive` for content that runs edge to edge so a hub can pan. |
| `pageKey` / `animate` | When `pageKey` changes, `enterPage` brings the heading and content in against the reading direction. Set `animate={false}` when a router handles the transition. |

Use the exported `PageHeader` to build a custom layout.

| Desktop container width | Title start, baseline, content top | Title size / line height |
| --- | --- | --- |
| ≥ 80em | 120 / 100 / 140 px | 56/68 px, Light |
| 48em to below 80em | 60 / 90 / 120 px | 48/60 px |
| < 48em | 20 / 64 / 88 px | 38/48 px |

A wide page leaves 60 px below its content, so content ends at y = 708 in a 1366 × 768 window. Back sits in the margin, 20 px before the title guide on a wide page. At other sizes it sits before the title. Below 36em a title beside Back keeps a 58 px inset.

On phones, the title panel padding is 12 / 17 / 0 / 28. The app title is 20 px in capitals at x = 24. The page title is 72 px SemiLight at x = 21, so the space at the side of the letters puts them on the 24 px guide. It starts 7 px above the bottom of the app title. Content starts on the 24 px guide.

## Hub, HubSection, and PanRegion

```tsx
<Hub label="Browse photos">
  <HubSection header="Recent" value="recent">…</HubSection>
  <HubSection header="Albums" value="albums" headerLink={<a href="/albums" />} viewAll={<Link href="/albums">View all</Link>}>…</HubSection>
</Hub>
```

- At 80em and wider, sections sit side by side, 80 px apart, from the page's start guide. The end padding is part of the scroll range, so the last section can end at the same margin. Below 80em, sections stack and scroll down. Set `orientation` to `horizontal` or `vertical` to pick the axis yourself.
- The vertical wheel pans sideways. Shift, Ctrl, and Alt keep their usual wheel behavior, as do `textarea`, `select`, and `[data-metro-native-scroll]`. When the region has focus, Left and Right move 60 px, Page Up and Page Down move one viewport, and Home and End go to the ends.
- A section header is plain text by default. Add `headerLink` to open the full section as a link, or `onHeaderClick` to use a button. The link gets the header text and a chevron. From a header, Left and Right move focus between interactive headers and bring their sections into view. The keys mirror in right-to-left layouts. When sections stack, use Up and Down. Page Up and Page Down also line the header up with the start guide. Home and End pan to the ends and keep focus where it is.
- The section's `value` becomes its `data-metro-anchor` for Semantic Zoom and view restore. When the scroll axis changes, the hub brings the focused anchor, or the first visible anchor, back into view and keeps focus.
- Arrow keys move focus to the nearest link, button, or other tab stop on screen in that direction, across sections. They follow the screen, so they need no mirroring. Fields, lists, grids, menus, and other parts that use the arrow keys keep them. Set `arrowNavigation={false}` to turn this off.
- A `headerLink` that has its own text keeps it; an empty link shows `header`.
- Set `sectionHeaderAlign="title"` for a hub without a page title, such as a weather hub over a photo. Each header's text sits on the title baseline (`--metro-title-baseline`, 100 px wide) and its items start at the content top (`--metro-content-top`, 140 px).
- Use `PanRegion` for wide content that pans without the Hub's section keys.

### HubHero

```tsx
<Page title="Travel" axis="responsive">
  <Hub label="Travel home">
    <HubHero label="Featured destination" value="hero">{photoAndCaption}</HubHero>
    <HubSection header="Featured">…</HubSection>
  </Hub>
</Page>
```

- A full-bleed lead section without a header. Stacked, it runs edge to edge. While the hub pans sideways, it runs from the window's start edge and fills the hub's height; set `--metro-hub-hero-size` to change its width (72% of the window, at most 80rem, by default).
- Inside a `Page` on desktop, the page header lies over the hero and the hub fills the window, with sections keeping the content top. The page has `data-hero`. While the middle of the title lies over the hero, the page also has `data-over-hero` and the title turns light. Once the hero pans or scrolls away, the title returns to the theme's text color. Phones keep the title above the hub.

## Splitter

```tsx
<div style={{ display: "flex" }}>
  <section id="list" style={{ flexBasis: `${split}%` }}>…</section>
  <Splitter label="Resize Reading List" controls="list" min={25} max={60} value={split} onValueChange={setSplit} />
  <section>…</section>
</div>
```

- A WAI-ARIA window splitter: a focusable `<hr>` (role `separator`) with `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, `aria-controls`, and an optional `aria-valuetext` from `getValueText`.
- The value is the primary pane's share of the container the panes share, in percent. Size the pane from it.
- Drag the bar, or use the arrow keys along its axis (`step`, or `largeStep` with Shift), Home for `min`, and End for `max`. Enter collapses the pane to `collapsedValue` (the default is `min`) and Enter again brings back the earlier value. Keys and drags move the bar on screen, so they mirror on their own in right-to-left layouts.
- `orientation="horizontal"` puts the bar between stacked panes. `disabled` takes it out of the tab order.

## Panorama

```tsx
<Panorama title="music+videos" background="url(/bg.jpg)" backgroundWidth={1024} defaultValue="history">
  <PanoramaSection value="collection" header="collection">…</PanoramaSection>
  <PanoramaSection value="photos" header="all photos" wide>…</PanoramaSection>
</Panorama>
```

- Three layers move at different speeds. Sections follow the finger 1:1. The title and background move at a rate of `(layerWidth − viewport) / (last section position)` compared with the sections. A title narrower than the screen stays still. On a phone with four 432 px sections, a 1024 px background, and a 700 px title, the background moves at 0.42× and the title at 0.17× the section speed.
- Sections are `min(viewport − 48, 432)` logical px wide. This leaves 48 px of the next section in view on a phone. Wider screens show more sections.
- A flick moves one section through `scroll-snap-stop: always`. A slow pan snaps to the nearest section. A `wide` section can be wider than the screen. It pans freely inside its edges, snaps to either edge, and moves its header at half speed.
- After the last section comes the first. Before the first comes the last. The background repeats without a visible join. The title leaves at the start edge while its copy enters from the end. Wrapping turns off when all sections fit.
- A mouse drag uses speed at release to follow the same snap rules. Each vertical wheel step moves one section unless a list inside it can scroll. When the region has focus, Left and Right move one section and mirror for right-to-left layouts. A wide section first stops at its far edge. Home and End go to the first and last sections.
- With reduced motion, pans happen at once and the extra layers stay still.

On phones, the title is up to 186.667 px Light with a 10 px start inset. Short canvases cap the title size at 24% of their height. Sections start below the full title line. Section headers are 72 px SemiLight with 26 px below. Standard section headers can wrap, and each section scrolls vertically to show its full content.

The canvas is a focusable `region` named by the title. Each section is a `group` named by its header. Every section stays in the reading and focus order on one long page. Focus within a section brings it into view. An ARIA live region announces the current section with `positionLabel`, for example "history 2 of 4". Wrap copies are `inert` and hidden from assistive technology.

## Pivot

```tsx
<Pivot title="Mail" defaultValue="all" lazy>
  <PivotTab value="all" header="all">…</PivotTab>
  <PivotTab value="unread" header="unread">…</PivotTab>
</Pivot>
```

Use `PivotTab` children to keep the React header, content, and panel props together for each tab. Use `value` as the selection key.

- The selected header comes first at the start edge in the text color. The rest follow in muted color. Headers before the selected one wrap to the end. Headers that do not fit are cut off. Swiping one view moves the strip by one header. The previous header waits just before the start edge.
- Swipe to go to the next or previous view. The views wrap between the first and last. Tap a header to switch straight to it. The strip slides into its new order and the content enters with `enterContent`.
- The tabs use `tablist`, `tab`, and `tabpanel`. Left and Right move and select a tab. They mirror for right-to-left writing and wrap at the ends. Home and End go to the first and last tabs. Unselected panels are `inert`.
- With `lazy`, the current tab and its neighbors render so a swipe has content to show. A tab stays rendered after it has been shown.
- On phones, the title is 20 px in capitals at x = 24 and 17 px from the top. Headers are 72 px SemiLight, with the first text on the 24 px guide and 22 px between headers. Panels are 28 px below the headers, on the 24 px guide. On desktop the pivot sits on the page guide, with a caption-size title and 34 px Light headers.
- The `--metro-muted` color sets unselected headers apart from the selected header and keeps 4.5:1 contrast against the canvas.

## SemanticZoom

```tsx
<SemanticZoom label="Months" groups={[{ id: "2026-01", label: "January 2026", summary: "12 photos" }]}
  showOverviewLabel="Show groups" showItemsLabel="Show photos">
  {itemsWithDataMetroAnchorPerGroup}
</SemanticZoom>
```

- The item view (`children`) and overview (`overview` or the tiles built from `groups`) use matching `data-metro-anchor` values.
- To zoom out, pinch closed, use Ctrl + wheel down or Ctrl + Minus, or use the desktop zoom-out button or optional visible switch. A pinch needs two touch contacts that move closer twice in a row and shrink the gap by at least 10 px. A touchpad pinch also works through Ctrl + wheel.
- To zoom in, spread, use Ctrl + wheel up or Ctrl + Plus, or pick a group. The switch also works in either direction. The focused anchor, or first visible anchor, comes into view in the other view. Focus moves to its first focusable element, such as a heading with `tabIndex=-1`. Picking a group opens the item view at that group.
- On desktop, the outgoing view scales to 0.65 and the incoming view starts at 1/0.65. Set `zoomFactor` from 0.2 to 0.8 to change these sizes. The two views fade and scale around the gesture point over 333 ms with ease-in-out. Phones use a cross-fade. Reduced motion switches at once. Trying to zoom past the last view moves it a little.
- The desktop zoom-out button is a 25 px square with a 48 px input area. It sits 21 px above the bottom and 4 px from the end edge. It fades in after more than 8 px of mouse movement and fades out after 3 s at rest. It uses `aria-hidden` and stays out of the tab order. Ctrl + Minus or Plus and the optional visible switch give keyboard and assistive technology users a way to switch.
- Items may carry their own `data-metro-anchor` for view restore. Zooming out from one walks out to the nearest anchor that the overview also has, which is its group.
- With a fixed block size on the root, the stage and the showing view fill it, so a `GridView` or `PanRegion` inside can use `block-size: 100%`.
- Use `locked` to keep the current view. Use `zoomedOut`, `defaultZoomedOut`, and `onZoomedOutChange` to set or track it. Set `axis` to keep the overview and item view on the same pan axis.

## FlipView

```tsx
<FlipView label="Trip photos" items={photos} getKey={(photo) => photo.id} renderItem={(photo) => <img … />} indicator />
```

- Show one item at a time. Touch follows the finger and each flick snaps one item. The first and last items are the ends.
- The mouse can drag with speed at release. Previous and Next buttons are 20 × 36 px, centered on the side edges, or 70 × 16 px at the top and bottom in a vertical view. Each has a 48 px input area. They fade in while the mouse moves and hide after 3 s at rest or on touch. Each button appears only when there is an item in its direction.
- When the view has focus, use Left and Right (mirrored for right-to-left writing), or Up and Down for a vertical view. Page Up, Page Down, Home, and End also work.
- With `transition="fade"`, the desktop default, the current item fades over 167 ms and the next enters 40 px against the reading direction over 1 s with a slowing curve. With `transition="slide"`, the phone default, items slide like a swipe.
- The view renders only `overscan` items on each side of the current item. The default is 1.
- The view is a focusable `region`. Each item is a `group` named by `positionLabel`, such as "2 of 5". Items out of view are `inert`. An ARIA live region announces the position. The edge buttons use `aria-hidden` and stay out of the tab order because the view has keys for the same actions.
- `indicator` draws one square per item and fills the current square.

## Update older Page, PanRegion, HubSection, and SemanticZoom code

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

These sources show the behavior and sizes that Metro follows. Metro uses React and web APIs and names.

- https://learn.microsoft.com/en-us/previous-versions/windows/apps/hh202912(v=vs.105) — phone panorama design. It covers wraparound, five sections or fewer, title rate slower than the content and the background, section
  title behavior for sections wider than the screen, background art sizes (480–1024 × 800).
- https://learn.microsoft.com/en-us/previous-versions/windows/apps/ff941126(v=vs.105) — panorama anatomy: three
  layers moving in unison from a pan on any layer, title leaving in its direction of travel and re-entering from the
  other side on wrap, sections moving 1:1, background stretched to the height, wide sections snapping to both
  edges and panning freely, optional section headers that take no space when absent.
- https://learn.microsoft.com/en-us/previous-versions/windows/apps/hh202919(v=vs.105) — phone pivot design. It covers looping from the last view to the first, fixed header height, no nesting.
- https://learn.microsoft.com/en-us/previous-versions/windows/apps/ff941097(v=vs.105) — pivot layout. It shows the current
  header highlighted, headers shown until they exceed the width.
- https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/pivot — pivot header strip. The active
  header moves into the first position. Tapping a header navigates.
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
  recognition and the button's 8 px / 3 s show and hide rules come from observations of the desktop UI.
- https://learn.microsoft.com/en-us/windows/apps/design/controls/flipview — flip view experience: one item at a
  time, previous/next buttons on mouse hover, keyboard stepping, context indicator. The 20 × 36 and 70 × 16 px
  buttons, their 3 s fade, the fade-out/enter-content navigation and the keyboard map (arrows, Page Up/Down,
  Home/End, no wrap) come from observations of the desktop UI; the hub's header keyboard navigation (arrows move
  between headers, Page Up/Down align a header with the start, Home/End pan without moving focus) likewise.
- https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/ — window splitter roles, values and keys (arrows,
  Home, End, Enter to collapse and restore).
- `docs/METRO.md` — the required grid (§2), navigation and Semantic Zoom rules (§4), gestures (§7), motion (§8),
  layout changes (§9.1), RTL (§10) and reference layouts (§11).
