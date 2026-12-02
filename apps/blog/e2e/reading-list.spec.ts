import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

async function expectAccessible(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(", ")}`)).toEqual(
    [],
  );
}

const item = (page: Page, title: string) => page.getByRole("option", { name: title });

test("shows saved items grouped by date with categories", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1, name: "Reading List" })).toBeVisible();
  await expect(page).toHaveTitle("Reading List");
  const categories = page.getByRole("navigation", { name: "Categories" });
  await expect(categories.getByRole("button", { name: /All items/u })).toHaveAttribute("aria-current", "page");
  await expect(categories.getByRole("button", { name: /Recently deleted/u })).toBeVisible();
  await expect(
    page
      .getByRole("main")
      .getByText(/^(?:Today|Yesterday)$/u)
      .first(),
  ).toBeVisible();
  await expect(item(page, "A quieter way through the city")).toBeVisible();
  await expectAccessible(page);
});

test("opens an item beside the list and closes it again", async ({ page }) => {
  await page.goto("./");
  await item(page, "A quieter way through the city").click();
  const reader = page.getByRole("region", { name: "Reading view" });
  await expect(reader.getByRole("heading", { name: "A quieter way through the city" })).toBeVisible();
  await expect(page.getByRole("separator", { name: "Resize Reading List" })).toBeVisible();
  await expect(page).toHaveURL(/item=quieter-way/u);
  await expectAccessible(page);

  const splitter = page.getByRole("separator", { name: "Resize Reading List" });
  await splitter.focus();
  await page.keyboard.press("ArrowRight");
  await expect(splitter).toHaveAttribute("aria-valuenow", "41");

  await reader.getByRole("button", { name: "Full width" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Reading List" })).toBeHidden();
  await reader.getByRole("button", { name: "Show Reading List" }).click();
  await reader.getByRole("button", { name: "Close reading view" }).click();
  await expect(reader).toBeHidden();
  await expect(page).not.toHaveURL(/item=/u);
});

test("focuses the article and starts the next reading view split after browser Back", async ({ page }) => {
  await page.goto("./");
  const title = "A quieter way through the city";
  await item(page, title).press("Enter");
  await expect(page.getByRole("heading", { name: title })).toBeFocused();
  await expect(page).toHaveTitle(`${title} – Reading List`);
  await page.getByRole("button", { name: "Full width" }).click();
  await page.goBack();
  await expect(item(page, title)).toBeFocused();
  await item(page, title).press("Enter");
  await expect(page.getByRole("separator", { name: "Resize Reading List" })).toBeVisible();
});

test("keeps the splitter value aligned with a medium-width pane", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("./");
  await item(page, "A quieter way through the city").click();
  const splitter = page.getByRole("separator", { name: "Resize Reading List" });
  await splitter.press("Home");
  await expect(splitter).toHaveAttribute("aria-valuenow", "32");
  expect((await page.locator("#rl-browse").boundingBox())?.width).toBeCloseTo(1024 * 0.32, 1);
});

test("switches categories and adds a new one", async ({ page }) => {
  await page.goto("./");
  const categories = page.getByRole("navigation", { name: "Categories" });
  await categories.getByRole("button", { name: /Kitchen/u }).click();
  await expect(page.getByRole("option")).toHaveCount(2);
  await expect(page).toHaveURL(/view=kitchen/u);

  await categories.getByRole("button", { name: "new category" }).click();
  await categories.getByRole("textbox", { name: "New category" }).fill("Long reads");
  await categories.getByRole("button", { name: "Add" }).click();
  await categories.getByRole("button", { name: /Long reads/u }).click();
  await expect(page.getByText("There’s nothing in Long reads yet")).toBeVisible();

  await categories.getByRole("button", { name: /All items/u }).click();
  await item(page, "Why the late train runs nearly empty").click({ button: "right" });
  const bar = page.getByRole("dialog", { name: "Reading List commands" });
  await bar.getByRole("button", { name: "Add to category" }).click();
  await page.getByRole("button", { name: "Long reads", exact: true }).click();
  await expect(categories.getByRole("button", { name: /Long reads/u })).toContainText("1");
});

test("deletes with undo, then restores from Recently deleted", async ({ page }) => {
  await page.goto("./");
  const title = "Ten quiet minutes with a pot of beans";
  await item(page, title).click({ button: "right" });
  await expect(item(page, title)).toHaveAttribute("aria-selected", "true");
  const bar = page.getByRole("dialog", { name: "Reading List commands" });
  await bar.getByRole("button", { name: "Delete" }).click();
  await expect(item(page, title)).toBeHidden();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(item(page, title)).toBeVisible();

  await item(page, title).click({ button: "right" });
  await page.keyboard.press("Delete");
  await expect(item(page, title)).toBeHidden();

  const categories = page.getByRole("navigation", { name: "Categories" });
  await categories.getByRole("button", { name: /Recently deleted/u }).click();
  await expect(item(page, title)).toBeVisible();
  await expect(page.getByText(/removed for good 30 days/u)).toBeVisible();
  await expectAccessible(page);
  await item(page, title).click({ button: "right" });
  await bar.getByRole("button", { name: "Restore" }).click();
  await expect(item(page, title)).toBeHidden();
  await categories.getByRole("button", { name: /All items/u }).click();
  await expect(item(page, title)).toBeVisible();
});

test("search filters the list", async ({ page }) => {
  await page.goto("./");
  const search = page.getByRole("combobox", { name: "Search Reading List" });
  await search.fill("pools");
  await expect(page.getByRole("option")).toHaveCount(1);
  await expect(item(page, "What the tide pools keep")).toBeVisible();
  await search.fill("nothing matches this");
  await expect(page.getByText("No results for “nothing matches this”")).toBeVisible();
});

test("zooms out to the dates and back into a group", async ({ page }) => {
  await page.goto("./");
  await item(page, "A quieter way through the city").focus();
  await page.keyboard.press("Control+Minus");
  const overview = page.getByRole("list", { name: "Dates" });
  await expect(overview.getByRole("button", { name: /Yesterday/u })).toBeVisible();
  await overview.getByRole("button", { name: /Yesterday/u }).click();
  await expect(overview).toBeHidden();
  await expect(page.getByRole("listbox")).toBeVisible();
  await expect(page.getByRole("option").first()).toBeVisible();
});

test("keeps deletions, categories and settings after a reload", async ({ page }) => {
  await page.goto("./");
  await item(page, "Why the late train runs nearly empty").click({ button: "right" });
  await page.keyboard.press("Delete");
  await page.reload();
  await expect(item(page, "Why the late train runs nearly empty")).toBeHidden();
  await expect(
    page.getByRole("navigation", { name: "Categories" }).getByRole("button", { name: /Recently deleted/u }),
  ).toContainText("2");
});

test("adds a page through the share target", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Show commands" }).click();
  await page.getByRole("dialog", { name: "Reading List commands" }).getByRole("button", { name: "Add" }).click();
  const share = page.getByRole("dialog", { name: "Share" });
  await expect(share.getByRole("heading", { name: "Reading List" })).toBeVisible();
  await share.getByRole("textbox", { name: "Title" }).fill("A test page about kettles");
  await share.getByRole("button", { name: "Add" }).click();
  await expect(share).toBeHidden();
  await expect(item(page, "A test page about kettles")).toBeVisible();
});

test("keeps the share form open until it has a title and an HTTP address", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Show commands" }).click();
  await page.getByRole("dialog", { name: "Reading List commands" }).getByRole("button", { name: "Add" }).click();
  const share = page.getByRole("dialog", { name: "Share" });
  const title = share.getByRole("textbox", { name: "Title" });
  const address = share.getByRole("textbox", { name: "Web address" });
  const add = share.getByRole("button", { name: "Add" });
  await title.fill("   ");
  await add.click();
  await expect(title).toBeFocused();
  await expect(share.getByText("Enter a title.")).toBeVisible();
  await title.fill("A page to read later");
  await expect(share.getByText("Enter a title.")).toBeHidden();
  await address.fill("mailto:reader@example.org");
  await add.click();
  await expect(address).toBeFocused();
  await expect(share.getByText("Enter a web address beginning with https:// or http://.")).toBeVisible();
  await address.fill("https://example.org/article");
  await add.click();
  await expect(share).toBeHidden();
  await item(page, "A page to read later").click();
  await expect(page.getByRole("link", { name: /Open original page on example.org/u })).toHaveAttribute(
    "href",
    "https://example.org/article",
  );
});

test("opens Options from the Settings charm", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Show commands" }).click();
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Options" }).click();
  const options = page.getByRole("dialog", { name: "Options" });
  await options.getByRole("switch", { name: "Show thumbnails" }).click();
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(page.locator(".rl-list img.rl-thumb")).toHaveCount(0);
});

test.describe("snapped", () => {
  test.use({ viewport: { width: 320, height: 768 } });

  test("uses one column and opens items as a page with Back", async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("navigation", { name: "Categories" })).toBeHidden();
    await item(page, "A quieter way through the city").click();
    await expect(page.getByRole("heading", { name: "A quieter way through the city" })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Back" }).click();
    await expect(item(page, "A quieter way through the city")).toBeFocused();
    await page.getByRole("button", { name: "Category: All items" }).click();
    await expect(page.getByRole("menu")).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("menuitem", { name: /Kitchen/u }).click();
    await expect(page.getByRole("option")).toHaveCount(2);
  });

  test("preserves the focused item beyond the first screen after reading", async ({ page }) => {
    await page.goto("./");
    await page.getByRole("option").first().press("End");
    const last = item(page, "Soup for a wet week");
    await expect(last).toBeFocused();
    await last.press("Enter");
    await page.getByRole("button", { name: "Back" }).click();
    await expect(last).toBeFocused();
  });

  test("renames and deletes the active category from the compact category menu", async ({ page }) => {
    await page.goto("./?view=kitchen");
    await page.getByRole("button", { name: "Category: Kitchen" }).click();
    await page.getByRole("menuitem", { name: "Rename current category" }).click();
    await page.getByRole("textbox", { name: "Category name" }).fill("Recipes");
    await page.getByRole("button", { name: "Rename", exact: true }).click();
    const trigger = page.getByRole("button", { name: "Category: Recipes" });
    await expect(trigger).toBeFocused();
    await trigger.press("Enter");
    await page.getByRole("menuitem", { name: "Delete current category" }).click();
    await expect(page.getByRole("button", { name: "Category: All items" })).toBeVisible();
    await expect(item(page, "Ten quiet minutes with a pot of beans")).toBeVisible();
  });
});

test.describe("touch phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("can reach the list from a direct reading URL", async ({ page }) => {
    await page.goto("./?item=quieter-way");
    await expect(page.locator(".rl-root")).toHaveAttribute("data-metro-platform", "phone");
    await page.getByRole("button", { name: "Back to Reading List" }).tap();
    await expect(item(page, "A quieter way through the city")).toBeVisible();
  });
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`${colorScheme} system theme`, () => {
    test.use({ colorScheme });

    test("follows the system and passes axe in the list, reader, overview and share pane", async ({ page }) => {
      await page.goto("./");
      await expect(page.locator(".rl-root")).toHaveAttribute("data-metro-theme", colorScheme);
      await expectAccessible(page);
      await item(page, "A quieter way through the city").click();
      await expect(page.getByRole("region", { name: "Reading view" })).toBeVisible();
      await expectAccessible(page);
      await page.getByRole("button", { name: "Close reading view" }).click();
      await expect(page).not.toHaveURL(/item=/u);
      await expect(page.getByRole("region", { name: "Reading view" })).toBeHidden();
      await expect(item(page, "A quieter way through the city")).toBeFocused();
      await page.keyboard.press("Control+Minus");
      await expect(page.getByRole("list", { name: "Dates" })).toBeVisible();
      await expectAccessible(page);
      await page.keyboard.press("Control+Equal");
      await page.getByRole("button", { name: "Show commands" }).click();
      await page.getByRole("dialog", { name: "Reading List commands" }).getByRole("button", { name: "Add" }).click();
      await expect(page.getByRole("dialog", { name: "Share" })).toBeVisible();
      await expectAccessible(page);
    });
  });
}

test("keeps the theme chosen in Options after a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("./");
  await page.getByRole("button", { name: "Show commands" }).click();
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Options" }).click();
  await page.getByRole("dialog", { name: "Options" }).getByRole("radio", { name: "Dark" }).check();
  await expect(page.locator(".rl-root")).toHaveAttribute("data-metro-theme", "dark");
  await expectAccessible(page);
  await page.reload();
  await expect(page.locator(".rl-root")).toHaveAttribute("data-metro-theme", "dark");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("./");
  await page.evaluate(() => {
    const raw = localStorage.getItem("reading-list:v1") ?? "{}";
    localStorage.setItem("reading-list:v1", raw.replace('"theme":"dark"', '"theme":"light"'));
  });
  await page.reload();
  await expect(page.locator(".rl-root")).toHaveAttribute("data-metro-theme", "light");
});
