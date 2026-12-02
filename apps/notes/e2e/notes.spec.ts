import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function expectNoViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
}

function nav(page: Page) {
  return page.getByRole("navigation", { name: "Notebooks, sections and pages" });
}

async function selectWord(page: Page, word: string): Promise<void> {
  await page.evaluate((text) => {
    const walker = document.createTreeWalker(
      document.querySelector(".page-surface") ?? document.body,
      NodeFilter.SHOW_TEXT,
    );
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const index = node.textContent?.indexOf(text) ?? -1;
      if (index < 0) continue;
      const editor = node.parentElement?.closest<HTMLElement>("[data-note-editor]");
      editor?.focus();
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + text.length);
      const selection = document.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      return;
    }
    throw new Error(`No text "${text}" on the page.`);
  }, word);
}

test("browses notebooks, sections and pages in the navigation pane", async ({ page }) => {
  await page.goto("/");
  const pane = nav(page);
  await expect(pane.getByRole("heading", { name: "Personal" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Page title" })).toHaveValue("Kitchen refresh");
  await expect(page.getByText("Tuesday, November 24, 2026")).toBeVisible();
  await expect(pane.getByRole("button", { name: "Kitchen refresh" })).toHaveAttribute("aria-current", "page");
  await expectNoViolations(page);

  await pane.getByRole("button", { name: "Travel" }).click();
  await expect(pane.getByRole("heading", { name: "Travel" })).toBeVisible();
  await pane.getByRole("button", { name: "Packing list" }).click();
  await expect(page.getByRole("textbox", { name: "Page title" })).toHaveValue("Packing list");
  await expect(page).toHaveTitle("Packing list - Notes");

  await pane.getByRole("button", { name: "Notebooks", exact: true }).click();
  await expect(pane.getByRole("heading", { name: "Notebooks" })).toBeVisible();
  await pane.getByRole("button", { name: /^Work/u }).click();
  await pane.getByRole("button", { name: "Projects" }).click();
  await pane.getByRole("button", { name: "Atlas launch plan" }).click();
  await expect(page.getByRole("textbox", { name: "Page title" })).toHaveValue("Atlas launch plan");

  await pane.getByRole("button", { name: "Notebooks", exact: true }).click();
  await pane.getByRole("button", { name: "Recent notes" }).click();
  await expect(pane.getByRole("heading", { name: "Recent notes" })).toBeVisible();
  await expect(pane.getByRole("button", { name: /Packing list/u })).toBeVisible();

  await pane.getByRole("button", { name: "Search all notebooks" }).click();
  await pane.getByRole("searchbox", { name: "Search all notebooks" }).fill("starter");
  await expect(pane.getByText("1 page found")).toBeVisible();
  await pane.getByRole("button", { name: /Sourdough schedule/u }).click();
  await expect(page.getByRole("textbox", { name: "Page title" })).toHaveValue("Sourdough schedule");
  await expectNoViolations(page);

  await page.getByRole("button", { name: "Hide navigation" }).click();
  await expect(pane).toBeHidden();
  await page.getByRole("button", { name: "Show navigation" }).click();
  await expect(pane).toBeVisible();
});

test("creates a page, types in a new note container and keeps it after reload", async ({ page }) => {
  await page.goto("/");
  const pane = nav(page);
  await pane.getByRole("button", { name: "Page", exact: true }).click();
  const title = page.getByRole("textbox", { name: "Page title" });
  await expect(title).toBeFocused();
  await title.fill("Bike repairs");
  await expect(pane.getByRole("button", { name: "Bike repairs" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Click anywhere to start typing.")).toBeVisible();

  const surface = page.locator(".page-surface");
  await surface.click({ position: { x: 140, y: 80 } });
  const note = page.getByRole("textbox", { name: "Note" });
  await expect(note).toBeFocused();
  await page.keyboard.type("Pump the back tyre");
  await page.keyboard.press("Enter");
  await page.keyboard.type("New brake pads");
  await page.keyboard.press("Control+1");
  await expect(note.getByRole("checkbox", { name: "To do" })).not.toBeChecked();
  await note.getByRole("checkbox", { name: "To do" }).click();
  await expect(note.getByRole("checkbox", { name: "To do" })).toBeChecked();

  const frame = page.locator(".note-frame");
  const before = await frame.boundingBox();
  const grip = page.getByRole("button", { name: "Move note" });
  await grip.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const after = await frame.boundingBox();
  expect(after?.x).toBe((before?.x ?? 0) + 10);
  expect(after?.y).toBe((before?.y ?? 0) + 10);

  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Page title" })).toHaveValue("Bike repairs");
  await expect(page.getByRole("textbox", { name: "Note" })).toContainText("Pump the back tyre");
  await expect(page.getByRole("checkbox", { name: "To do" })).toBeChecked();
  await expectNoViolations(page);
});

test("formats text with the radial menu by mouse", async ({ page }) => {
  await page.goto("/");
  await selectWord(page, "worktop");
  const radial = page.getByRole("button", { name: "Radial menu" });
  await expect(radial).toBeVisible();
  await radial.click();
  const ring = page.getByRole("menu", { name: "Radial menu" });
  await expect(ring).toBeVisible();
  await expect(ring.getByRole("menuitemcheckbox", { name: "Bold" })).toHaveAttribute("aria-checked", "false");
  await expectNoViolations(page);

  await ring.getByRole("menuitemcheckbox", { name: "Bold" }).click();
  await expect(ring).toBeHidden();
  await expect(page.locator(".note-text strong", { hasText: "worktop" })).toHaveCount(1);

  await selectWord(page, "drawer");
  await radial.click();
  await page.getByRole("menuitem", { name: "More highlight (yellow) options" }).click();
  const dial = page.getByRole("menu", { name: "Highlight (Yellow)" });
  await expect(dial).toBeVisible();
  await dial.getByRole("menuitemradio", { name: "Green" }).click();
  await expect(dial).toBeHidden();
  await expect(page.locator('.note-text span[style*="background-color"]', { hasText: "drawer" })).toHaveCount(1);

  await selectWord(page, "oak");
  await radial.click();
  await page.getByRole("menuitem", { name: "Font", exact: true }).click();
  await page.getByRole("menuitem", { name: "Font size" }).click();
  await page.getByRole("menu", { name: "Font size" }).getByRole("menuitemradio", { name: "24 point" }).click();
  await expect(page.locator('.note-text span[style*="font-size: 24pt"]', { hasText: "oak" })).toHaveCount(1);
});

test("works the radial menu from the keyboard", async ({ page }) => {
  await page.goto("/");
  await selectWord(page, "alcove");
  await page.keyboard.press("Shift+F10");
  const ring = page.getByRole("menu", { name: "Radial menu" });
  await expect(ring).toBeVisible();
  const undo = ring.getByRole("menuitem", { name: "Undo", exact: true });
  await expect(undo).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(ring.getByRole("menuitemcheckbox", { name: "Bold" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(ring.getByRole("menuitem", { name: "More bold options" })).toBeFocused();
  await page.keyboard.press("Enter");
  const styles = page.getByRole("menu", { name: "Bold", exact: true });
  await expect(styles).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(styles.getByRole("menuitemcheckbox", { name: "Italic" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(ring).toBeVisible();
  await expect(ring.getByRole("menuitem", { name: "More bold options" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(styles).toBeHidden();
  await expect(page.locator(".note-text em", { hasText: "alcove" })).toHaveCount(1);
  await expect(page.getByRole("textbox", { name: "Note" }).first()).toBeFocused();

  await page.keyboard.press("Shift+F10");
  await expect(ring).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(ring).toBeHidden();
  await expect(page.getByRole("textbox", { name: "Note" }).first()).toBeFocused();

  await page.keyboard.press("Control+z");
  await expect(page.locator(".note-text em", { hasText: "alcove" })).toHaveCount(0);
});

test("inserts a table from the radial menu, adds a row and undoes it", async ({ page }) => {
  await page.goto("/");
  await selectWord(page, "worktop");
  const radial = page.getByRole("button", { name: "Radial menu" });
  await radial.click();
  await page.getByRole("menuitem", { name: "Insert", exact: true }).click();
  await page.getByRole("menuitem", { name: "Table", exact: true }).click();
  const note = page.getByRole("textbox", { name: "Note" }).first();
  const table = note.locator("table");
  await expect(table.locator("tr")).toHaveCount(2);
  await expect(note).toBeFocused();
  await page.keyboard.type("Oak");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Pine");
  await expect(table.locator("td").nth(1)).toHaveText("Pine");

  await radial.click();
  await page.getByRole("menuitem", { name: "Insert", exact: true }).click();
  await page.getByRole("menuitem", { name: "Add row" }).click();
  await expect(table.locator("tr")).toHaveCount(3);
  await expect(note).toBeFocused();
  await page.keyboard.press("Control+z");
  await expect(table.locator("tr")).toHaveCount(2);
  await expect(table.locator("td").first()).toHaveText("Oak");
});

test("opens notes saved as HTML by earlier versions", async ({ page }) => {
  const html =
    '<p><span class="notes-tag notes-tag--todo" contenteditable="false" role="checkbox" aria-checked="true" aria-label="To do"></span>Old task</p><table class="notes-table"><tbody><tr><td><b>Cell</b></td><td><br></td></tr></tbody></table>';
  const data = {
    notebooks: [
      {
        id: "old",
        name: "Old notebook",
        color: "#80397b",
        sections: [
          {
            id: "old-section",
            name: "Old section",
            color: "#8aa8e4",
            pages: [
              {
                id: "old-page",
                title: "Old page",
                created: 0,
                items: [{ id: "old-note", kind: "text", x: 0, y: 0, width: 360, html }],
                ink: [],
              },
            ],
          },
        ],
      },
    ],
    recent: [],
    pageId: "old-page",
    settings: {},
  };
  await page.addInitScript((stored) => localStorage.setItem("metro.notes.v2", stored), JSON.stringify(data));
  await page.goto("/");
  const note = page.getByRole("textbox", { name: "Note" });
  await expect(note.getByRole("checkbox", { name: "To do" })).toBeChecked();
  await expect(note).toContainText("Old task");
  await expect(note.locator("td strong")).toHaveText("Cell");
  await expect(note.locator("td")).toHaveCount(2);
});

test("draws ink with the pen from the app bar and undoes it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Show page commands" }).click();
  const bar = page.getByRole("dialog", { name: "Page commands" });
  await bar.getByRole("button", { name: "Draw" }).click();
  await expect(bar.getByRole("button", { name: "Pen", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  const strokes = page.locator(".page-ink path");
  const count = await strokes.count();
  const surface = await page.locator(".page-surface").boundingBox();
  if (!surface) throw new Error("No canvas");
  await page.mouse.move(surface.x + 60, surface.y + 520);
  await page.mouse.down();
  await page.mouse.move(surface.x + 160, surface.y + 560, { steps: 8 });
  await page.mouse.move(surface.x + 260, surface.y + 520, { steps: 8 });
  await page.mouse.up();
  await expect(strokes).toHaveCount(count + 1);
  await expect(page.getByRole("button", { name: "Drawing menu" })).toBeVisible();

  await page.getByRole("button", { name: "Show page commands" }).click();
  await bar.getByRole("button", { name: "Undo" }).click();
  await expect(strokes).toHaveCount(count);
  await bar.getByRole("button", { name: "Draw" }).click();
  await expect(page.getByRole("button", { name: "Drawing menu" })).toBeHidden();
});

test("renames, makes subpages and deletes pages", async ({ page }) => {
  await page.goto("/");
  const pane = nav(page);
  await pane.getByRole("button", { name: "Garden plan" }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Rename page" }).click();
  const field = page.getByRole("textbox", { name: "Page title" }).last();
  await field.fill("Spring garden");
  await page.getByRole("button", { name: "Rename" }).click();
  await expect(pane.getByRole("button", { name: "Spring garden" })).toBeVisible();

  await pane.getByRole("button", { name: "Spring garden" }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Make subpage" }).click();
  await expect(pane.locator("li[data-subpage]", { hasText: "Spring garden" })).toHaveCount(1);

  await pane.getByRole("button", { name: "Spring garden" }).click();
  await page.getByRole("button", { name: "Show page commands" }).click();
  await page.getByRole("dialog", { name: "Page commands" }).getByRole("button", { name: "Delete page" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Delete page?" });
  await expect(confirm).toBeVisible();
  await expectNoViolations(page);
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(pane.getByRole("button", { name: "Spring garden" })).toHaveCount(0);
});

test("opens Options from the Settings charm", async ({ page }) => {
  await page.goto("/");
  const width = page.viewportSize()?.width ?? 1366;
  await page.mouse.move(width - 2, 2);
  await page.mouse.move(width - 2, 200, { steps: 6 });
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Options" }).click();
  const pane = page.getByRole("dialog", { name: "Options" });
  await expect(pane).toBeVisible();
  await expectNoViolations(page);
  await pane.getByRole("switch", { name: "Show the navigation pane" }).click();
  await page.keyboard.press("Escape");
  await expect(nav(page)).toBeHidden();
  await page.reload();
  await expect(nav(page)).toBeHidden();
});

test("narrow windows show navigation and the page as separate screens", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await expect(nav(page)).toBeHidden();
  await expect(page.getByRole("textbox", { name: "Page title" })).toHaveValue("Kitchen refresh");
  await page.getByRole("button", { name: "Home pages" }).click();
  const pane = nav(page);
  await expect(pane.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Page title" })).toBeHidden();
  await pane.getByRole("button", { name: "Personal sections" }).click();
  await pane.getByRole("button", { name: "Travel" }).click();
  await pane.getByRole("button", { name: "Coast weekend" }).click();
  await expect(page.getByRole("textbox", { name: "Page title" })).toHaveValue("Coast weekend");
  await expectNoViolations(page);
  await page.goBack();
  await expect(pane.getByRole("heading", { name: "Travel" })).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`passes axe in the ${colorScheme} scheme on the page, the radial menu and the navigation`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await expect(page.locator(".metro-provider").first()).toHaveAttribute("data-metro-theme", colorScheme);
    await expectNoViolations(page);
    await selectWord(page, "worktop");
    await page.getByRole("button", { name: "Radial menu" }).click();
    await expect(page.getByRole("menu", { name: "Radial menu" })).toBeVisible();
    await expectNoViolations(page);
    await page.keyboard.press("Escape");
    await nav(page).getByRole("button", { name: "Notebooks", exact: true }).click();
    await expectNoViolations(page);
    await page.setViewportSize({ width: 320, height: 640 });
    await expectNoViolations(page);
  });
}

test("keeps the chosen theme after reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const provider = page.locator(".metro-provider").first();
  await expect(provider).toHaveAttribute("data-metro-theme", "light");
  const width = page.viewportSize()?.width ?? 1366;
  await page.mouse.move(width - 2, 2);
  await page.mouse.move(width - 2, 200, { steps: 6 });
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Options" }).click();
  const pane = page.getByRole("dialog", { name: "Options" });
  await pane.getByRole("combobox", { name: "Theme" }).click();
  await page.getByRole("option", { name: "Dark" }).click();
  await expect(provider).toHaveAttribute("data-metro-theme", "dark");
  await expectNoViolations(page);
  await page.keyboard.press("Escape");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(provider).toHaveAttribute("data-metro-theme", "dark");
});

test("keeps ink visible and editable on a narrow page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 720 });
  await page.goto("/");
  await page.getByRole("button", { name: "Show page commands" }).click();
  const bar = page.getByRole("dialog", { name: "Page commands" });
  await bar.getByRole("button", { name: "Draw" }).click();
  await page.keyboard.press("Escape");

  const surface = await page.locator(".page-surface").boundingBox();
  if (!surface) throw new Error("No canvas");
  const strokes = page.locator(".page-ink path");
  const count = await strokes.count();
  await page.mouse.move(surface.x + 60, surface.y + 160);
  await page.mouse.down();
  await page.mouse.move(surface.x + 150, surface.y + 180, { steps: 4 });
  await page.mouse.up();
  await expect(strokes).toHaveCount(count + 1);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(strokes).toHaveCount(count + 1);
});

test("inserts a link with a bare domain from the keyboard", async ({ page }) => {
  await page.goto("/");
  await selectWord(page, "worktop");
  await page.getByRole("button", { name: "Radial menu" }).click();
  await page.getByRole("menuitem", { name: "Insert", exact: true }).click();
  await page.getByRole("menuitem", { name: "Link", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Link" });
  const address = dialog.getByRole("textbox", { name: "Address" });
  await address.fill("not a domain");
  await expect(dialog.getByText("Enter a valid link address.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Insert" })).toBeDisabled();
  await address.fill("example.com");
  await address.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: "worktop" })).toHaveAttribute("href", "https://example.com/");
});
