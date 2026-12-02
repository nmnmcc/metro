import type { Meta, StoryObj } from "@storybook/react-vite";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
import { PasswordField } from "./password-field.js";

const meta = {
  title: "Controls/Text input/PasswordField",
  component: PasswordField,
  args: { label: "Password", onValueChange: fn() },
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ maxInlineSize: "22rem" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PasswordField>;

export default meta;
type Story = StoryObj<typeof meta>;

const field = (root: HTMLElement): HTMLInputElement => {
  const input = root.querySelector<HTMLInputElement>("input");
  if (!input) throw new Error("No input");
  return input;
};

const agent = createAgent();

/** The reveal button shows the password only while it is held, with the pointer or the keyboard. */
export const Default: Story = {
  play: async ({ args, canvas, canvasElement, step, userEvent }) => {
    const input = field(canvasElement);
    await step("Masked, and no reveal button while empty", async () => {
      await expect(input).toHaveAttribute("type", "password");
      await expect(input).toHaveAccessibleName("Password");
      await expect(input).toHaveAttribute("aria-keyshortcuts", "Alt+F8");
      await userEvent.click(input);
      await expect(canvas.queryByRole("button", { name: "Show password" })).toBeNull();
    });
    await step("Typing shows the reveal button", async () => {
      await userEvent.type(input, "hunter2");
      await expect(args.onValueChange).toHaveBeenLastCalledWith("hunter2");
    });
    const reveal = canvas.getByRole("button", { name: "Show password" });
    await expect(reveal).toHaveAccessibleDescription("Press and hold to show the password.");
    await step("Pointer hold reveals, release masks", async () => {
      await userEvent.pointer({ keys: "[MouseLeft>]", target: reveal });
      await expect(input).toHaveAttribute("type", "text");
      await expect(reveal).toHaveAttribute("aria-pressed", "true");
      await expect(input).toHaveFocus();
      await userEvent.pointer({ keys: "[/MouseLeft]", target: reveal });
      await expect(input).toHaveAttribute("type", "password");
    });
    await step("Space held on the focused button reveals, release masks", async () => {
      await userEvent.tab();
      await expect(reveal).toHaveFocus();
      await userEvent.keyboard("[Space>]");
      await expect(input).toHaveAttribute("type", "text");
      await userEvent.keyboard("[/Space]");
      await expect(input).toHaveAttribute("type", "password");
    });
    await step("Alt+F8 held in the field reveals", async () => {
      await userEvent.click(input);
      await userEvent.keyboard("{Alt>}{F8>}");
      await expect(input).toHaveAttribute("type", "text");
      await userEvent.keyboard("{/F8}{/Alt}");
      await expect(input).toHaveAttribute("type", "password");
    });
  },
};

export const WithError: Story = {
  args: { defaultValue: "abc", error: "Use at least 8 characters." },
  play: async ({ canvasElement }) => {
    const input = field(canvasElement);
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveAccessibleDescription("Use at least 8 characters.");
  },
};

export const InterruptedReveal: Story = {
  args: { defaultValue: "sample-password" },
  play: async ({ canvas, canvasElement, step, userEvent }) => {
    const input = field(canvasElement);
    await userEvent.click(input);
    const reveal = canvas.getByRole("button", { name: "Show password" });

    await step("Moving focus remasks before the shortcut keys are released", async () => {
      await userEvent.keyboard("{Alt>}{F8>}");
      await expect(input).toHaveAttribute("type", "text");
      reveal.focus();
      await waitFor(() => expect(input).toHaveAttribute("type", "password"));
      await userEvent.keyboard("{/F8}{/Alt}");
      await expect(reveal).toHaveFocus();
    });

    await step("Switching away from the browser cancels a held reveal", async () => {
      await userEvent.keyboard("[Space>]");
      await expect(input).toHaveAttribute("type", "text");
      input.ownerDocument.defaultView?.dispatchEvent(new Event("blur"));
      await waitFor(() => expect(input).toHaveAttribute("type", "password"));
      await userEvent.keyboard("[/Space]");
      await expect(reveal).toHaveAttribute("aria-pressed", "false");
    });
  },
};

export const NativeForm: Story = {
  args: { name: "password", required: true, defaultValue: "sample-password" },
  render: (args) => (
    <form aria-label="Sign in" className="sb-metro-stack" onSubmit={(event) => event.preventDefault()}>
      <PasswordField {...args} />
      <div className="sb-metro-actions">
        <Button type="reset">Reset</Button>
        <Button type="submit">Sign in</Button>
      </div>
    </form>
  ),
  play: async ({ canvas, canvasElement, step, userEvent }) => {
    const input = field(canvasElement);
    const form = input.form;
    if (!form) throw new Error("Expected the password input to belong to the form");

    await step("The required password participates in native validation and form data", async () => {
      await userEvent.clear(input);
      await userEvent.click(canvas.getByRole("button", { name: "Sign in" }));
      await expect(input).toHaveAttribute("aria-invalid", "true");
      await expect(input).toHaveFocus();
      const result = await agent.act({ steps: [{ ref: "Password", action: "setValue", args: ["edited-password"] }] });
      await expect(result.ok, result.error?.message).toBe(true);
      await expect(input).not.toHaveAttribute("aria-invalid");
      await expect(new FormData(form).get("password")).toBe("edited-password");
    });

    await step("The bridge keeps a revealed password redacted", async () => {
      await userEvent.click(input);
      await userEvent.keyboard("{Alt>}{F8>}");
      await expect(input).toHaveAttribute("type", "text");
      const entry = agent.snapshot().find((item) => !item.offPage && item.label === "Password");
      await expect(entry?.component).toBe("password-input");
      await expect(entry?.["value"]).toBe("[redacted]");
      await userEvent.keyboard("{/F8}{/Alt}");
    });

    await step("Submission hides the password before the submit handler runs", async () => {
      await userEvent.keyboard("{Alt>}{F8>}");
      const typeAtSubmit = fn(() => input.type);
      form.addEventListener("submit", typeAtSubmit, { once: true });
      form.requestSubmit();
      await expect(typeAtSubmit).toHaveReturnedWith("password");
      await waitFor(() => expect(input).toHaveAttribute("type", "password"));
      await userEvent.keyboard("{/F8}{/Alt}");
    });

    await step("Reset restores the original value and cancels a held reveal", async () => {
      await userEvent.keyboard("{Alt>}{F8>}");
      await expect(input).toHaveAttribute("type", "text");
      form.reset();
      await waitFor(() => expect(input).toHaveAttribute("type", "password"));
      await expect(input).toHaveValue("sample-password");
      await expect(input).toHaveFocus();
      await userEvent.keyboard("{/F8}{/Alt}");
    });
  },
};

/** Without the reveal button. */
export const NoReveal: Story = {
  args: { revealButton: false, defaultValue: "secret" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const input = field(canvasElement);
    await userEvent.click(input);
    await expect(canvas.queryByRole("button", { name: "Show password" })).toBeNull();
    await expect(input).not.toHaveAttribute("aria-keyshortcuts");
    await userEvent.keyboard("{Alt>}{F8>}");
    await expect(input).toHaveAttribute("type", "password");
    await userEvent.keyboard("{/F8}{/Alt}");
  },
};

export const Phone: Story = {
  args: { defaultValue: "sample-password" },
  parameters: { platform: "phone" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const input = field(canvasElement);
    await userEvent.click(input);
    const reveal = canvas.getByRole("button", { name: "Show password" });
    const { width, height } = reveal.getBoundingClientRect();
    await expect(width).toBeGreaterThanOrEqual(48);
    await expect(height).toBeGreaterThanOrEqual(48);
    await userEvent.pointer({ keys: "[TouchA>]", target: reveal });
    await expect(input).toHaveAttribute("type", "text");
    await expect(input).toHaveFocus();
    await userEvent.pointer({ keys: "[/TouchA]", target: reveal });
    await expect(input).toHaveAttribute("type", "password");
  },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: "secret" },
  play: async ({ canvasElement }) => {
    await expect(field(canvasElement)).toBeDisabled();
  },
};
