# Metro UI Specification

These rules describe how a Metro UI looks and works in any UI framework. Give the most important content the clearest place through type, the grid, and open space. Show users where they are and show commands when they need them. Use motion to show what an action did.

- **Must** means the UI has to meet the rule. **Should** means to follow the rule by default. If you use a different approach, record where, why, and how it tested. **May** means you can choose what fits the product.
- In the size tables, px means **logical pixels** at 100% scale. Device pixels and millimeters are marked as such. Measure positions from the start edge and top edge of the space available to the app. The examples read from left to right. For right-to-left languages, mirror the layout as set out in section 10.

## 1. Five Design Principles

| Principle | Requirement |
| --- | --- |
| Care in the details | Keep the grid, type sizes, and control states the same on pages of the same kind. After a scale change, check text baselines, gaps, letter shapes, and edges. Main tasks must work reliably and be accessible. |
| Fast and smooth | Give feedback as soon as the user taps. Make an object follow the input when a user moves it. During a page change, show where things were and where they went. Load only the area that needs it. |
| Design for digital media | Use type, color, photos, live content, and smooth motion. Give controls flat surfaces. Leave out effects made to look like leather, paper, metal, or glass. |
| Do more with less | Make the real content needed for the task the main part of the first screen. Show needed commands where the user does the task. Keep labels and decoration only where they help users recognize something, act, or understand a state. Make the main actions easy to find. |
| Work well with the host and other apps | Prefer the host's built-in ways to go back, search, share, pick files, and change system settings. Use the normal steps for passing content between apps. Keep the user's place. |

## 2. Canvas, Grid, and Spacing

### 2.1 Standard Grid for Wide Views

Keep space at the top, bottom, and start edge of a wide canvas. A standard wide page must use these guides and gaps. Use the same guides for page titles, section titles, lists, and images of the same kind.

| Item | Base value | Where to measure |
| --- | ---: | --- |
| Main grid | 20 × 20 px | Use it for the page structure and main gaps. |
| Small grid | 5 × 5 px | Each main grid cell has 4 × 4 small cells. Use them for fine spacing. |
| Page title start margin | 120 px | From the start edge of the canvas to the title's text guide. |
| Page title baseline | 100 px | From the top edge of the canvas to the text baseline. |
| Content top margin | 140 px | From the top edge of the canvas to the top edge of the content area. |
| Content start margin | 120 px | Use the same start guide as the page title. |
| Bottom space on pages that pan sideways | 50–130 px | From the bottom of the content area to the bottom of the canvas. Pick a value that fits the available height. |
| Bottom space on pages that scroll vertically | Varies with content | Use the wide grid's start and top guides. The user can scroll to content that goes below the view. |
| Side gap from a rectangular image or tile to its text | 10 px | From the edge of the image or tile to the text area. |
| Side and vertical gaps between rectangular blocks | 10 px | Edge to edge between blocks in the same group. |
| Clear gap between list rows with blocks or text only | 20 px | Edge to edge between content boxes in the same column. |
| Side gap between lists | 40 px | From the edge of one list column to the edge of the next. |
| Side gap between separate content groups | 80 px | From one group edge to the next. Use this gap to show where one section ends and the next begins. |

### 2.2 How to Use the Grid

1. Match the sizes in the UI to the design files. Record the grid, title baseline, content start, and gaps. Place the title and content first, then set the positions of local controls. Use space and alignment to set groups apart. Use a thin line or a distinct area of color when needed.
2. Lay out pages that pan sideways in the direction they scroll. The far edge of the view may show the start of the next group when there is more to read. Let users scroll to it. Users must be able to reach the far end of the last group and see every part of content that is wider than the view. Use a layout that can grow or shrink within set size limits.
3. Each content area should have one clear main direction to scroll. Use vertical scrolling where it fits the reading order, such as in long articles and forms. Use panning on both axes for content that needs it, such as a map.
4. If a brand page, an immersive media view, or a compact layout needs a different grid, record the offsets, the pages, and when the change applies. Set shared guides for that layout. Move rows and columns together when wrapped text, larger text, or touch targets need more room. Measure the letters and the full touch area in each component that needs it.
5. Scale layout sizes once using the host's scale. Use graphics that can change size. Supply bitmap images at the pixel density at which they will be drawn. Keep the same layout space for each version of an image. At the scales the host supports, keep edges sharp and text, guides, and input areas in line. You may use 100%, 140%, and 180% as test scales.

## 3. Type, Color, Icons, and Images

### 3.1 Type sizes and roles

- Prefer the Light weight of Segoe UI for wide page titles. Turn on Stylistic Set 20, a set of letter shapes, when the font and the system that draws it both support it. You may use Cambria or a brand font. Keep the same clear order of importance and line text up on the same guides.
- Set a fixed style for each role. The roles are page title, section title, item title, body text, supporting text, and action label. Use size, weight, and space to show what matters most. Apply the same rules across the UI for wrapping titles, cutting them short, and showing their full text.
- Make text styles you can use again for font family, weight, size, and line height. Start with the values in this table in a first version. Check the final values for easy reading, Chinese font fallback, and larger text settings.

| Text role | Size / line height (logical px) | Weight |
| --- | ---: | --- |
| Wide page title | 56 / 68 | Light |
| Section title | 26 / 34 | Regular |
| Item title | 18 / 26 | Regular or medium |
| Body text | 16 / 24 | Regular |
| Supporting text and short action labels | 14 / 20 | Regular |

Provide clear fallback fonts for Chinese and other character sets. Check weight, punctuation, baselines, and line breaks when Chinese and Western text appear together. If a translation or larger text makes the title take more lines, move the content down. When text has to be cut short, give users an accessible way to read the full text.

### 3.2 Color and Content Surfaces

- Set colors for the canvas, main text, secondary text, and brand accents. Set colors that show focus, selection, errors, and disabled controls. Use a small set of accent colors to draw attention to actions and content. Body text, titles, and every label must have at least **4.5:1** contrast against the background actually shown. Check them over accent colors and images and in every state that applies.
- Use flat surfaces and square corners for content blocks and tiles by default. Use space, solid color, type, or needed borders to show groups. Leave raised card shadows, decorative gradients, and a border around every item out of the main UI. Use round outlines where they have a set meaning, such as for Back or app bar icons. Keep light and shade in photos as part of the content.
- Use simple, flat icons in one color. Use the same icon for the same meaning. Commands usually have short labels. If a compact layout hides a visible label, keep the accessible name and give a hint that users can find with a pointer or keyboard. An icon may be smaller than its input area.
- Use images to help users identify, choose, or understand the story of the content. Use the same aspect ratio and crop rules for thumbnails of the same kind. Keep the main subject visible after a crop. Show names, numbers, and states as text that can scale and be translated. If a background image makes text hard to read, put the text on a solid color or keep the required contrast across the whole text area.

## 4. Content Structure and Navigation

| Content structure | Pattern | Behavior |
| --- | --- | --- |
| Large collections with groups, items, and details | Hub → Section → Detail | The hub shows real items that represent each section. Prefer sideways browsing in wide views. The section shows the full collection in a layout that fits it. The detail view shows one item or holds the main task. |
| A few peer pages, tabs, or sessions | Flat navigation | Use a top navigation bar or clear links in the content to switch between peers. For this type of switch, show a persistent Back button only when needed. |
| One flow or one tool | Start from the canvas | Set up the pages and steps to fit the task. Each step makes the current task and its main action clear. |

- In a hierarchy, the page title should show where the user is. Give users a clear way to go back when there is history. Back goes to the last page on the path the user took. It restores the content anchor, filters, sort order, and focus. If a link from outside the app opens a detail view, give the user a clear link to its parent. Show the app's Back control only when it has a valid history entry.
- Let a hub section title open the full section where needed. If the preview leaves out some items, show a cue such as "View all." Items can open their detail views directly.
- An app with levels may use a title menu or a top app bar to reach the hub and sections. Keep this main navigation entry in the same place and make it work the same way at each level where it is needed. Use links to move between pages. Use command controls to act or change data.
- If finding a specific item is the main task, put filters, sort, grouping, or view controls on the canvas. If free browsing is the main task, put less-used view commands in the bottom app bar. The current filter, sort order, and view must be clear.

### Semantic Zoom

You should consider Semantic Zoom for long, structured collections. If you use it, you must provide an item view and a group overview of the same collection. Use the groups, letters, or dates from that collection. The overview should fit within three lengths of the visible area, measured along the pan axis. The panning direction should stay the same. The link between the two layouts should be easy to follow. When a user picks a group in the overview, go to the item view and bring that group into view. When the view changes, you must keep the user's place through the matching content anchor and give focus to a valid target. Provide an overview control users can find or an equivalent keyboard action, so users can switch without a pinch gesture. Use optical zoom to make image details larger.

## 5. Where commands go

Choose where a command goes based on what it acts on and when the user needs it.

| Surface | When to use it | Requirement |
| --- | --- | --- |
| Content canvas | To do the main task or to see and work directly with content | Show main buttons where the task takes place. For example, put the Buy button with the product details. |
| Top app bar | To move between pages, sections, or sessions | Show it on request. Use the same navigation pattern across pages. |
| Bottom app bar | For secondary commands on this page, view changes, or actions on selected items | Keep it closed by default. An open bottom app bar normally covers the edge of the canvas. Return focus to the task when it closes. |
| Shared host surface | For system services such as search, share, devices, print, settings, or help | Prefer the host's standard entry point. If the host has no entry point, give the app a fixed one that fits what the command does. |
| Context menu | For text clipboard commands or local actions on objects that are hard to work with directly | Open it by the item, selection, or point where it was called. Use no more than five commands. Keep the host's cut, copy, and paste behavior. |
| Flyout | For options, more information, short input, or a confirmation just requested by the user | Anchor it to the point where the user opened it. Let users close it by tapping outside or pressing Esc. Close it when the user picks a command. Keep it open for changes such as a setting switch if the user can keep working in it. |
| Modal message dialog | When the app cannot go on until the user makes a choice or confirms an action | Make the background less noticeable. State the problem and the next actions clearly. Let the user end the interaction. |

### App Bar Rules

1. Place commands that are always available starting from the end edge. When there are many commands, group them by use. Groups can go at both ends. Keep each command in the same relative place across pages.
2. Put selection commands at the far start edge. Include Select all, Clear selection, and item actions where they apply. The bar may open on its own when the user starts a selection. It may stay open during a multi-selection or crop. Return to the default behavior when that state ends. Give users a way to close the bar while it is open.
3. Put New, Add, or Compose at the far end edge. Use the plus sign in the app bar only for this kind of command. Use "Delete / New" for standalone items and "Remove / Add" for members of a collection. In each pair, read the commands from the start edge toward the end edge.
4. Show only commands that apply to the current context. If a command is briefly unavailable and users need to know why, you may leave it disabled. If room is tight, put related commands in a flyout with a clear name, such as "Sort." The whole app bar should have at most ten commands. If a narrow snapped view needs a single row, you should show at most five commands directly and test the result.
5. In wide views, use one-color icons, round outlines, and short labels. If labels or groups change in a narrow view, you must keep the input areas, accessible names, and focus cues. Let users close an overlay bar to reach the scroll area at the bottom. If the bar stays open, it should leave room for the scrollbar and the last row of content.
6. Where the host allows it, an inward swipe from the top or bottom edge may open the app bar. A right-click in a suitable blank area of the canvas may also open it. Give users an entry point that is easy to find and can take keyboard focus. Respect the edge gestures and keyboard shortcuts reserved by the host. When the bar closes, return focus to the control that opened it or to the item the user was working on.
7. Put account management in Settings and text clipboard commands in the context menu. If a task requires sign-in, give users a clear sign-in entry point on that page.

## 6. Controls, Errors, and Progress

### 6.1 What each control does

| Need | Control and behavior |
| --- | --- |
| Do, submit, or cancel an action | Use a button with a verb that names the action. Make the main action of the page clear. |
| Open a page or an outside destination | Name a link for the place it opens. Keep the text short. A hint may show the destination. Make outside destinations clear. |
| Pick several independent options | Use checkboxes. A parent checkbox shows a mixed state when only some of its items are selected. |
| Pick one of a few options | Use radio buttons with a shared group label. A selection list may fit better when there are more options and space is tight. |
| Change an on or off setting that takes effect at once | Use a switch with clear on and off states. Use a checkbox if users have to submit the choice later. |
| Set a value within a fixed range | Use a slider with clear endpoints. Show the value, unit, and step size when the user needs them. |
| Step through single media items or browse a collection | To step through single items, you may use a page view with Previous and Next controls. A collection should have a list or grid that users can scroll and use to find items. Keep opening an item and selecting it as distinct actions. |

Check the states that apply to each interactive control. These include default, pointer hover, pressed, keyboard focus, selected, and disabled. Use text, an icon, or an outline to show errors, selection, and focus. Keep input labels easy to identify. If a check fails, keep any input the user can fix.

### 6.2 Give Feedback That Lets Work Continue

- **Local errors the user can fix.** Show inline text next to the field or item. Say how to fix the error. Clear the message as soon as the user fixes the problem.
- **Page-wide errors that still let work continue.** Show an inline message at the top of the page. If the issue is important and the user can take a step to fix it, use a consistent error or warning bar. Give users the relevant action and a close control with a text label.
- **Serious errors that block further work.** Use a modal message dialog. Say what happened, how to fix it, and what the user can do. Keep focus inside the dialog while it is open. Restore valid focus when it closes. Set initial focus so a stray input cannot trigger a dangerous action.
- **Immediate confirmation.** When the user starts an action, you may use an anchored flyout to explain what will happen and give a confirmation button. If the action fails later, use the error surface that fits the scope of the failure.

### 6.3 Waiting and progress

- You should show progress when an action is expected to take more than 2 seconds and its progress is hard to see. If the time varies and the action sometimes ends quickly, wait about 500 ms before showing progress. If it has already ended, show the result right away. Still give immediate feedback when an input is accepted or a control is pressed.
- Use a determinate progress bar when you can measure how much is done. Use an indeterminate progress bar when the time is unknown and the user can keep working. Use an indeterminate progress ring when the time is unknown and the action blocks input. If a bar can switch from indeterminate to determinate, keep its place and size.
- Put the progress indicator near the item or result area. Use status text to name the current task. On completion, cancellation, or failure, you must clear the wait state and show the result of that attempt. When the user tries again, show progress and errors for the new try. If determinate progress is shown and the action is expected to block input for more than 10 seconds, you should give users a way to cancel. You should also offer cancellation for other long actions that block input and can be canceled.

## 7. Touch, Pointer, Keyboard, and Direct Control

### 7.1 Touch Targets

| What to measure | Rule |
| --- | --- |
| Actual touch area | By default, each separate touch target is at least **9 × 9 mm**. At 135 PPI and 1× scale, this is about **48 × 48 device pixels**. |
| Gap between touch areas | By default, leave at least **2 mm** between actual touch areas. The touch areas must not overlap. For small targets, leave at least **9 mm** between centers. |
| Visible shape | Measure the visible shape and the actual touch area separately. Clear padding can give an icon button a larger touch area. |
| Frequent or high-cost actions | Use larger targets and gaps. Keep these targets away from scroll edges and places where a user may tap by mistake. |

Use **11 × 11 mm** as the base size for the touch area and its gap together. Prefer **13.5 × 13.5 mm** when space allows. You may use **7 × 7 mm** where a wrong tap has a low cost. You may use **5 × 5 mm** where space is tight and one gesture can fix a wrong tap. If you use an exception, you must record where space is tight, how users can do the same action another way, and the results of testing on real devices. When you know the device PPI, calculate device pixels as `mm × PPI ÷ 25.4`. Then use the host's actual drawing scale to convert to logical units. If you cannot measure the physical size reliably, use the host's standard touch size first and check it on common supported devices.

### 7.2 Gestures and Other Ways to Act

| Goal | Touch | Pointer and keyboard |
| --- | --- | --- |
| Activate or open | Tap the target. | Click it, or give it focus and press the activation key. |
| See content beyond the view | Slide or swipe along the main axis. | Provide a scrollbar, suitable wheel controls, and a way to pan with the keyboard. |
| Select several items | In a collection that scrolls on one axis, a short swipe at a right angle to that axis can toggle selection. | Give users a visible selection control or the host's standard way to select several items. |
| Get local commands | Press and hold, or use a visible entry point. | Use a right-click, the context menu key, or a control that can take focus. |
| Change the order of items | Drag an item and show where it can be dropped. | Support pointer drag and move commands that work with the keyboard. |
| Zoom | Pinch or spread in views that support zoom. | Provide clear zoom controls or shortcuts that match the host. |

- Use **Cross-slide** only for collections that pan on one axis and support selection or drag and drop. First check the main scroll direction and the distance the finger moved. Use about **2.7 mm** of movement to tell a tap, a pan, and a cross-slide apart. Use a selection zone about 90° wide, centered on the direction at a right angle to the scroll axis. Preview selection when the touch meets the distance and direction rules for selection. Change the selection when the user lifts their finger. Start a drag only if the item supports drag and drop and the movement passes its threshold. Stay on the page when selecting. Open the item on a tap. Content that moves on both axes should keep both gestures and offer a local way to select items.
- Show feedback at the start of the touch. While an item is dragged, it follows the input. When panning, the motion of the content itself shows what is happening. If the user cancels or moves out before the action takes effect, return to a state they can expect. Give main tasks visible controls for basic actions. Use a long press, double-click, pinch, hover, or edge gesture as another way to act.
- When the on-screen keyboard opens, scroll or move the layout so users can see the text they are entering and reach the focused field and related actions. Keep the edited value when the keyboard closes.
- Keep selection and navigation state when users change how they give input. Test the full path from opening the page to finishing the main task with only the keyboard. Check focus order, visible focus, and where focus goes when a popup closes.

## 8. Motion and keeping your place

| Change in the UI | Motion |
| --- | --- |
| A new page or its first content appears | Move against the reading direction on entry. On a left-to-right page, new content slides in from right to left. When several new areas appear, use reading order. |
| A visible container replaces a whole group of content | Use a transition for content entering and leaving. If several areas update together, start their transitions together. |
| The UI adds or removes items in a visible collection | Animate each changed item and each item in its group that moves. Start a batch of changes together. |
| A flyout, context menu, hint, or dialog opens or closes | Use a light overlay transition. Keep the link between the point where the user acted and the result clear. Use the host's motion if it is already available. |
| An app bar, warning bar, or edge panel opens or closes | Move it in from the edge it is attached to. Move it back out through that same edge. |
| A supporting element on the canvas appears or hides | Fade it in or out if no transition fits the case better. |
| The user drags and drops an item | Make the item follow the input. Preview valid drop points. Move nearby items aside as needed. A drop at an invalid point cancels the drag and sends the item back. |

Give input feedback even while a page transition runs. A new action can stop an earlier animation. Show the latest state in the end, and make sure focus and hit areas follow the actual UI. Follow the host's reduced motion setting. Turn off large moves, large size changes, and loops that are just decoration. Use an immediate change or a light fade to keep state cues. For each effect, record what starts it, its entry and exit directions, what happens when actions repeat quickly, and what happens with reduced motion.

## 9. Window Layout, Start, and System Features

### 9.1 Changes in layout

- **Wide views.** Use the grid in section 2. For a hub that pans sideways, use extra room mainly to show more content or more groups. Body text lines should stay short enough to read easily.
- **Medium views.** Current content and main actions should stay within reach. Use fewer columns, move items within their groups, or close panels for less-used tasks.
- **Narrow and portrait views.** Rearrange the layout to fit the available width and height. Prefer one column with vertical scrolling in a narrow snapped view. Reduce page margins, adjust the title size, and move commands as needed. Keep the same items and state. If the scroll direction changes, the arrangement of content and the scroll cues should make it clear.
- Choose breakpoints based on minimum content width, text size, available height, and actual touch areas. Record what changes in the layout at each breakpoint. Make sure content fits and controls work first, then adjust the open space. Across breakpoints, restore the current page, selection, form data, media position, and focus. If the scroll direction changes, use a stable item ID to restore the user's place. If a feature cannot fit in a very narrow area, you must keep an entry point for it. Request a larger view or open a suitable view only when the user starts the action.
- In supported wide, medium, and narrow views, check canvas alignment, access to main actions, and what happens when content goes past the view. You may use 1366 × 768, 1024 × 768, and a width of 320 px as reference viewports. Make the same checks when turning the device, making text larger, or opening the on-screen keyboard.

### 9.2 Start, Tiles, and Notifications

- **Start and resume.** If the host offers a start screen, use a simple brand color and mark to show right away that the app is starting. Switch as soon as the UI is ready for input. When the app resumes, first return users to where they were, then refresh data that has changed. Restore usable drafts that users have yet to submit.
- **Content tiles.** Give each tile one main action when it represents content or opens a destination on the canvas. Use its content, title, or icon to make its purpose clear. Align it to the same grid as the other content. Lists, images, and body text also fit on a Metro canvas.
- **Launch tiles.** When the host supports them, use a clear default square tile for a static launch entry. Use a live wide tile only when you can keep its content fresh. It should get an update at least once a week. For a short summary, you may use a number or status badge with a clear meaning. Each tile is one target. Its summary should lead to content users can find after opening the app. The tile should return to the default brand image if an update expires or updates are turned off. Keep private details out of entry points people can see in public.
- **Notifications.** Send them only for events that matter to the user and call for a timely notice. Group repeated updates from the same period. Open the matching content when the user opens a notification. Clear notifications as soon as they are out of date. Prefer the canvas for the result of the current task. For important information that needs immediate action, use a surface that stays visible and has the right priority.
- **Host services.** Share the selected content or the content in view. Show a preview as needed that matches what the app will share. Prefer the host's standard steps for file picking, printing, devices, and system permissions. If the host supports system shortcuts, launch tiles, or window snapping, you should follow its behavior.

## 10. Accessibility and Language

- Give pages and controls names, roles, states, and values that assistive technology can read. Give icon buttons names. Leave decorative images out of the reading order. Give images that carry information a matching description.
- Let users do the whole task with a keyboard. Match focus order to reading and task order. Move focus into a dialog when it opens. When it closes, return focus to the control that opened it or the next suitable place. After a page change, tell users what page or section opened. Make success, failure, and loading states easy to notice.
- Let text wrap and the layout change when text gets larger. Check text, action borders, focus, and selection marks in high-contrast colors. Give clear visual cues for selection, errors, and disabled states. Make the states available to assistive technology.
- Adapt text strings, numbers, dates, and units to the language. As a starting point, allow about 40% more width than the English text needs. Give each short label enough room for its real translation. Check that long translations can be read and can wrap, and that main labels and actions remain within reach.
- For right-to-left languages, mirror the start margin, navigation directions, the Back icon, and directional entry and exit motion. Check the meaning of direction in each image and symbol. Leave brand marks and shapes with no direction as they are.

## 11. Wide and Narrow Examples

The examples show a media library. The drawings use fixed-width text and all sizes are in logical pixels. `[#]` marks a thumbnail, and `[x]` marks a selected item. Notes outside each frame show layout and scroll direction.

### 11.1 Wide Hub

```text
        +--------------------------------------------------------------------+
        |                                                                    |
y=100   |      Library                                                       |  title baseline
        |                                                                    |
y=140   |      Recent                         Albums >            Places >   |  content starts
        |      [#] Coast      [#] Park        +-------+ +-------+ +----------|
        |                                     | Summer| | Winter| | Riverside|
        |      [#] Hills      [#] Lake        |       | |       | |          |
        |                                     +-------+ +-------+ +----------|  clipped at viewport
y=708   |                                                                    |  content ends
        |                                                                    |  bottom space: 60 px
        +--------------------------------------------------------------------+
                                 <---- horizontal pan ---->
```

- The viewport is 1366 × 768. The title and content start at `x = 120`. The title baseline is `y = 100`. The content area runs from `y = 140` to `y = 708`, with 60 px of open space below it.
- Recent has two columns. Each is 250 px wide, with a 40 px gap. The columns start at `x = 120` and `x = 410`. Leave 10 px between an image and its text, and a clear gap of 20 px between list items.
- Leave 80 px between groups. Albums starts at `x = 740`. It has two columns of square blocks, each 160 px wide, with a 10 px gap. Places starts at `x = 1150` and is 380 px wide. The first view shows 216 px of the group. Pan sideways to see the rest.
- Click the Albums title to open the section. Click a block to go straight to its details. When the user comes back, restore their place at that block. In a long Albums section, use Semantic Zoom to go to a given month.

### 11.2 Narrow Hub

```text
        +--------------------------------+
        |                                |
        |  Library                       |
        |                                |
        |  Recent                        |
        |  [#] Coast                     |
        |  [#] Hills                     |
        |  [#] Park                      |
        |                                |  |
        |  Albums >                      |  |
        |  +--------------------------+  |  v  vertical scroll
        |  | Summer                   |  |
        |  +--------------------------+  |
        |                                |
        |  +--------------------------+  |
        |  | Winter                   |  |
        +--------------------------------+
```

At 320 px wide, leave 20 px on each side. Put Recent and Albums one below the other, with one column in each group. If a wide view becomes narrow, use item IDs to restore the user's place, selection, and work in progress.

### 11.3 Selected Album in the Albums Section

```text
        +--------------------------------------------------------------------+
        |      Albums                                                        |
        |                                                                    |
        |      +-----------+ +-----------+                                   |
        |      | Summer [x]| | Winter    |                                   |
        |      +-----------+ +-----------+                                   |
        |                                                                    |
        |--------------------------------------------------------------------|  bottom app bar
        |  (x) Clear selection                                      (+) Add  |
        +--------------------------------------------------------------------+
```

The app bar is closed by default. When the user selects the Summer album, the bottom app bar shows Clear selection at the start edge. The Add command stays at the end edge. Keep the album on the canvas with a clear selection mark. Clear selection takes it out of that state.
