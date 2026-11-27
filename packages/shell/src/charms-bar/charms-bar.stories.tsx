import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, userEvent, waitFor } from "storybook/test";
import { CharmsBar } from "./charms-bar.js";
import { ShellProvider, useCharms } from "./shell-provider.js";

function SettingsEntry() {
  const charms = useCharms();
  return <Button onClick={() => charms.invoke("settings")}>Open shell settings</Button>;
}

const meta = {
  title: "Shell/CharmsBar",
  component: CharmsBar,
  render: (args) => (
    <ShellProvider appName="Photo library">
      <SettingsEntry />
      <CharmsBar {...args} hotCorners={false} />
    </ShellProvider>
  ),
} satisfies Meta<typeof CharmsBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The settings content remains in the modal during exit and survives a rapid reopen. */
export const InterruptedSettings: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Open shell settings" });
    await userEvent.click(trigger);
    const pane = await canvas.findByRole("dialog", { name: "Settings" });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const entering = pane.getAnimations().at(0);
      if (!entering) throw new Error("Expected the shell settings to slide in.");
      entering.pause();
      entering.currentTime = 80;
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(entering.playState).toBe("idle"));
      expect(pane).toHaveAttribute("open");
      expect(canvas.getByRole("heading", { name: "Settings" })).toBeInTheDocument();
      const leaving = pane.getAnimations().at(0);
      if (!leaving) throw new Error("Expected the shell settings to slide out.");
      leaving.pause();
      leaving.currentTime = 60;
      fireEvent.click(trigger);
      await waitFor(() => expect(leaving.playState).toBe("idle"));
      await waitFor(() => expect(pane.getAnimations()).toHaveLength(0));
      expect(pane).toHaveAttribute("open");
    }
    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(pane).not.toHaveAttribute("open");
      expect(pane).toBeEmptyDOMElement();
      expect(trigger).toHaveFocus();
    });
  },
};
