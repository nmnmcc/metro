import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";

const featureTitle = "A quieter way through the city";
const featureUrl = "/posts/a-quieter-way-through-the-city/";

function coverWidth(photo: Locator): Promise<number> {
  return photo.evaluate((image) => (image instanceof HTMLImageElement ? image.naturalWidth : 0));
}

test("reads the feature and follows the next article", async ({ page }) => {
  await page.goto("/");
  const feature = page.getByRole("region", { name: "Featured article" });
  await expect.poll(() => coverWidth(feature.getByRole("img"))).toBe(1560);
  await feature.getByRole("link", { name: featureTitle }).press("Enter");
  await expect(page).toHaveURL(new RegExp(`${featureUrl}$`, "u"));
  await expect(page.getByRole("heading", { level: 1, name: featureTitle })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pick a good crossing" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Go back" })).toBeVisible();

  const nextTitle = "The small room outside the door";
  const next = page.getByRole("link", { name: nextTitle });
  await next.click();
  await expect(page).toHaveTitle(`${nextTitle} | Field Notes`);
  await page.getByRole("button", { name: "Go back" }).click();
  await expect(page).toHaveTitle(`${featureTitle} | Field Notes`);
  await expect(next).toBeFocused();
  await page.getByRole("link", { name: "Browse the archive" }).click();
  await expect(page).toHaveURL(/#archive$/u);
  await expect(page.getByRole("heading", { name: "Archive" })).toBeVisible();
});

test("filters by topic and searches article text with a restorable URL", async ({ page }) => {
  await page.goto("/#archive");
  const search = page.getByRole("combobox", { name: "Search articles" });
  const architecture = page.getByRole("radio", { name: "Architecture" });
  const articles = page.getByRole("list", { name: "Articles" });
  await architecture.click();
  await expect(architecture).toBeChecked();
  await expect(articles.getByRole("listitem")).toHaveCount(2);
  await search.fill("slope drainpipe");
  await expect(page.getByText("No articles match your search.")).toBeVisible();
  await page.getByRole("radio", { name: "Walks" }).click();
  const result = articles.getByRole("link", { name: "A walk after the rain" });
  await expect(result).toBeVisible();
  await expect(articles.getByRole("listitem")).toHaveCount(1);
  await result.press("Enter");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goBack();
  await expect(search).toHaveValue("slope drainpipe");
  await expect(page.getByRole("radio", { name: "Walks" })).toBeChecked();
  await expect(articles.getByRole("listitem")).toHaveCount(1);
  await expect(result).toBeFocused();
  await expect(result).toBeInViewport();
  await page.getByRole("button", { name: "Clear filters" }).press("Enter");
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
  await expect(articles.getByRole("listitem")).toHaveCount(5);
});

test("opens a full-text match from the Metro search suggestions with the keyboard", async ({ page }) => {
  await page.goto("/#archive");
  const search = page.getByRole("combobox", { name: "Search articles" });
  await search.fill("drainpipe");
  await expect(page.getByRole("listbox", { name: "Matching articles" })).toBeVisible();
  await expect(page.getByRole("option", { name: /A walk after the rain/u })).toBeVisible();
  await search.press("ArrowDown");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/posts\/a-walk-after-the-rain\/$/u);
  await page.getByRole("button", { name: "Go back" }).click();
  await expect(search).toHaveValue("drainpipe");
  await expect(search).toBeFocused();
});

test("uses the wide page guides and keeps feature prose beside the photo", async ({ page }) => {
  await page.goto(featureUrl);
  await expect(page.getByRole("button", { name: "Go back" })).toHaveCount(0);
  const heading = await page.getByRole("heading", { level: 1 }).boundingBox();
  const article = await page.getByRole("article").boundingBox();
  const photo = await page.getByRole("img").boundingBox();
  const firstParagraph = await page.locator(".blog-article-section > p").first().boundingBox();
  expect(heading?.x).toBe(120);
  expect(article?.y).toBe(140);
  expect(photo?.y).toBe(140);
  expect(firstParagraph?.x).toBe(120);
  expect(firstParagraph?.y).toBeLessThan(320);
});

test("animates archive results and opts in to native document transitions", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/#archive");
  const archive = page.getByRole("region", { name: "Archive" });
  await archive.getByRole("radio", { name: "Architecture" }).click();
  await expect(archive.getByRole("listitem")).toHaveCount(2);
  await expect
    .poll(() => archive.evaluate((element) => element.getAnimations({ subtree: true }).length))
    .toBeGreaterThan(0);

  const navigationRule = await page.evaluate(() => {
    if (!("CSSViewTransitionRule" in window)) return null;
    for (const sheet of document.styleSheets) {
      for (const rule of sheet.cssRules) {
        if (!(rule instanceof CSSMediaRule) || !matchMedia(rule.conditionText).matches) continue;
        for (const nested of rule.cssRules) {
          if (nested instanceof CSSViewTransitionRule) return nested.navigation;
        }
      }
    }
    return "";
  });
  expect(navigationRule ?? "auto").toBe("auto");

  await page.getByRole("link", { name: "The small room outside the door" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "The small room outside the door" })).toBeVisible();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("serves shareable article HTML and working links", async ({ page }) => {
    const response = await page.goto(featureUrl);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: featureTitle })).toBeVisible();
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /shaded passages/u);
    await expect.poll(() => coverWidth(page.getByRole("img"))).toBe(1560);
    const outline = page.locator("summary", { hasText: "On this page" });
    await outline.press("Enter");
    await page
      .getByRole("navigation", { name: "Article sections" })
      .getByRole("link", { name: "Find a place to pause" })
      .press("Enter");
    await expect(page.getByRole("heading", { name: "Find a place to pause" })).toBeFocused();
    await page.getByRole("link", { name: "Browse the archive" }).click();
    await expect(page.getByRole("search")).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Articles" }).getByRole("listitem")).toHaveCount(5);
  });

  test("paints the system theme without hydration", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(featureUrl);
    const article = page.locator(".metro-provider");
    await expect(article).toHaveCSS("background-color", "rgb(29, 29, 29)");
    await expect(article).toHaveCSS("color", "rgb(255, 255, 255)");

    await page.emulateMedia({ colorScheme: "light" });
    await expect(article).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(article).toHaveCSS("color", "rgb(0, 0, 0)");
  });
});

test("keeps the archive and article readable at 320px in dark mode", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#archive");
  await expect(page.locator(".metro-provider")).toHaveAttribute("data-metro-theme", "dark");
  const all = page.getByRole("radio", { name: "All", exact: true });
  const walks = page.getByRole("radio", { name: "Walks" });
  await all.press("ArrowRight");
  await expect(walks).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
  const archive = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(archive.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
  await page.goto(featureUrl);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const article = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(article.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual([]);
});

test.describe("phone layout", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 640 } });

  test("keeps article navigation tappable when text is enlarged", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".metro-provider")).toHaveAttribute("data-metro-platform", "phone");
    const archive = page.getByRole("link", { name: "Archive", exact: true });
    const bounds = await archive.boundingBox();
    expect(bounds?.width).toBeGreaterThanOrEqual(48);
    expect(bounds?.height).toBeGreaterThanOrEqual(48);
    await archive.tap();
    await expect(page.getByRole("heading", { name: "Archive" })).toBeInViewport();
    await page.getByRole("radio", { name: "Walks" }).tap();
    await expect(page.getByRole("list", { name: "Articles" }).getByRole("listitem")).toHaveCount(2);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "180%";
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });
});
