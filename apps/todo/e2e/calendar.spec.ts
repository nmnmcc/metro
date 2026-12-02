import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

test.use({ actionTimeout: 5000 });

const fixedNow = new Date(2026, 10, 18, 10, 0);

async function open(page: Page, query = ""): Promise<void> {
  await page.clock.install({ time: fixedNow });
  await page.goto(`./${query}`);
  await expect(page.locator(".cal-title").first()).toBeVisible();
}

/** Opens a page that may have no `.cal-title`, such as What's next or an event, at phone size. */
async function openPhone(page: Page, query: string): Promise<void> {
  await page.clock.install({ time: fixedNow });
  await page.goto(`./${query}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
}

async function expectAccessibleIn(page: Page, colorScheme: "light" | "dark"): Promise<void> {
  await page.emulateMedia({ colorScheme });
  await expect(page.locator(".metro-provider").first()).toHaveAttribute("data-metro-theme", colorScheme);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations, `${colorScheme} theme`).toEqual([]);
}

async function expectAccessible(page: Page): Promise<void> {
  await expectAccessibleIn(page, "light");
  await expectAccessibleIn(page, "dark");
  await page.emulateMedia({ colorScheme: null });
}

function monthTitle(page: Page) {
  return page.getByRole("heading", { level: 1 });
}

test("opens on the month with today highlighted and passes axe", async ({ page }) => {
  await open(page);
  await expect(monthTitle(page)).toHaveText("November 2026");
  const today = page.locator(".cal-month td[data-today]");
  await expect(today).toHaveCount(1);
  await expect(today.locator(".cal-month-number")).toHaveText("18");
  await expect(page.getByRole("button", { name: "Lap swim, 8:00 AM, Calendar" })).toBeVisible();
  await expectAccessible(page);
});

test("switches views from the top bar, the keyboard and zoom", async ({ page }) => {
  await open(page);
  await page
    .locator(".cal-month-day")
    .first()
    .click({ button: "right", position: { x: 8, y: 8 } });
  const views = page.getByRole("dialog", { name: "Views" });
  await expect(views).toBeVisible();
  await expect(views.getByRole("link", { name: "Month" })).toHaveAttribute("aria-current", "page");
  await expectAccessible(page);
  await views.getByRole("link", { name: "Week", exact: true }).click();
  await expect(monthTitle(page)).toHaveText("November 15 – 21, 2026");
  await expect(views).toBeHidden();
  await expect(page).toHaveURL(/view=week/u);
  await expect(
    page.getByRole("button", { name: /^Design review: wayfinding signs, Studio loft, 11:00/u }),
  ).toBeVisible();

  await page.keyboard.press("Alt+2");
  await expect(page).toHaveURL(/view=day/u);
  await expect(page.getByRole("button", { name: /18 Wednesday, November 2026. Show in Day view/u })).toBeVisible();

  await page.keyboard.press("Control+ArrowUp");
  await expect(page).toHaveURL(/view=workweek/u);
  await expect(monthTitle(page)).toHaveText("November 16 – 20, 2026");

  await page.keyboard.press("Alt+1");
  await expect(page.getByRole("heading", { name: "Upcoming events" })).toBeAttached();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await expectAccessible(page);
});

test("pages through months with the keyboard, the arrows and the wheel", async ({ page }) => {
  await open(page);
  await page.locator(".cal-month-day").first().focus();
  await page.keyboard.press("PageDown");
  await expect(monthTitle(page)).toHaveText("December 2026");
  await page.locator(".cal-pager").hover();
  await page.getByRole("button", { name: "Next month" }).click();
  await expect(monthTitle(page)).toHaveText("January 2027");
  await page.mouse.wheel(0, -200);
  await expect(monthTitle(page)).toHaveText("December 2026");
  await page.keyboard.press("Home");
  await expect(monthTitle(page)).toHaveText("November 2026");

  await page
    .locator(".cal-month-day")
    .first()
    .click({ button: "right", position: { x: 8, y: 8 } });
  await page.getByRole("dialog", { name: "Views" }).getByRole("link", { name: "Week", exact: true }).click();
  await page.keyboard.press("PageUp");
  await expect(monthTitle(page)).toHaveText("November 8 – 14, 2026");
});

test("adds an event with quick add and keeps it after a reload", async ({ page }) => {
  await open(page);
  await page
    .getByRole("button", { name: /^Wednesday, November 25, 2026, \d+ events?\. Add an event/u })
    .click({ position: { x: 8, y: 8 } });
  const flyout = page.getByRole("dialog", { name: "New event" });
  await expect(flyout).toBeVisible();
  await flyout.getByRole("textbox", { name: "Title" }).fill("Pick up the quilt");
  await flyout.getByRole("textbox", { name: "Where" }).fill("Thread & Needle");
  await flyout.getByRole("button", { name: "Add" }).click();
  await expect(flyout).toBeHidden();
  await expect(page.getByRole("button", { name: "Pick up the quilt, Calendar" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Pick up the quilt, Calendar" })).toBeVisible();
});

test("edits and deletes an event on its details page", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Lap swim, 8:00 AM, Calendar" }).click();
  const form = page.getByRole("form", { name: "Event details" });
  await expect(form).toBeVisible();
  await expect(form.getByRole("textbox", { name: "Title" })).toHaveValue("Lap swim");
  await expectAccessible(page);

  await form.getByRole("textbox", { name: "Title" }).fill("Long swim");
  await form.getByRole("button", { name: "Show more" }).click();
  await expect(form.getByText("How often")).toBeVisible();
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByRole("button", { name: "Long swim, 8:00 AM, Calendar" })).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Long swim, 8:00 AM, Calendar" }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete this event?" });
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("form", { name: "Event details" })).toBeHidden();
  await expect(page.getByRole("button", { name: /^Long swim/u })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: /^Long swim/u })).toHaveCount(0);
});

test("asks before closing a changed event and goes back with the browser", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /^Lap swim/u }).click();
  const form = page.getByRole("form", { name: "Event details" });
  await form.getByRole("textbox", { name: "Where" }).fill("Harbour Baths");
  await form.getByRole("button", { name: "Close" }).click();
  const ask = page.getByRole("dialog", { name: "Save changes to this event?" });
  await ask.getByRole("button", { name: "Don't save" }).click();
  await expect(form).toBeHidden();
  await expect(monthTitle(page)).toHaveText("November 2026");

  await page.getByRole("button", { name: /^Lap swim/u }).click();
  await page.goBack();
  await expect(page.getByRole("form", { name: "Event details" })).toBeHidden();
});

test("keeps entry fields when the event's end is before its start", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /^Lap swim/u }).click();
  const form = page.getByRole("form", { name: "Event details" });
  await form.getByRole("textbox", { name: "Title" }).fill("Morning practice");
  await form.getByRole("textbox", { name: "Where" }).fill("Harbour Baths");
  await form.getByRole("combobox", { name: "How long" }).click();
  await page.getByRole("option", { name: "Custom" }).click();
  await form.getByRole("group", { name: "End", exact: true }).getByRole("combobox", { name: "day" }).click();
  await page.getByRole("option", { name: "17", exact: true }).click();
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("alert")).toHaveText("The end has to be after the start.");
  await expect(form.getByRole("textbox", { name: "Title" })).toHaveValue("Morning practice");
  await expect(form.getByRole("textbox", { name: "Where" })).toHaveValue("Harbour Baths");
});

test("closes a reloaded event without creating a duplicate calendar entry", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /^Lap swim/u }).click();
  await expect(page).toHaveURL(/event=swim/u);
  await page.reload();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page).not.toHaveURL(/event=swim/u);
  await page.goForward();
  await expect(page.getByRole("form", { name: "Event details" })).toBeVisible();
});

test("scrolls the full hour grid on a day without all-day events", async ({ page }) => {
  await open(page, "?view=day&date=2026-11-18");
  await page.locator('.cal-slot[data-column="1"]').first().focus();
  await page.setViewportSize({ width: 390, height: 640 });
  await expect(page.locator(".cal-time-all-day")).toHaveCount(0);
  await expect(page.locator('.cal-slot[data-column="1"]')).toHaveCount(0);
  await expect(page.locator('.cal-slot[tabindex="0"]')).toHaveCount(1);
  const scrolls = await page.locator(".cal-time-scroll").evaluate((grid) => grid.scrollHeight > grid.clientHeight);
  expect(scrolls).toBe(true);
  await expect(page.getByRole("button", { name: /^Wednesday, November 18, 11:00 PM/u })).toBeAttached();
  await page.getByRole("button", { name: /^Wednesday, November 18, 11:00 PM/u }).click();
  await expect(page.getByRole("dialog", { name: "New event" })).toBeVisible();
});

test("moves through days with arrow keys and adds from the keyboard", async ({ page }) => {
  await open(page);
  await page.locator(".cal-month-day[tabindex='0']").focus();
  await expect(page.locator(".cal-month-day:focus")).toHaveAccessibleName(/^Today, Wednesday, November 18/u);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".cal-month-day:focus")).toHaveAccessibleName(/^Thursday, November 26/u);
  await page.keyboard.press("Enter");
  const flyout = page.getByRole("dialog", { name: "New event" });
  await expect(flyout.getByRole("textbox", { name: "Title" })).toBeFocused();
  await page.keyboard.type("Pie tasting");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Pie tasting, Calendar" })).toBeVisible();
  await page.locator(".cal-month-day[tabindex='0']").focus();
  await page.keyboard.press("Enter");
  await expect(flyout).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(flyout).toBeHidden();
});

test("hides a calendar from the Options settings", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Options" }).click();
  const options = page.getByRole("dialog", { name: "Options" });
  await options.getByRole("switch", { name: "Work" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /Studio stand-up/u })).toHaveCount(0);
});

test("keeps the theme chosen in Options after a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page);
  const provider = page.locator(".metro-provider").first();
  await expect(provider).toHaveAttribute("data-metro-theme", "light");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Options" }).click();
  const options = page.getByRole("dialog", { name: "Options" });
  await options.getByRole("combobox", { name: "Theme" }).click();
  await page.getByRole("option", { name: "Dark" }).click();
  await expect(provider).toHaveAttribute("data-metro-theme", "dark");
  await page.reload();
  await expect(provider).toHaveAttribute("data-metro-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(provider).toHaveAttribute("data-metro-theme", "dark");
});

test.describe("snapped", () => {
  test.use({ viewport: { width: 320, height: 768 } });

  test("shows a small month and the selected day's agenda", async ({ page }) => {
    await open(page);
    await expect(page.locator(".cal-mini")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
    await page.getByRole("button", { name: /^Thursday, November 19, 2026/u }).click();
    await expect(page.getByRole("heading", { name: "Tomorrow" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Museum of Maps/u })).toHaveCount(0);
    await expectAccessible(page);
  });
});

test.describe("daylight saving", () => {
  test.use({ timezoneId: "America/New_York", viewport: { width: 390, height: 640 } });

  test("keeps all-day events on their date across a clock change", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "metro-calendar:v1",
        JSON.stringify({
          calendars: [{ id: "personal", name: "Calendar", color: "#6b2fa0", visible: true }],
          events: [
            {
              id: "maintenance",
              calendarId: "personal",
              title: "Maintenance",
              start: "2026-03-08T00:00",
              duration: 1440,
              allDay: true,
            },
          ],
        }),
      );
    });
    await open(page, "?view=day&date=2026-03-08");
    await expect(page.getByRole("button", { name: /Maintenance/u })).toBeVisible();
    await page.keyboard.press("PageDown");
    await expect(page).toHaveURL(/date=2026-03-09/u);
    await expect(page.getByRole("button", { name: /Maintenance/u })).toHaveCount(0);
  });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  for (const view of ["month", "week", "day", "next"]) {
    test(`passes axe in the ${view} view`, async ({ page }) => {
      await openPhone(page, `?view=${view}&date=2026-11-18`);
      await expect(page.getByRole("toolbar", { name: "Calendar commands" })).toBeVisible();
      await expectAccessible(page);
    });
  }

  test("passes axe on an event's details", async ({ page }) => {
    await openPhone(page, "?view=month&date=2026-11-18&event=swim&at=2026-11-18T08:00");
    await expect(page.getByRole("form", { name: "Event details" })).toBeVisible();
    await expectAccessible(page);
  });

  test("passes axe in Options", async ({ page }) => {
    await open(page);
    await page.getByRole("toolbar", { name: "Calendar commands" }).getByRole("button", { name: "More" }).click();
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.getByRole("dialog", { name: "Options" })).toBeVisible();
    await expectAccessible(page);
  });
});
