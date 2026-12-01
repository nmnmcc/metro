# Calendar

A Metro re-creation of the Windows 8.1 Calendar app, built with the Metro packages and React 19. The folder and package name (`@nmnmcc/metro-todo`) stay as they are; the app itself is Calendar. All people, places and events are made up, and the seed events are placed around today's date.

## What it covers

- **Views.** What's next, Day, Work week, Week and Month. Month is the default. The top navigation bar switches views. Open it with a right-click on the canvas, Win+Z, an edge swipe or the menu button in the header. The bottom app bar holds Today and New (+). An `AppBarGroup` opens and closes both bars together.
- **Month.** A full-window grid with a Light month title, weekday headers, days outside the month dimmed and today marked in the accent colour. Timed events show as text in their calendar colour, all-day events as filled bars, and "+n more" opens the Day view.
- **Day, Work week, Week.** An hour grid with an all-day row, a current-time line and overlapping events side by side. Busy, tentative, free and out-of-office events each look different. On wide screens the Day view shows up to four days, depending on the width.
- **What's next.** A full-bleed photo with today's date in large type, next to an agenda of upcoming events grouped by day.
- **Paging.** Edge arrows that appear on hover, the mouse wheel (vertical in Month, horizontal elsewhere), a touch swipe, or PageUp/PageDown. The new period slides in from the side it came from.
- **Quick add.** Click an empty day or hour slot to open a flyout with the title, start, length, place and calendar, plus "More details".
- **Event details.** When, Start, How long (0 minutes to All day, or Custom with an end), Where and Calendar in a column in the calendar's colour. "Show more" adds How often (once, daily, weekdays, weekly, monthly, yearly), Reminder, Status, Who and Private. A large title and the message sit on the right. Save (also Ctrl+S), Delete (with a confirmation flyout) and Close (asks to save changes) are at the top end. Browser Back closes the page.
- **Themes.** Light and dark, following the system by default. Settings → Options → Theme switches between "Use system setting", Light and Dark at once, and the choice is saved. The purple accent stays the same in both themes. All UI colours come from theme tokens. Calendar colours are a fixed content palette: filled events keep light text, and on the dark canvas the coloured text is mixed toward the text colour so it stays readable. The What's next date keeps a dark scrim with light text in both themes.
- **Settings charm.** Options (theme, show or hide each calendar, calendar colours, first day of the week), Accounts, About and Privacy. Open it from the charms (hot corners, Win+C or Win+I) or the settings button in the header.
- **Keyboard.** Arrow keys move between days and hour slots, and Enter adds an event. PageUp/PageDown change the period. Ctrl+Up/Down zoom between Day, Work week, Week and Month. Alt+1–5 pick a view, and Home goes to today.
- **Persistence.** Events, calendars and options are saved in `localStorage` (`metro-calendar:v1`) and kept in sync across tabs. A notice offers to try again if saving fails.

## Layouts

- **Wide (1366 px and up):** the full month grid, or an hour grid with day columns.
- **Narrow (under 500 px, including the 320 px snapped view):** Month becomes a small month above the selected day's agenda. Week and Work week become a vertically scrolling agenda, and Day becomes a single hour column. What's next stacks the photo above the list.
- **Phone (coarse pointer, under 40em):** the same narrow layouts. The bottom phone app bar holds Today and New, with the views and Settings in its menu.

## Run

```sh
pnpm --filter @nmnmcc/metro-todo dev       # http://localhost:5173
pnpm --filter @nmnmcc/metro-todo build
pnpm --filter @nmnmcc/metro-todo test:e2e  # Playwright with axe
```
