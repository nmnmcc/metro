import { readFile } from "node:fs/promises";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function expectNoViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
}

test("shows starter notes on the Metro wide and medium canvas", async ({ page }) => {
  await page.goto("/");
  const heading = page.getByRole("heading", { name: "Notes", exact: true });
  const library = page.getByRole("region", { name: "Notebook" });
  await expect(library.getByRole("heading", { name: "Pinned" })).toBeVisible();
  expect((await heading.boundingBox())?.x).toBe(120);
  expect((await library.boundingBox())?.y).toBe(140);
  const title = page.getByRole("textbox", { name: "Note title" });
  await expect(title).toHaveValue("Kitchen window herbs");
  await expect(title).not.toBeFocused();
  expect(new URL(page.url()).hash).toBe("");
  const herbs = library.getByRole("link", { name: "Kitchen window herbs" });
  await herbs.press("Enter");
  await expect(title).toBeFocused();
  await expect(herbs).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("textbox", { name: "Note content" })).toHaveValue(/basil needs/iu);
  await page.setViewportSize({ width: 1024, height: 768 });
  expect((await heading.boundingBox())?.x).toBe(60);
  expect((await library.boundingBox())?.y).toBe(120);
  await expect(title).toBeFocused();
  await page.goBack();
  await expect(herbs).toBeFocused();
  await title.focus();
  await expect(page).toHaveURL(/#note=kitchen-window$/u);
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(title).toBeFocused();
  await expect(library).toBeHidden();
});

test("creates notes, finds text in the body and restores the current saved draft", async ({ page }) => {
  await page.goto("/");
  const newNote = page.getByRole("button", { name: "New note" });
  const title = page.getByRole("textbox", { name: "Note title" });
  const body = page.getByRole("textbox", { name: "Note content" });
  await newNote.press("Enter");
  await expect(title).toBeFocused();
  await title.fill("Weekend trip");
  await body.fill("Pack a raincoat.\nCheck the ferry schedule.");
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await newNote.click();
  await title.fill("Shopping");
  await body.fill("Oats and apples");

  const search = page.getByRole("searchbox", { name: "Search notes" });
  const trip = page.getByRole("link", { name: "Weekend trip" });
  const shopping = page.getByRole("link", { name: "Shopping" });
  await search.fill("a missing term");
  await expect(page.getByText("No matching notes.")).toBeVisible();
  await search.fill("FERRY");
  await expect(shopping).toHaveCount(0);
  await trip.press("Enter");
  await expect(title).toBeFocused();
  await expect(body).toHaveValue("Pack a raincoat.\nCheck the ferry schedule.");

  await page.reload();
  await expect(title).toHaveValue("Weekend trip");
  await expect(body).toHaveValue("Pack a raincoat.\nCheck the ferry schedule.");
  await shopping.click();
  await expect(body).toHaveValue("Oats and apples");
});

test("pins and downloads plain text through the app bar", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const note = page.getByRole("link", { name: "Saturday walk" });
  await note.press("Enter");
  const commands = page.getByRole("button", { name: "Show note commands" });
  const bar = page.getByRole("dialog", { name: "Note commands" });
  await expect(commands).toHaveAttribute("aria-expanded", "false");
  await commands.press("Enter");
  await expect(bar).toBeVisible();
  await expect(bar.getByRole("button", { name: "Close note commands" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const pin = bar.getByRole("button", { name: "Pin note" });
  await expect(pin).toBeFocused();
  await pin.press("Enter");
  await expect(bar).toBeHidden();
  await expect(commands).toBeFocused();
  await expect(page.getByRole("region", { name: "Pinned" }).getByRole("link", { name: "Saturday walk" })).toBeVisible();
  await page.reload();
  await commands.click();
  await expect(bar.getByRole("button", { name: "Unpin note" })).toBeVisible();
  const download = page.waitForEvent("download");
  await bar.getByRole("button", { name: "Download note" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("Saturday walk.txt");
  expect(await readFile(await file.path(), "utf8")).toContain("Take the river path");
});

test("cancels deletion, confirms deletion and returns focus", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("metro.notes.v1") === null) localStorage.setItem("metro.notes.v1", "[]");
  });
  await page.goto("/");
  await expect(page.getByText("No notes yet.")).toBeVisible();
  const newNote = page.getByRole("button", { name: "New note" });
  await newNote.click();
  await page.getByRole("textbox", { name: "Note title" }).fill("Old draft");
  const commands = page.getByRole("button", { name: "Show note commands" });
  const trigger = page.getByRole("button", { name: "Delete note", exact: true });
  const dialog = page.getByRole("dialog", { name: "Delete note", exact: true });

  await commands.press("Enter");
  await trigger.press("Enter");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(commands).toBeFocused();
  await expect(page.getByRole("textbox", { name: "Note title" })).toHaveValue("Old draft");

  await commands.press("Enter");
  await trigger.press("Enter");
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(newNote).toBeFocused();
  await expect(page.getByText("No notes yet.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("No notes yet.")).toBeVisible();
});

test("switches to one pane at 320px and restores the search and originating note", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "Search notes" });
  await search.fill("footbridge");
  const walk = page.getByRole("link", { name: "Saturday walk" });
  await walk.press("Enter");
  const body = page.getByRole("textbox", { name: "Note content" });
  await body.fill("Bring binoculars.");
  await search.fill("binoculars");
  await body.focus();
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(body).toBeFocused();
  await expect(body).toHaveValue("Bring binoculars.");
  await expect(search).toBeHidden();
  await expect(page.getByRole("heading", { name: "Edit note" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expectNoViolations(page);

  await page.getByRole("link", { name: "All notes" }).press("Enter");
  await expect(search).toHaveValue("binoculars");
  await expect(walk).toBeFocused();
  await expect(body).toBeHidden();
  await page.goForward();
  await expect(page.getByRole("textbox", { name: "Note title" })).toBeFocused();
  await expect(body).toHaveValue("Bring binoculars.");

  await page.getByRole("button", { name: "Show note commands" }).click();
  await page.getByRole("button", { name: "Delete note", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Delete note" })).toBeVisible();
  await expectNoViolations(page);
});

test.describe("phone Notes", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 640 }, colorScheme: "dark" });

  test("keeps note commands available with touch and dark theme", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "New note" }).tap();
    const body = page.getByRole("textbox", { name: "Note content" });
    await expect(body).toBeVisible();
    const commands = page.getByRole("button", { name: "Show note commands" });
    await expect(commands).toHaveAttribute("aria-expanded", "false");
    await commands.tap();
    await page.getByRole("button", { name: "Delete note", exact: true }).tap();
    const cancel = page.getByRole("button", { name: "Cancel" });
    await expect(cancel).toBeFocused();
    await cancel.tap();
    await expect(commands).toBeFocused();
    await expectNoViolations(page);
  });
});

test("keeps edits available for export when saved notes cannot be opened", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("metro.notes.v1", "{"));
  await page.goto("/");
  await expect(page.getByText("Saved notes could not be opened.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "New note" }).click();
  const title = page.getByRole("textbox", { name: "Note title" });
  await title.fill("Recovered draft");
  await expect(page.getByText("Changes kept in this tab")).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(title).toBeFocused();
  await page.getByRole("button", { name: "Show note commands" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download note" }).click();
  const file = await download;
  expect(await readFile(await file.path(), "utf8")).toContain("Recovered draft");
  expect(await page.evaluate(() => localStorage.getItem("metro.notes.v1"))).toBe("{");
});

test("keeps app bar commands reachable with larger text and forced colors", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/#note=kitchen-window");
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "180%";
  });
  const commands = page.getByRole("button", { name: "Show note commands" });
  const bar = page.getByRole("dialog", { name: "Note commands" });
  await commands.press("Enter");
  const more = bar.getByRole("button", { name: "More note commands" });
  await expect(more).toBeVisible();
  await more.press("Enter");
  const menu = bar.getByRole("menu", { name: "More note commands" });
  await expect(menu.getByRole("menuitem", { name: "Delete note" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expectNoViolations(page);
});

test("returns to a remaining note when the open note is deleted in another tab", async ({ page }) => {
  const href = "/#note=kitchen-window";
  await page.goto(href);
  await page.getByRole("textbox", { name: "Note title" }).focus();

  const other = await page.context().newPage();
  await other.goto(href);
  await other.getByRole("button", { name: "Show note commands" }).click();
  await other.getByRole("button", { name: "Delete note", exact: true }).click();
  await other.getByRole("dialog", { name: "Delete note" }).getByRole("button", { name: "Delete", exact: true }).click();

  await expect(page.getByRole("textbox", { name: "Note title" })).toHaveValue("Saturday walk");
  await expect(page.getByRole("link", { name: "Saturday walk" })).toBeFocused();
  await expect(page.getByRole("link", { name: "Kitchen window herbs" })).toBeHidden();
});
