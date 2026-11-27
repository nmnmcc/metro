import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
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

/** The reveal button shows the password only while it is held, with the pointer or the keyboard. */
export const Default: Story = {
  play: async ({ args, canvas, canvasElement, step, userEvent }) => {
    const input = field(canvasElement);
    await step("Masked, and no reveal button while empty", async () => {
      await expect(input).toHaveAttribute("type", "password");
      await expect(input).toHaveAccessibleName("Password");
      await userEvent.click(input);
      await expect(canvas.queryByRole("button", { name: "Show password" })).toBeNull();
    });
    await step("Typing shows the reveal button", async () => {
      await userEvent.type(input, "hunter2");
      await expect(args.onValueChange).toHaveBeenLastCalledWith("hunter2");
    });
    const reveal = canvas.getByRole("button", { name: "Show password" });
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

/** Without the reveal button. */
export const NoReveal: Story = {
  args: { revealButton: false, defaultValue: "secret" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(field(canvasElement));
    await expect(canvas.queryByRole("button", { name: "Show password" })).toBeNull();
  },
};

export const Phone: Story = { parameters: { platform: "phone" } };

export const Disabled: Story = {
  args: { disabled: true, defaultValue: "secret" },
  play: async ({ canvasElement }) => {
    await expect(field(canvasElement)).toBeDisabled();
  },
};
