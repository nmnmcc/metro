import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { IconButton } from "../icon-button/icon-button.js";
import { Tooltip } from "./tooltip.js";

const meta = {
  title: "Overlays/Tooltip",
  component: Tooltip,
  args: {
    label: "View photo information",
    trigger: (props) => <IconButton {...props} icon="info" label="View photo information" />,
  },
  parameters: { controls: { exclude: ["trigger", "triggerId"] } },
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "View photo information" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await waitFor(() => expect(canvas.getByRole("tooltip")).toBeVisible());
  },
};
