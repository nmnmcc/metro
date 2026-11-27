# How Metro meets the design rules

The library provides React and web implementations. Storybook checks the layout and behavior of each component. Playwright checks real tasks in the four demo apps. Each app decides where its content belongs and provides its own data, host capabilities, translations, and theme.

| Design rules | What Metro does | How we check it |
| --- | --- | --- |
| §1 Design principles | Use flat surfaces and square corners, with content first. UI SDK and native controls keep DOM semantics and give gestures, selection, and navigation distinct actions. | Check app layouts and main tasks on a wide screen and at 320 px. |
| §2 Canvas and grid | The main grid is 20 px and the small grid is 5 px. The title and content start at 120 px. The title baseline is y = 100 and content starts at y = 140. Wide screens leave 60 px at the bottom by default. | Page stories check the title baseline and where the content starts. Hub stories check the three group starts at x = 120, 740, and 1150 at 1366 px wide. They also check that End pans to the last group. |
| §3 Type, color, and images | The size and line-height pairs are 56/68, 26/34, 18/26, 16/24, and 14/20. Use Segoe UI Light first, enable `ss20`, and fall back to Chinese and system fonts. Tile text has a solid background. | Storybook and app tests run axe. Page and Hub stories check right-to-left layout. |
| §4 Content and navigation | Use Hub → Section → Detail, normal links, Back when there is history, a parent link on entry pages, and a saved place and focus on return. Each history entry has its own filter and sort order. The overview shows the same collection. | Frame, Hub, and Semantic Zoom stories check history restore, keyboard panning, and focus after a group switch. |
| §5 Commands | Use the canvas for the main task, the top bar for navigation, the bottom bar for selection, and context menus, anchored flyouts, and modal messages where they fit. Commands keep their place for the writing direction. Escape or an outside action closes light-dismiss surfaces. | Storybook checks the selection bar, dialogs, trigger points, focus on close, and direction. |
| §6 Controls and feedback | UI SDK handles checkboxes, sliders, and search suggestions. Radio groups, switches, selection lists, tabs, and progress follow Metro behavior. Apps have field errors, page messages, and dialogs for problems that block work. | Check keyboard input, mixed and disabled states, errors users can fix, the wait before progress appears, clearing progress, and retry. |
| §7 Input and direct control | Touch targets are 48 × 48 CSS px by default, with 10 px between them. The visible icon and the area that takes input can differ. Provide visible controls for selection and moving items, native panning, Cross-slide, a drop preview, and move announcements. | Use Chromium keyboard, mouse, and touch tests. Check that Cross-slide applies only when touch ends and that a normal tap still opens the item. |
| §8 Motion and continuity | Animate changes of pages, areas, and collections, and the entry and exit of selection overlays, warning bars, and app bars. Reduced motion turns off movement and loops. | Check focus, the result of fast switches, and the browser's reduced-motion setting. |
| §9 Views, start, and system features | Use native browser history and file pickers. An optional host supplies the start screen, live tiles, and system notices. Layout sizes are in the next table. | Page stories check wide, medium, and 320 px layouts. App tests check narrow layouts and reloads. |
| §10 Accessibility and language | Use semantic HTML and UI SDK's accessibility features. Restore focus on close, show a focus outline, give users the full name, and follow right-to-left direction. | Use browser keyboard tests, axe, and right-to-left layout tests. |
| §11 Example layouts | A Hub pans sideways on a wide screen and stacks its sections on a narrow screen. When there is a selection, put selection commands on the start side and New or Add on the end side. | Hub and App Bar stories check layout and input. |

## Sizes and layout

| Browser width | Start margin | Title baseline, type size / line height, and content top | What changes |
| --- | --- | --- | --- |
| ≥ 80em | 120 px | 100 px, 56/68, 140 px | A Hub pans sideways. Leave 80 px between groups. |
| 48em to below 80em | 60 px | 90 px, 48/60, at least 120 px | A Hub scrolls down. Groups keep two columns when they fit. |
| < 48em | 20 px | 64 px, 38/48, at least 88 px | Header commands move below the title. Back and the title share one row with room for the full touch target. |

These are desktop sizes at 100% text size. The demos use phone layout when the pointer is coarse and the viewport is narrower than 40em. Phone layouts use a 480-unit canvas with a 24-unit content margin. Layout sizes in rem follow the host's scale once. A title or top bar that wraps, or an open system keyboard, can push the content down. The shared CSS values for touch areas and their gaps are 48 px and 10 px. Browsers cannot reliably read hardware PPI, so these CSS values do not measure physical millimeters.

Cross-slide changes selection with a swipe at a right angle to the list's scroll axis. The default minimum distance is 10.2 CSS px, about 2.7 mm at 96 CSS px per inch. The gesture has a zone about 90° wide, leaving the main axis free for scrolling.

## Demo apps

| App | Content and commands | Narrow screens and returning to work |
| --- | --- | --- |
| Todo | Add, check, and filter tasks on the canvas. Use the context menu for one task and the bottom app bar to clear done tasks. You can undo a deletion. | Tasks move in a single column when the list changes. Touch users can hold a task or tap a visible control. A draft can be edited again after reload. |
| Notes | Search and open notes from the list. The app saves as you edit. The app bar pins or downloads plain text. A dialog asks before deletion. | Wide screens show the list and editor side by side. Narrow screens show one at a time. Returning to the list restores the search and gives focus back to the original note. |
| Field Notes | The home page has a featured article and an archive. Use the table of contents, topic filters, and search suggestions based on the full text. Articles have direct links. | The featured text and photo stack on narrow screens. The app keeps native links and history. Browsers that support cross-document transitions show motion. Reduced motion switches pages at once. |
| Commons | The community Hub shows actual discussion previews. Lists have search and sorting. Details have votes, comment links, and a reply form. | The Hub pans sideways on wide screens and scrolls down on narrow screens. Frame restores the history position and focus. New posts and replies keep drafts you have yet to send. |

## Motion

| Effect | Start and direction | Fast or repeated actions | Reduced motion |
| --- | --- | --- | --- |
| Frame page change | When the path changes, the old desktop page fades and the new page enters from the end of the reading direction. A phone page turns around its start edge. The motion mirrors in right-to-left layouts. | Back stays visible on the outgoing page and leaves with it. The incoming page shows Back when it has history. The old snapshot keeps its scroll position. Users can act once the new page starts to show. Another navigation ends the earlier transition and restores focus on the next page. | Switch at once. |
| Field Notes page change | For same-origin home and article links, the browser takes a snapshot of the old page and animates the new page's entry in the writing direction. | The browser handles navigation. Back returns to the original article link or section. | Switch at once. |
| Continuum | Activating a link moves the chosen item's text to the new heading. | The text stays in place until the new page finishes entering. Another navigation ends the previous transition. | Show the new title at once. |
| Tabs and Semantic Zoom | The old area fades and the new one enters. Semantic Zoom scales around the selected item. | The current area sets the layout, scroll range, and input. The old Semantic Zoom area is inert on exit and stays transparent once it fades until it is hidden. | Switch at once. |
| FlipView | In fade mode, the old item fades in place and the new one enters from the direction of the change. | Changes from outside the view animate too. The last choice wins. The old item stays transparent once it fades until it leaves the viewport. | Switch at once. |
| Add, remove, or move collection items | New items fade in, removed items fade out in place, and items that stay move to their new positions. | Sample the visible positions again and use the current order. Leaving items cannot take focus or clicks. They stay transparent after fading until removed. | Update at once. |
| Dialogs, menus, flyouts, and hints | Use a small move and a fade near the anchor. The backdrop also fades. | A new request can stop the transition. Closing stops input at once. | Open or close at once. |
| Phone ContextMenu | The menu opens from the inline start edge. The page shrinks around the trigger and returns to size on close. | Reopening uses the active page effect. Switching to desktop clears the phone backdrop and transform. | Keep the page at its normal scale. If the setting changes during motion, return to normal at once. |
| App bars and warning bars | The top app bar and warning bar enter from above. The bottom app bar enters from below. Each leaves through the same edge. | Use the same element and change direction with its open or closed state. | Open or close at once. |
| CharmsBar | Slide in and out at the inline end. The corner hints fade their icons in and out. | Closing stops input at once. Keep the final position and opacity until the bar leaves the top layer. Reopening starts from the current position. | Open or close at once. |
| Drag and drop | Follow the pointer, show the drop point, and move nearby rows aside. Return the item after a failed or canceled drop. | Capture the pointer for one drag. Apply the move only at a valid drop point. | Keep pointer tracking. Apply the other changes at once. |
| Tilt on press | The element tilts toward the main pointer's press and returns when released. | Follow only the active pointer. Reset at once when the window loses focus. | Keep the element in place. Reset at once if the setting changes during a press. |
| LiveTile | The old tile slides or turns out. The new tile enters from the other direction. | Leaving faces keep their own content. Show the latest update. | Update at once. |
| Progress | Fill a bar when the amount of work is known. Use a ring when the wait is unknown and blocks input. Dots for media buffering and map loading move on their own tracks and mirror in right-to-left layouts. | Updates from an earlier try cannot overwrite the current one. | Keep the status text and a fixed indicator. |

## Host and device checks

The host APIs available to the app provide the start screen, live launch tiles, background notice permissions, routing for notice clicks, and host-only edge gestures.

Check physical sizes in millimeters, the system keyboard, screen readers, and system features on the devices where the app will run.
