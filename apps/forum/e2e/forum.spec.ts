import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const latestThread = "What’s one small change that made your home more useful?";

test("sorts, filters and searches the feed, then returns to the same view", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Commons", level: 1 })).toBeVisible();
  const threads = page.getByRole("article");
  await expect(threads.first().getByRole("link", { name: latestThread })).toBeVisible();

  const sort = page.getByRole("combobox", { name: "Sort by" });
  await sort.press("End");
  await expect(
    threads.first().getByRole("link", { name: "What makes a corner shop feel like part of the neighborhood?" }),
  ).toBeVisible();

  const workshop = page.getByRole("navigation", { name: "Communities" }).getByRole("link", { name: "Workshop" });
  await workshop.click();
  await sort.press("Enter");
  await expect(page.getByRole("option", { name: "Top scored" })).toBeVisible();
  await sort.press("End");
  await sort.press("Enter");
  const search = page.getByRole("searchbox", { name: "Search threads" });
  await search.fill("no match for this phrase");
  await expect(threads).toHaveCount(0);
  await search.fill("HOME MORE USEFUL");
  await expect(threads).toHaveCount(1);
  const thread = threads.first().getByRole("link", { name: latestThread });
  await thread.press("Enter");
  await expect(page.getByRole("heading", { name: latestThread, level: 1 })).toBeVisible();

  await page.goBack();
  await expect(workshop).toHaveAttribute("aria-current", "page");
  await expect(search).toHaveValue("HOME MORE USEFUL");
  await expect(sort).toHaveText("Top scored");
  await expect(thread).toBeFocused();
});

test("publishes a post and preserves votes and comments at its direct URL", async ({ page, context }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "New post" }).click();
  await expect(page.getByRole("heading", { name: "New post", level: 1 })).toBeVisible();
  await page.getByRole("combobox", { name: "Community" }).click();
  await page.getByRole("option", { name: "Workshop" }).click();
  const title = "How would you repair a loose cabinet hinge?";
  const body = "One screw spins without tightening. Has anyone repaired this without replacing the cabinet door?";
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page.getByRole("textbox", { name: "Post", exact: true }).fill(body);
  await page.getByRole("button", { name: "Publish post" }).click();
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/#\/thread\/[^/]+$/u);

  const direct = await context.newPage();
  await direct.goto(page.url());
  await expect(direct.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  await expect(direct.getByText(body, { exact: true })).toBeVisible();

  const upvote = direct.getByRole("button", { name: "Upvote", exact: true });
  const downvote = direct.getByRole("button", { name: "Downvote", exact: true });
  const score = direct.getByRole("status", { name: "Score" });
  await upvote.press("Space");
  await expect(upvote).toHaveAttribute("aria-pressed", "true");
  await expect(score).toHaveText("1");
  await downvote.press("Space");
  await expect(upvote).toHaveAttribute("aria-pressed", "false");
  await expect(downvote).toHaveAttribute("aria-pressed", "true");
  await expect(score).toHaveText("-1");

  const comment = "Try filling the old hole with a glued hardwood dowel before drilling a fresh pilot hole.";
  await direct.getByRole("textbox", { name: "Comment", exact: true }).fill(comment);
  await direct.getByRole("button", { name: "Post comment" }).click();
  await expect(direct.getByText(comment, { exact: true })).toBeVisible();

  await direct.reload();
  await expect(downvote).toHaveAttribute("aria-pressed", "true");
  await expect(direct.getByText(comment, { exact: true })).toBeVisible();
  await downvote.press("Space");
  await expect(downvote).toHaveAttribute("aria-pressed", "false");
  await expect(score).toHaveText("0");
  await direct.getByRole("link", { name: "Workshop discussions" }).click();
  await expect(direct.getByRole("link", { name: title })).toBeVisible();
});

test("pans the community hub and restores its link and position across navigation and resizing", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.getByRole("link", { name: "Communities", exact: true }).press("Enter");
  await expect(page.getByRole("heading", { name: "Communities", level: 1 })).toBeFocused();
  const hub = page.getByRole("region", { name: "Community previews" });
  const workshop = hub.getByRole("link", { name: "Workshop", exact: true });
  const trailNotes = hub.getByRole("link", { name: "Trail Notes", exact: true });
  await expect(workshop).toBeVisible();

  await workshop.press("ArrowRight");
  await expect(hub.getByRole("link", { name: "On the Block", exact: true })).toBeFocused();
  await page.keyboard.press("PageDown");
  await page.keyboard.press("ArrowRight");
  await expect(trailNotes).toBeFocused();
  await expect.poll(() => hub.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Trail Notes", level: 1 })).toBeFocused();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(trailNotes).toBeFocused();
  await expect.poll(() => hub.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);

  async function resizeHub(width: number, height: number): Promise<void> {
    await page.setViewportSize({ width, height });
    await expect(trailNotes).toBeFocused();
    await expect(trailNotes).toBeInViewport();
    await expect(hub).toHaveCSS("overflow-x", "visible");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await resizeHub(1024, 768);
  await resizeHub(320, 640);
});

test("keeps post and comment drafts and reports the input that needs attention", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "New post" }).click();
  const community = page.getByRole("combobox", { name: "Community" });
  const title = page.getByRole("textbox", { name: "Title" });
  const body = page.getByRole("textbox", { name: "Post", exact: true });
  const publish = page.getByRole("button", { name: "Publish post" });
  await publish.click();
  await expect(community).toBeFocused();
  await expect(community).toHaveAccessibleDescription("Choose a community.");
  await community.press("w");
  await publish.click();
  await expect(title).toBeFocused();
  await title.fill("Saturday repair meetup");
  await body.fill("Bring a small repair project to the community workshop.");

  await page.reload();
  await expect(community).toHaveText("Workshop");
  await expect(title).toHaveValue("Saturday repair meetup");
  await expect(body).toHaveValue("Bring a small repair project to the community workshop.");
  await publish.click();
  await expect(page.getByRole("heading", { name: "Saturday repair meetup", level: 1 })).toBeFocused();

  const comment = page.getByRole("textbox", { name: "Comment", exact: true });
  await comment.fill("I can bring some clamps.");
  await page.reload();
  await expect(comment).toHaveValue("I can bring some clamps.");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText("I can bring some clamps.", { exact: true })).toBeVisible();
  await expect(comment).toBeFocused();
  await page.reload();
  await expect(comment).toHaveValue("");
  await page.goto("/#/new");
  await expect(title).toHaveValue("");
});

test("opens a forum thread from its comment count and returns to that link", async ({ page }) => {
  await page.goto("/");
  const thread = page.getByRole("article", { name: latestThread });
  const comments = thread.getByRole("link", { name: "2 comments" });
  await comments.press("Enter");
  await expect(page).toHaveURL(/#\/thread\/one-small-change#comments$/u);
  await expect(page.getByRole("heading", { name: "Comments", level: 2 })).toBeFocused();
  await page.goBack();
  await expect(comments).toBeFocused();
});

test.describe("phone input", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 640 } });

  test("uses the phone picker and preserves a draft when the viewport turns", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark", forcedColors: "active" });
    await page.goto("/");
    await expect(page.locator(".metro-provider").first()).toHaveAttribute("data-metro-platform", "phone");
    await page.getByRole("link", { name: "New post" }).tap();
    const community = page.getByRole("combobox", { name: "Community" });
    const inline = community.locator(".metro-select-inline");
    await expect(community.getByText("Choose a community", { exact: true }).last()).toBeVisible();
    await expect(inline).toBeHidden();
    await community.tap();
    await expect(community).toHaveAttribute("aria-expanded", "true");
    await page.getByRole("option", { name: "Trail Notes", exact: true }).tap();
    await expect(community).toHaveAttribute("aria-expanded", "false");
    await expect(community).toContainText("Trail Notes");
    await expect(inline).toBeVisible();
    const title = page.getByRole("textbox", { name: "Title" });
    await title.fill("A walk after the rain");
    await page.setViewportSize({ width: 640, height: 320 });
    await expect(title).toBeFocused();
    await expect(title).toHaveValue("A walk after the rain");
    await expect(community).toContainText("Trail Notes");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(640);
  });
});

test("works by keyboard at 320px and passes axe in dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
  await expect(page.getByRole("heading", { name: "Commons", level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const feedResults = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(feedResults.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }))).toEqual(
    [],
  );

  await page.getByRole("link", { name: "New post" }).press("Enter");
  await expect(page.getByRole("heading", { name: "New post", level: 1 })).toBeVisible();
  const title = page.getByRole("textbox", { name: "Title" });
  const body = page.getByRole("textbox", { name: "Post", exact: true });
  await title.focus();
  await page.keyboard.type("Saturday repair meetup");
  await page.keyboard.press("Tab");
  await expect(body).toBeFocused();
  await page.keyboard.type("Bring a small repair project to the community workshop.");
  await expect(body).toHaveValue("Bring a small repair project to the community workshop.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const composeResults = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(
    composeResults.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })),
  ).toEqual([]);
});
