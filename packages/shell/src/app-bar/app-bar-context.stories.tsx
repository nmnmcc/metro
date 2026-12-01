import { ContextMenu, MenuItem } from "@nmnmcc/metro-overlays";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import type { ReactElement } from "react";
import { expect, screen, userEvent, waitFor } from "storybook/test";

import { AppBar } from "./app-bar.js";
import type { AppBarProps } from "./app-bar.js";
import { AppBarButton } from "./commands.js";

const photos = ["Harbor", "Market", "Station"];

/** A canvas with selectable items that take a right-click to toggle their selection, and a section with its own menu. */
function PhotoCanvas(args: AppBarProps): ReactElement {
  const canvas = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [lastCommand, setLastCommand] = useState("No command run");
  return (
    <>
      <main ref={canvas} style={{ minBlockSize: 240, padding: 20 }}>
        <h1>Photos</h1>
        {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- stands in for a collection view's rich items */}
        <div role="listbox" aria-label="Photos" aria-multiselectable="true" style={{ display: "flex", gap: 10 }}>
          {photos.map((photo) => (
            <div
              key={photo}
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a native <option> cannot hold rich content
              role="option"
              tabIndex={0}
              aria-selected={selected.includes(photo)}
              style={{ inlineSize: 120, blockSize: 80, background: "var(--metro-surface)" }}
              onContextMenu={(event) => {
                event.preventDefault();
                setSelected((keys) => (keys.includes(photo) ? keys.filter((key) => key !== photo) : [...keys, photo]));
              }}
            >
              {photo}
            </div>
          ))}
        </div>
        <ContextMenu
          label="Album actions"
          items={<MenuItem onClick={() => setLastCommand("Renamed album")}>Rename</MenuItem>}
        >
          <h2 style={{ marginBlock: 20 }}>Summer album</h2>
        </ContextMenu>
        <p>Blank canvas</p>
        <output>{lastCommand}</output>
      </main>
      <AppBar {...args} canvasRef={canvas}>
        <AppBarButton icon="share" label="Share" />
      </AppBar>
    </>
  );
}

const meta = {
  title: "Shell/AppBar/Canvas right-click",
  component: AppBar,
  args: { label: "Photo commands", triggerLabel: "Show photo commands" },
  render: (args) => <PhotoCanvas {...args} />,
} satisfies Meta<typeof AppBar>;
export default meta;
type Story = StoryObj<typeof meta>;

async function rightClick(target: Element): Promise<void> {
  await userEvent.pointer({ keys: "[MouseRight]", target });
}

/** Checks that every part of the page, the bar included, sits inside a landmark. */
const regionCheck = { a11y: { config: { rules: [{ id: "region", enabled: true }] } } };

/** A right-click on the blank canvas toggles the bar: a second one closes it again. */
export const TogglesOnCanvas: Story = {
  parameters: regionCheck,
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Show photo commands" });
    await rightClick(canvas.getByText("Blank canvas"));
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "true"));
    await rightClick(canvas.getByText("Blank canvas"));
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
  },
};

/** A right-click on a selectable item selects it and shows the bar. */
export const SelectsItem: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Show photo commands" });
    const market = canvas.getByRole("option", { name: "Market" });
    await rightClick(market);
    await waitFor(() => expect(market).toHaveAttribute("aria-selected", "true"));
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "true"));
    const station = canvas.getByRole("option", { name: "Station" });
    await rightClick(station);
    await waitFor(() => expect(station).toHaveAttribute("aria-selected", "true"));
    await expect(market).toHaveAttribute("aria-selected", "true");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
  },
};

/** An element with its own context menu keeps it; the bar stays closed. */
export const KeepsOwnMenu: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Show photo commands" });
    await rightClick(canvas.getByRole("heading", { name: "Summer album" }));
    const menu = await screen.findByRole("menu", { name: "Album actions" });
    await waitFor(() => expect(menu).toBeVisible());
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard("{Escape}");
  },
};

/** The phone bar stays on screen as a named region, so its commands are inside a landmark. */
export const PhoneRegion: Story = {
  parameters: { platform: "phone", ...regionCheck },
  play: async ({ canvas }) => {
    const region = await canvas.findByRole("region", { name: "Photo commands" });
    await expect(region).toContainElement(canvas.getByRole("toolbar", { name: "Photo commands" }));
  },
};
