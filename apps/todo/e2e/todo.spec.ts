import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { taskStorageKey } from "../src/tasks.js";

async function openEmpty(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, "[]");
  }, taskStorageKey);
  await page.goto("/");
}

async function checkAccessibility(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
}

test("adds, completes, filters and reopens a task after reload", async ({ page }) => {
  await openEmpty(page);
  await expect(page.getByRole("heading", { name: "Todo" })).toBeVisible();
  await expect(page.getByText("There are no tasks yet.")).toBeVisible();
  const input = page.getByRole("textbox", { name: "New task" });
  const task = page.getByRole("checkbox", { name: "Book a table" });
  await input.fill("  Book a table  ");
  await input.press("Enter");
  await expect(input).toHaveValue("");
  await expect(input).toBeFocused();
  await expect(task).not.toBeChecked();
  await task.press("Space");
  await expect(task).toBeChecked();

  const all = page.getByRole("radio", { name: "All", exact: true });
  const active = page.getByRole("radio", { name: "Active", exact: true });
  const completed = page.getByRole("radio", { name: "Completed", exact: true });
  await all.press("ArrowRight");
  await expect(active).toBeChecked();
  await expect(task).toHaveCount(0);
  await active.press("ArrowRight");
  await expect(completed).toBeChecked();
  await expect(task).toBeChecked();

  await page.reload();
  await completed.check();
  await expect(task).toBeChecked();
  await task.press("Space");
  await expect(page.getByText("No completed tasks.")).toBeVisible();
  await active.check();
  await expect(task).not.toBeChecked();
});

test("validates input, cancels edits, saves edits and undoes a deletion", async ({ page }) => {
  await openEmpty(page);
  const input = page.getByRole("textbox", { name: "New task" });
  await input.fill("   ");
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Enter a task name.")).toBeVisible();
  await input.fill("Return library books");
  await input.press("Enter");
  const actions = page.getByRole("button", { name: "Actions for Return library books", exact: true });
  await actions.press("Enter");
  const edit = page.getByRole("menuitem", { name: "Edit" });
  await expect(edit).toBeFocused();
  await edit.press("Enter");
  const editor = page.getByRole("textbox", { name: "Task name" });
  await expect(editor).toBeFocused();
  await editor.fill("Discard this draft");
  await editor.press("Escape");
  await expect(actions).toBeFocused();
  const original = page.getByRole("checkbox", { name: "Return library books" });
  await expect(original).toBeVisible();
  await original.press("Shift+F10");
  await expect(edit).toBeFocused();
  await edit.press("Escape");
  await expect(original).toBeFocused();
  await actions.click();
  await edit.click();
  await editor.fill("Return library books by Friday");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const renamed = page.getByRole("checkbox", { name: "Return library books by Friday" });
  await expect(renamed).toBeVisible();

  const renamedActions = page.getByRole("button", { name: "Actions for Return library books by Friday" });
  const remove = page.getByRole("menuitem", { name: "Delete" });
  await expect(renamedActions).toBeFocused();
  await renamedActions.press("Enter");
  await edit.press("ArrowDown");
  await expect(remove).toBeFocused();
  await remove.press("Enter");
  await expect(renamed).toHaveCount(0);
  await expect(input).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(renamed).toBeFocused();
  await page.reload();
  await expect(renamed).toBeVisible();
  await renamedActions.click();
  await remove.click();
  await page.reload();
  await expect(renamed).toHaveCount(0);
});

test("keeps the draft and focus at 320px and passes axe", async ({ page }) => {
  await page.goto("/");
  const input = page.getByRole("textbox", { name: "New task" });
  await input.fill("A long task title that should wrap inside the list even when the viewport is narrow");
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(input).toBeFocused();
  await expect(input).toHaveValue(/^A long task title/u);
  await page.reload();
  await expect(input).toHaveValue(/^A long task title/u);
  await input.press("Enter");
  await expect(page.getByRole("checkbox", { name: /^A long task title/u })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await checkAccessibility(page);
  await page.emulateMedia({ forcedColors: "active" });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "150%";
  });
  await expect(page.getByRole("checkbox", { name: /^A long task title/u })).toBeVisible();
  await expect(page.locator(".metro-text-field-frame")).toHaveCSS("outline-style", "dotted");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await checkAccessibility(page);
});

test("shows the sample tasks and runs batch commands from the desktop AppBar", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const title = page.getByRole("heading", { name: "Todo" });
  await expect(title).toHaveCSS("font-size", "56px");
  await expect(page.locator(".metro-page-content")).toHaveCSS("padding-inline-start", "120px");
  await expect(page.getByRole("checkbox")).toHaveCount(4);
  const market = page.getByRole("checkbox", { name: "Check the Sunday market hours" });
  await expect(market).toBeChecked();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(title).toHaveCSS("font-size", "48px");
  await expect(page.locator(".metro-page-content")).toHaveCSS("padding-inline-start", "60px");
  await page.getByRole("checkbox", { name: "Pick up library holds" }).press("Space");
  const completed = page.getByRole("radio", { name: "Completed" });
  await completed.check();

  const trigger = page.getByRole("button", { name: "Open task commands" });
  const bar = page.getByRole("dialog", { name: "Task commands" });
  await expect(bar).not.toBeVisible();
  await trigger.press("Enter");
  await expect(bar).toBeVisible();
  const close = bar.getByRole("button", { name: "Close commands" });
  await expect(close).toBeFocused();
  await close.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(bar).not.toBeVisible();
  await trigger.press("Enter");
  await bar.getByRole("button", { name: "Task commands", exact: true }).press("Enter");
  await page.getByRole("menuitem", { name: "Clear completed" }).press("Enter");
  await expect(page.getByText("2 tasks deleted.")).toBeVisible();
  await expect(page.getByText("No completed tasks.")).toBeVisible();
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(undo).toBeFocused();
  await undo.press("Enter");
  await expect(completed).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Pick up library holds" })).toBeFocused();
  await expect(market).toBeChecked();
  await page.locator(".todo-list").evaluate(async (list) => {
    await Promise.allSettled(list.getAnimations({ subtree: true }).map((animation) => animation.finished));
  });
  await checkAccessibility(page);
});

test("restores a label draft and moves focus when another tab removes that task", async ({ context, page }) => {
  await page.goto("/");
  const taskName = "Reserve a table for Friday";
  const actions = page.getByRole("button", { name: `Actions for ${taskName}` });
  await actions.click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const editor = page.getByRole("textbox", { name: "Task name" });
  await editor.fill("Reserve a table for Saturday");
  await page.reload();
  await expect(editor).toHaveValue("Reserve a table for Saturday");
  await editor.press("Escape");
  await expect(actions).toBeFocused();

  const other = await context.newPage();
  await other.goto("/");
  await other.getByRole("button", { name: `Actions for ${taskName}` }).click();
  await other.getByRole("menuitem", { name: "Delete" }).click();
  await expect(actions).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Actions for Pick up library holds" })).toBeFocused();
});

test.describe("phone", () => {
  test.use({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, colorScheme: "dark" });

  test("keeps touch controls and the last task reachable above the phone AppBar", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".metro-provider")).toHaveAttribute("data-metro-platform", "phone");
    const last = page.getByRole("button", { name: "Actions for Check the Sunday market hours" });
    const commands = page.getByRole("button", { name: "Task commands", exact: true });
    await last.evaluate((element) => element.scrollIntoView({ block: "end" }));
    await expect
      .poll(async () => {
        const target = await last.boundingBox();
        const bar = await commands.boundingBox();
        return Boolean(target && bar && target.y + target.height <= bar.y);
      })
      .toBe(true);
    await last.tap();
    const menu = page.getByRole("menu", { name: "Actions for Check the Sunday market hours" });
    await expect(menu).toHaveAttribute("data-platform", "phone");
    await expect(menu.getByRole("menuitem", { name: "Edit" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(last).toBeFocused();
    await commands.tap();
    const clear = page.getByRole("button", { name: "Clear completed" });
    await expect(clear).toBeVisible();
    const targets = await Promise.all([last.boundingBox(), commands.boundingBox(), clear.boundingBox()]);
    for (const target of targets) {
      expect(target?.width).toBeGreaterThanOrEqual(48);
      expect(target?.height).toBeGreaterThanOrEqual(48);
    }
    await clear.tap();
    await expect(page.getByRole("button", { name: "Undo" })).toBeFocused();
    await expect(last).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).tap();
    await expect(last).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await checkAccessibility(page);
  });
});
