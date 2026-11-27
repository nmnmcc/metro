import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Button } from "../button/button.js";
import { Switch } from "../switch/switch.js";
import { Flyout } from "./flyout.js";

const meta = {
  title: "Overlays/Flyout",
  component: Flyout,
  args: {
    title: "Export options",
    closeLabel: "Close export options",
    trigger: (props) => <Button {...props}>Export options</Button>,
    children: (close) => (
      <>
        <Switch label="Include captions" onLabel="On" offLabel="Off" />
        <Button variant="primary" onClick={close}>
          Prepare export
        </Button>
      </>
    ),
  },
  parameters: { controls: { exclude: ["trigger", "children"] } },
} satisfies Meta<typeof Flyout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "Export options" });
    await userEvent.click(trigger);
    const dialog = await canvas.findByRole("dialog", { name: "Export options" });
    await waitFor(() => expect(dialog).toBeVisible());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

export const WithDescription: Story = {
  args: { description: "Exports use the original resolution." },
};
