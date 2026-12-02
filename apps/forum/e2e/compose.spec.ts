import { expect, test } from "@playwright/test";

test("keeps unfinished recipients and recent edits when a direct compose link reloads", async ({ page }) => {
  await page.goto("./#/compose");
  await expect(page).toHaveURL(/\/compose\?id=draft-/u);
  const firstDraft = page.url();
  const to = page.getByRole("combobox", { name: "To" });
  const subject = page.getByRole("textbox", { name: "Subject" });
  await to.fill("unfinished@");
  await subject.fill("Latest changes");
  await page.reload();
  await expect(page).toHaveURL(firstDraft);
  await expect(to).toHaveValue("unfinished@");
  await expect(subject).toHaveValue("Latest changes");

  await subject.clear();
  await page.reload();
  await expect(subject).toHaveValue("");

  await page.goto("./#/compose");
  await expect(page).toHaveURL(/\/compose\?id=draft-/u);
  await expect(page).not.toHaveURL(firstDraft);
  await expect(to).toHaveValue("");
});

test("validates pending recipients and sends a typed address with the keyboard", async ({ page }) => {
  await page.goto("./#/compose");
  const to = page.getByRole("combobox", { name: "To" });
  const cc = page.getByRole("combobox", { name: "Cc" });
  await page.getByRole("textbox", { name: "Subject" }).fill("Keyboard delivery");
  await to.fill("first@example.com");
  await cc.fill("invalid-address");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(cc).toBeFocused();
  await expect(cc).toHaveAttribute("aria-invalid", "true");
  await expect(cc).toHaveAccessibleDescription("Enter a valid email address or choose a contact.");
  await expect(cc).toHaveValue("invalid-address");

  await cc.fill("second@example.com");
  await expect(cc).not.toHaveAttribute("aria-invalid", "true");
  await cc.press("Control+Enter");
  await expect(page.getByRole("textbox", { name: "Subject" })).toHaveCount(0);
  await page.goto("./#/?source=sent");
  await expect(page.getByRole("option", { name: /Keyboard delivery/u })).toBeVisible();
  await expect(page.getByText("second@example.com", { exact: true })).toBeVisible();
});
