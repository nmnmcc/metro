import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("wide grid, title baseline, panning and actual Back history", async ({ page }) => {
  await page.goto("/");
  const photo = await page
    .locator(".photo-cover")
    .first()
    .evaluate(async (cover) => {
      const css = getComputedStyle(cover).backgroundImage;
      const source = /^url\("(.+)"\)$/.exec(css)?.[1];
      if (!source) throw new Error("Missing photo source");
      const image = new Image();
      image.src = source;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    });
  expect(photo).toEqual([1536, 1024]);
  const geometry = await page.evaluate(() => {
    const heading = document.querySelector("h1");
    const content = document.querySelector(".metro-page-content");
    const recent = document.querySelector(".hub-recent");
    const albums = document.querySelector(".hub-albums");
    const places = document.querySelector(".hub-places");
    const marker = document.createElement("span");
    marker.style.display = "inline-block";
    marker.style.width = "0";
    marker.style.height = "0";
    heading?.prepend(marker);
    const result = {
      title: heading?.getBoundingClientRect().left,
      baseline: marker.getBoundingClientRect().top,
      content: content?.getBoundingClientRect().top,
      end: content?.getBoundingClientRect().bottom,
      recent: recent?.getBoundingClientRect().left,
      albums: albums?.getBoundingClientRect().left,
      places: places?.getBoundingClientRect().left,
    };
    marker.remove();
    return result;
  });
  expect(geometry).toEqual({
    title: 120,
    baseline: 100,
    content: 140,
    end: 708,
    recent: 120,
    albums: 740,
    places: 1150,
  });

  const scroller = page.getByRole("region", { name: "Browse photos" });
  await scroller.focus();
  await page.keyboard.press("End");
  const finalScroll = await scroller.evaluate((node) => node.scrollLeft);
  expect(finalScroll).toBeGreaterThan(200);
  const tile = page.getByRole("link", { name: "Riverside 1 photo", exact: true });
  await tile.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "River Walk", exact: true })).toBeFocused();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(tile).toBeFocused();
  expect(await scroller.evaluate((node) => node.scrollLeft)).toBe(finalScroll);
  await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);
});

test("narrow and medium preserve content, focus and selection", async ({ page }) => {
  await page.goto("/#/albums");
  await page.getByRole("checkbox", { name: "Select Pacific Coast" }).press("Space");
  await expect(page.getByRole("checkbox", { name: "Select all" })).toHaveJSProperty("indeterminate", true);
  const field = page.getByRole("searchbox", { name: "Find a photo" });
  await field.fill("Pacific");
  for (const width of [1024, 320]) {
    await page.setViewportSize({ width, height: 768 });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("Pacific");
    await expect(page.getByRole("checkbox", { name: "Select Pacific Coast" })).toBeChecked();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.getByRole("link", { name: /Pacific Coast/ }).click();
  await page.goBack();
  await expect(field).toHaveValue("Pacific");
  await expect(page.getByRole("link", { name: /Pacific Coast/ })).toBeFocused();
  await expect(page.getByRole("checkbox", { name: "Select Pacific Coast" })).toBeChecked();
});

test("Semantic Zoom switches the same collection and moves focus to the picked group", async ({ page }) => {
  await page.goto("/#/albums");
  await page.getByRole("button", { name: "Show groups" }).click();
  const january = page.getByRole("button", { name: /January 2026/ });
  await expect(january).toBeVisible();
  await january.click();
  await expect(page.getByRole("heading", { name: "January 2026" })).toBeFocused();
  await expect(page.getByRole("link", { name: /First Snow/ })).toBeVisible();
});

test("selection app bar can dismiss and safely confirms removal", async ({ page }) => {
  await page.goto("/#/albums");
  const choice = page.getByRole("checkbox", { name: "Select Pacific Coast" });
  await choice.focus();
  await page.keyboard.press("Space");
  const bar = page.getByRole("dialog", { name: "Photo commands" });
  await expect(bar.getByRole("status")).toHaveText("1 selected");
  await expect(choice).toBeFocused();
  await bar.getByRole("button", { name: "Remove" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Remove selected photos?" });
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Remove", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(bar.getByRole("button", { name: "Remove" })).toBeFocused();
  await bar.getByRole("button", { name: "Clear selection" }).click();
  await expect(bar).toBeHidden();
  await expect(choice).toBeFocused();
  await expect(choice).not.toBeChecked();
});

test("radio, switch, slider, select and inline errors work with the keyboard", async ({ page }) => {
  await page.goto("/#/controls");
  await page.getByRole("button", { name: "Save collection" }).click();
  const input = page.getByRole("textbox", { name: "Collection name" });
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await input.fill("Coast");
  await page.getByRole("button", { name: "Save collection" }).click();
  await expect(page.getByText("Collection saved.")).toBeVisible();
  const toggle = page.getByRole("switch", { name: "Show captions" });
  await expect(toggle).toBeChecked();
  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(toggle).not.toBeChecked();
  const grid = page.getByRole("radio", { name: "Grid" });
  await grid.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "List" })).toBeChecked();
  const slider = page.getByRole("slider", { name: "Exposure" });
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuetext", "1 EV");
  const format = page.getByRole("combobox", { name: "File format" });
  await format.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.getByRole("option", { name: "PNG" }).click();
  await expect(format).toContainText("PNG");
  await expect(format).toBeFocused();
});

test("context menu preserves native editing and commands restore focus", async ({ page }) => {
  await page.goto("/#/controls");
  await page.getByRole("tab", { name: "Commands" }).click();
  const exportButton = page.getByRole("button", { name: "Export options" });
  await exportButton.click();
  await page.getByRole("switch", { name: "Include captions" }).press("Space");
  await expect(page.getByRole("dialog", { name: "Export options" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(exportButton).toBeFocused();
  await page.getByText("Coast photo", { exact: true }).click({ button: "right" });
  await expect(page.getByRole("menu")).toBeVisible();
  await page.getByRole("menuitem", { name: "Show details" }).click();
  await expect(page.getByText("Photo details requested.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Photo actions" })).toBeFocused();
  await page.getByRole("button", { name: "Photo actions" }).press("Shift+F10");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
});

test("sortable items support pointer and keyboard moves", async ({ page }) => {
  await page.goto("/#/controls");
  await page.getByRole("tab", { name: "Commands" }).click();
  const places = page.locator(".metro-sortable-row");
  await places
    .nth(0)
    .getByRole("button", { name: /Move Coast/ })
    .press("ArrowDown");
  await expect(places.nth(1)).toContainText("Coast");
  const handle = places.nth(0).getByRole("button", { name: /Move Mountains/ });
  const start = await handle.boundingBox();
  const end = await places.nth(2).boundingBox();
  expect(start).not.toBeNull();
  expect(end).not.toBeNull();
  if (!start || !end) throw new Error("Missing drag coordinates");
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 8 });
  await expect(places.nth(2)).toHaveAttribute("data-drop", "after");
  await page.mouse.up();
  await expect(places.nth(2)).toContainText("Mountains");
  await expect(page.getByText("Mountains moved to position 3 of 3.")).toBeAttached();
});

test("progress delay, cancel, failure and retry have distinct outcomes", async ({ page }) => {
  await page.goto("/#/controls");
  await page.getByRole("tab", { name: "Progress" }).click();
  await page.getByRole("button", { name: "Sync collection" }).click();
  await expect(page.getByText("Sync accepted.")).toBeVisible();
  await expect(page.getByRole("progressbar")).toBeHidden();
  await expect(page.getByRole("progressbar", { name: "Syncing collection" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel sync" }).click();
  await expect(page.getByText("Sync canceled.")).toBeVisible();
  await page.getByRole("button", { name: "Simulate sync failure" }).click();
  await expect(page.getByRole("alert")).toContainText("Sync failed.");
  await page.getByRole("button", { name: "Retry sync" }).click();
  await expect(page.getByText("Collection synced.")).toBeVisible();
  await expect(page.getByRole("progressbar")).toBeHidden();
});

test("deep links offer a parent, preserve a draft and localize the document", async ({ page }) => {
  await page.goto("/#/photo/coast");
  await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Places", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Photo notes" }).fill("Keep the original crop");
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Photo notes" })).toHaveValue("Keep the original crop");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("radio", { name: "繁體中文" }).press("Space");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");
  await expect(page.getByRole("heading", { name: "太平洋海岸" })).toBeVisible();
  await page.getByRole("radio", { name: "العربية" }).press("Space");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "ساحل المحيط الهادئ" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "ملاحظات الصورة" })).toHaveValue("Keep the original crop");
});

test("checks WCAG A/AA landmarks, controls and contrast in the browser", async ({ page }) => {
  await page.goto("/");
  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
  const hub = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(hub.violations).toEqual([]);
  await page.getByRole("link", { name: "Components" }).click();
  await expect(page.getByRole("tab", { name: "Controls" })).toBeVisible();
  const controls = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(controls.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
});

test("touch cross-slide previews, applies on lift and keeps tap separate", async ({ browser }) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:5178/#/albums");
  const item = page.locator('[data-metro-anchor="coast"]');
  const link = item.getByRole("link", { name: /Pacific Coast/ });
  const checkbox = item.getByRole("checkbox");
  await link.scrollIntoViewIfNeeded();
  const box = await link.boundingBox();
  if (!box) throw new Error("Missing touch coordinates");
  const x = box.x + 60;
  const y = box.y + 70;
  const session = await context.newCDPSession(page);
  try {
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + 35, y: y + 2 }] });
    await expect(item).toHaveAttribute("data-cross-preview", "true");
    await expect(checkbox).not.toBeChecked();
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(checkbox).toBeChecked();
    await expect(page).toHaveURL(/#\/albums$/);
    await link.tap();
    await expect(page).toHaveURL(/#\/photo\/coast$/);
  } finally {
    await session.detach();
    await context.close();
  }
});

test("responsive pan remembers the focused item when its scroll axis changes", async ({ page }) => {
  await page.goto("/");
  const tile = page.getByRole("link", { name: "Riverside 1 photo", exact: true });
  await tile.focus();
  await page.setViewportSize({ width: 320, height: 700 });
  await expect(tile).toBeInViewport({ ratio: 0.4 });
  await expect(tile).toBeFocused();
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(tile).toBeInViewport({ ratio: 0.4 });
  await expect(tile).toBeFocused();
});

test("browser history restores each entry's own filter and sort independently", async ({ page }) => {
  await page.goto("/#/albums");
  const search = page.getByRole("searchbox", { name: "Find a photo" });
  await search.fill("Pacific");
  await page.getByRole("combobox", { name: "Sort by" }).click();
  await page.getByRole("option", { name: "Photo name" }).click();
  await page.getByRole("link", { name: /Pacific Coast/ }).click();
  await page.getByRole("button", { name: "Navigation" }).click();
  await page.getByRole("dialog", { name: "Navigation" }).getByRole("link", { name: "Albums" }).click();
  await expect(search).toHaveValue("");
  await search.fill("Snow");
  await page.goBack();
  await page.goBack();
  await expect(search).toHaveValue("Pacific");
  await expect(page.getByRole("combobox", { name: "Sort by" })).toContainText("Photo name");
  await page.reload();
  await expect(search).toHaveValue("Pacific");
});

test("large text, forced colors, reduced motion and RTL preserve layout cues", async ({ page }) => {
  await page.goto("/");
  const utility = page.getByRole("button", { name: "Settings" });
  await utility.focus();
  await expect(page.getByRole("tooltip", { name: "Settings" })).toBeVisible();
  await utility.press("Escape");
  await utility.click();
  await page.getByRole("radio", { name: "العربية" }).press("Space");
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toHaveCSS("animation-name", "none");
  expect(await page.locator("h1").evaluate((element) => element.getBoundingClientRect().right)).toBe(1246);
  await page.emulateMedia({ forcedColors: "active" });
  await page.getByRole("button", { name: "التنقل" }).focus();
  await expect(page.getByRole("button", { name: "التنقل" })).toHaveCSS("outline-style", "solid");
  await page.setViewportSize({ width: 320, height: 720 });
  for (const size of ["22.4px", "28.8px"]) {
    await page.evaluate((fontSize) => {
      document.documentElement.style.fontSize = fontSize;
    }, size);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await expect(page.getByRole("heading", { name: "مكتبة الصور" })).toBeVisible();
  }
});

test("host file picking imports a local image and restores it after reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Photo commands" }).click();
  const request = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add photos" }).click();
  const picker = await request;
  await picker.setFiles({
    name: "New coast.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await expect(page.getByText("Photos added.")).toBeVisible();
  await expect(page.getByRole("link", { name: /New coast/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: /New coast/ })).toBeVisible();
});

test("a select inside a modal stays in the focus trap and handles Escape first", async ({ page }) => {
  await page.goto("/#/controls");
  await page.getByRole("tab", { name: "Commands" }).click();
  const trigger = page.getByRole("button", { name: "Open message" });
  await trigger.click();
  const modal = page.getByRole("alertdialog");
  await expect(modal.getByRole("button", { name: "Cancel" })).toBeFocused();
  const location = modal.getByRole("combobox", { name: "Location" });
  await location.click();
  await modal.getByRole("option", { name: "Mountains" }).click();
  await expect(location).toContainText("Mountains");
  await expect(location).toBeFocused();
  await location.press("ArrowDown");
  await expect(modal.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(modal.getByRole("listbox")).toBeHidden();
  await expect(modal).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("confirming removal restores valid focus and persists the result", async ({ page }) => {
  await page.goto("/#/albums");
  const item = page.getByRole("checkbox", { name: "Select Pacific Coast" });
  await item.press("Space");
  await page.getByRole("dialog", { name: "Photo commands" }).getByRole("button", { name: "Remove" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await expect(item).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Albums", exact: true })).toBeFocused();
  await page.reload();
  await expect(item).toHaveCount(0);
});
