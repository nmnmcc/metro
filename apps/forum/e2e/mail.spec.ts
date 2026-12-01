import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

async function expectAccessible(page: Page): Promise<void> {
  for (const colorScheme of ["light", "dark"] as const) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- each scheme is checked in turn on the same page
    await checkScheme(page, colorScheme);
  }
}

async function checkScheme(page: Page, colorScheme: "light" | "dark"): Promise<void> {
  await page.emulateMedia({ colorScheme });
  await page.waitForTimeout(100);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(", ")}`)).toEqual(
    [],
  );
}

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await page.evaluate(() => localStorage.clear());
  await page.goto("./");
});

test("reads the newest message beside the list and marks it read", async ({ page }) => {
  await expect(page.getByRole("navigation", { name: "Folders" })).toBeVisible();
  const list = page.getByRole("listbox", { name: /^Inbox/u });
  await expect(list).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Cabin weekend: final plan" })).toBeVisible();
  await list.getByRole("option", { name: /Lars Lindqvist/u }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Photos from the coast" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Attachments" }).getByRole("listitem")).toHaveCount(3);
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("heading", { level: 2, name: "Jonas Berg mentioned you in a comment" })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Respond" }).click();
  await expect(page.getByRole("menuitem", { name: "Reply all" })).toBeVisible();
  await expectAccessible(page);
});

test("writes a message, keeps the draft and sends it to Sent items", async ({ page }) => {
  await page.getByRole("button", { name: "New", exact: true }).click();
  const to = page.getByRole("combobox", { name: "To" });
  await expect(to).toBeFocused();
  await to.pressSequentially("noor");
  await page.getByRole("option", { name: /Noor Haddad/u }).click();
  await page.getByRole("textbox", { name: "Subject" }).fill("Cider recipe");
  await page.getByRole("textbox", { name: "Message" }).click();
  await page.keyboard.type("Bring the big pot.");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("metro-mail.v1") ?? "")).toContain("Cider recipe");

  await page.reload();
  await expect(page.getByRole("textbox", { name: "Subject" })).toHaveValue("Cider recipe");
  await expect(page.getByRole("textbox", { name: "Message" })).toContainText("Bring the big pot.");
  await expectAccessible(page);

  await page.goto("./#/?source=drafts");
  await expect(page.getByRole("option", { name: /Cider recipe/u })).toBeVisible();
  await page.goBack();
  await page.getByRole("button", { name: "Send" }).click();
  await page.goto("./#/?source=sent");
  await expect(page.getByRole("option", { name: /Cider recipe/u })).toBeVisible({ timeout: 5000 });
});

test("deletes, flags and moves messages", async ({ page }) => {
  const list = page.getByRole("listbox", { name: /^Inbox/u });
  await list.getByRole("option", { name: /Green Pantry/u }).click();
  await page.keyboard.press("Delete");
  await expect(list.getByRole("option", { name: /Green Pantry/u })).toHaveCount(0);
  await page.goto("./#/?source=deleted");
  await expect(page.getByRole("option", { name: /Green Pantry/u })).toBeVisible();

  await page.goto("./");
  await list.getByRole("option", { name: /Noor Haddad/u }).click({ button: "right" });
  const bar = page.getByRole("dialog", { name: "Mail commands" });
  await bar.getByRole("button", { name: "Flag" }).click();
  await expect(page.getByText("Flagged", { exact: true }).last()).toBeVisible();

  await bar.getByRole("button", { name: "Move" }).click();
  await page.getByRole("navigation", { name: "Move to folder" }).getByRole("button", { name: "Archive" }).click();
  await expect(list.getByRole("option", { name: /Noor Haddad/u })).toHaveCount(0);
  await page.goto("./#/?source=archive");
  await expect(page.getByRole("option", { name: /Noor Haddad/u })).toBeVisible();
});

test("narrow windows show folders, list and message one at a time", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await expect(page.getByRole("navigation", { name: "Folders" })).toHaveCount(0);
  await page.getByRole("option", { name: /Lars Lindqvist/u }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Photos from the coast" })).toBeVisible();
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("option", { name: /Lars Lindqvist/u })).toBeVisible();
  await page.getByRole("button", { name: "Folders" }).click();
  await page
    .getByRole("navigation", { name: "Folders" })
    .getByRole("button", { name: /^Flagged/u })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Flagged");
  await expectAccessible(page);
});

test("settings charm lists Accounts, Options, About and Privacy", async ({ page }) => {
  // The top end hot corner shows the charms; pointing down the edge opens them.
  await page.mouse.move(1365, 0);
  await page.mouse.move(1365, 200, { steps: 8 });
  await page.getByRole("button", { name: "Settings" }).click();
  await Promise.all(
    ["Accounts", "Options", "About", "Privacy"].map((name) =>
      expect(page.getByRole("button", { name, exact: true })).toBeVisible(),
    ),
  );
  await page.getByRole("button", { name: "Options", exact: true }).click();
  await expect(page.getByRole("switch", { name: /download external images/u })).toBeVisible();
  await expectAccessible(page);
});

test("the theme follows the system and can be set in Options", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  const canvas = (): Promise<string> =>
    page
      .locator(".mail-list-column")
      .evaluate((element) => getComputedStyle(element.closest(".mail-provider") ?? element).backgroundColor);
  await expect.poll(canvas).toBe("rgb(29, 29, 29)");
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(canvas).toBe("rgb(255, 255, 255)");

  await page.mouse.move(1365, 0);
  await page.mouse.move(1365, 200, { steps: 8 });
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Options", exact: true }).click();
  await page.getByRole("combobox", { name: "Theme" }).click();
  await page.getByRole("option", { name: "Dark" }).click();
  await expect.poll(canvas).toBe("rgb(29, 29, 29)");
  await page.reload();
  await expect.poll(canvas).toBe("rgb(29, 29, 29)");
  await expectAccessible(page);
});
