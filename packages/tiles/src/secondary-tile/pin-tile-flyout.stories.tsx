import { Button } from "@nmnmcc/metro-controls";
import { MetroProvider } from "@nmnmcc/metro-core";
import type { Platform } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode, useId, useRef, useState } from "react";
import type { ReactElement } from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";

import { PinTileFlyout } from "./pin-tile-flyout.js";
import type { PinTileFlyoutProps } from "./pin-tile-flyout.js";
import { createPinnedTileStore, usePinnedTiles } from "./pinned-tiles.js";

const tile = { id: "lake", name: "Lake district", arguments: "/places/lake", size: "medium" } as const;

interface ExampleProps extends PinTileFlyoutProps {
  placement?: "center" | "edge";
  switchPlatform?: boolean;
  keepOpen?: boolean;
  initialPinned?: PinTileFlyoutProps["tile"];
}

function Example({
  placement = "center",
  switchPlatform,
  keepOpen,
  initialPinned,
  open: initialOpen,
  tile: item,
  action = "pin",
  onOpenChange,
  ...props
}: ExampleProps): ReactElement {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(initialOpen);
  const [platform, setPlatform] = useState<Platform>("desktop");
  const [store] = useState(() => {
    const session = createPinnedTileStore({ storage: null });
    if (action === "unpin") session.pin(initialPinned ?? item);
    return session;
  });
  const first = usePinnedTiles(store).at(0);
  const contents = (
    <div
      className="sb-metro-stack"
      style={{
        minBlockSize: placement === "edge" ? "100dvh" : "min(40rem, 80dvh)",
        padding: placement === "edge" ? "var(--metro-grid)" : undefined,
        justifyItems: placement === "edge" ? "end" : "center",
        alignContent: placement === "edge" ? "end" : "center",
      }}
    >
      <Button
        aria-controls={id}
        aria-expanded={open}
        aria-haspopup="dialog"
        ref={anchor}
        onClick={() => setOpen(true)}
        style={{ anchorName: "--story-place" }}
      >
        {action === "pin" ? "Pin this place" : "Unpin this place"}
      </Button>
      {switchPlatform && (
        <Button onClick={() => setPlatform((current) => (current === "desktop" ? "phone" : "desktop"))}>
          Change device layout
        </Button>
      )}
      <Button>Browse places</Button>
      <output>{first ? `Pinned: ${first.name} (${first.size})` : "No pinned places"}</output>
      <PinTileFlyout
        {...props}
        id={id}
        tile={item}
        anchor={anchor}
        action={action}
        open={open}
        store={store}
        onOpenChange={(next) => {
          onOpenChange(next);
          if (!keepOpen) setOpen(next);
        }}
      />
    </div>
  );
  return switchPlatform ? <MetroProvider platform={platform}>{contents}</MetroProvider> : contents;
}

const meta = {
  title: "Tiles/PinTileFlyout",
  component: PinTileFlyout,
  args: { tile, open: false, sizes: ["small", "medium", "wide", "large"], onOpenChange: fn(), onPinnedChange: fn() },
  render: (args) => <Example {...args} />,
} satisfies Meta<typeof PinTileFlyout>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The desktop preview edits the name and size before saving. */
export const Desktop: Story = {
  play: async ({ args, canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Pin this place" });
    const flyout = canvas.getByRole("dialog", { hidden: true });
    expect(flyout.getAnimations()).toHaveLength(0);
    await userEvent.click(trigger);
    const name = await canvas.findByRole("textbox", { name: "Tile name" });
    await expect(name).toHaveFocus();
    await expect(name).toHaveValue("Lake district");
    expect(trigger.style.getPropertyValue("anchor-name")).toBe("--story-place");
    await userEvent.clear(name);
    await userEvent.type(name, "Weekend walks");
    const next = canvas.getByRole("button", { name: "Next size" });
    await userEvent.click(next);
    await expect(canvas.getByText("Wide")).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByText("Large")).toBeVisible();
    await expect(next).toHaveFocus();
    await expect(next).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(canvas.getByRole("button", { name: "Previous size" }));
    name.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(flyout).not.toBeVisible());
    await expect(canvas.getByText("Pinned: Weekend walks (wide)")).toBeVisible();
    await expect(args.onPinnedChange).toHaveBeenCalledTimes(1);
    await expect(args.onPinnedChange).toHaveBeenCalledWith(
      true,
      expect.objectContaining({ name: "Weekend walks", arguments: "/places/lake", size: "wide" }),
    );
    await expect(args.onOpenChange).toHaveBeenCalledTimes(1);
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
    await expect(trigger).toHaveFocus();
  },
};

/** An already-open desktop flyout takes focus and appears in its settled position. */
export const InitiallyOpen: Story = {
  args: { open: true },
  play: async ({ canvas }) => {
    const dialog = await canvas.findByRole("dialog", { name: "Pin to Start" });
    await expect(canvas.getByRole("textbox", { name: "Tile name" })).toHaveFocus();
    expect(dialog.getAnimations()).toHaveLength(0);
  },
};

/** A cancellation followed at once by a new opening restores the original draft. */
export const InterruptedClose: Story = {
  play: async ({ args, canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Pin this place" });
    canvas.getByRole("button", { name: "Browse places" }).focus();
    trigger.click();
    const dialog = await canvas.findByRole<HTMLDivElement>("dialog", { name: "Pin to Start" });
    const name = canvas.getByRole("textbox", { name: "Tile name" });
    await userEvent.type(name, " draft");
    dialog.hidePopover();
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
    await expect(trigger).toHaveFocus();
    trigger.click();
    await waitFor(() => expect(dialog.matches(":popover-open")).toBe(true));
    await expect(name).toHaveValue("Lake district");
    await expect(name).toHaveFocus();
    await expect(args.onPinnedChange).not.toHaveBeenCalled();
  },
};

/** A controlled owner can keep the flyout open after it receives a dismissal request. */
export const Controlled: Story = {
  render: (args) => <Example {...args} keepOpen />,
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Pin this place" }));
    const dialog = await canvas.findByRole<HTMLDivElement>("dialog", { name: "Pin to Start" });
    const name = canvas.getByRole("textbox", { name: "Tile name" });
    await userEvent.type(name, " edit");
    dialog.hidePopover();
    await waitFor(() => expect(args.onOpenChange).toHaveBeenCalledTimes(1));
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
    await waitFor(() => expect(dialog.matches(":popover-open")).toBe(true));
    await expect(name).toHaveValue("Lake district edit");
    await expect(name).toHaveFocus();
  },
};

/** The widest tile preview still leaves its field and confirmation within the popup. */
export const AtViewportEdge: Story = {
  args: {
    tile: { ...tile, size: "large" },
    style: { maxInlineSize: "17.5rem", maxBlockSize: "15rem" },
    labels: {
      sizes: { small: "Small", medium: "Medium", wide: "Wide", large: "Zusatzgrößenanzeigebezeichnung" },
    },
  },
  render: (args) => <Example {...args} placement="edge" />,
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Pin this place" });
    await userEvent.click(trigger);
    const dialog = await canvas.findByRole("dialog", { name: "Pin to Start" });
    const name = canvas.getByRole("textbox", { name: "Tile name" });
    const preview = dialog.querySelector(".metro-pin-flyout-tile");
    expect(preview?.getBoundingClientRect().width).toBeGreaterThan(0);
    expect(dialog.scrollWidth).toBe(dialog.clientWidth);
    await waitFor(() =>
      expect(dialog.getBoundingClientRect().bottom).toBeLessThanOrEqual(trigger.getBoundingClientRect().top),
    );
    expect(name.getBoundingClientRect().bottom).toBeLessThan(dialog.getBoundingClientRect().bottom);
    await expect(name).toHaveFocus();
  },
};

const onUnpin = fn<NonNullable<PinTileFlyoutProps["onPinnedChange"]>>();

/** Opening and confirming an unpin never mutates the store before confirmation. */
export const Unpin: Story = {
  args: { action: "unpin", onPinnedChange: onUnpin },
  render: (args) => <Example {...args} initialPinned={{ ...tile, name: "Weekend walks", size: "wide" }} />,
  play: async ({ args, canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Unpin this place" });
    await userEvent.click(trigger);
    const dialog = await canvas.findByRole("dialog", { name: "Unpin from Start" });
    const confirm = canvas.getByRole("button", { name: "Unpin from Start" });
    await expect(confirm).toHaveFocus();
    await expect(dialog).toHaveAccessibleDescription("Weekend walks");
    await expect(canvas.queryByRole("textbox")).toBeNull();
    await expect(canvas.getByText("Pinned: Weekend walks (wide)")).toBeVisible();
    const preview = dialog.querySelector(".metro-pin-flyout-tile");
    expect(preview).toHaveAttribute("data-size", "wide");
    expect(preview).toHaveTextContent("Weekend walks");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(dialog).not.toBeVisible());
    await expect(canvas.getByText("No pinned places")).toBeVisible();
    await expect(onUnpin.mock.calls).toEqual([[false, undefined]]);
    await expect(args.onOpenChange).toHaveBeenCalledTimes(1);
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
    await expect(trigger).toHaveFocus();
  },
};

/** Phone pinning acts once even when React checks the at first open effect in Strict Mode. */
export const Phone: Story = {
  parameters: { platform: "phone" },
  args: { open: true, sizes: ["large"] },
  render: (args) => (
    <StrictMode>
      <Example {...args} />
    </StrictMode>
  ),
  play: async ({ args, canvas }) => {
    await expect(await canvas.findByText("Pinned: Lake district (medium)")).toBeVisible();
    await expect(canvas.queryByRole("dialog", { hidden: true })).toBeNull();
    await expect(args.onPinnedChange).toHaveBeenCalledTimes(1);
    await expect(args.onPinnedChange).toHaveBeenCalledWith(true, expect.objectContaining({ size: "medium" }));
    await expect(args.onOpenChange).toHaveBeenCalledTimes(1);
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
  },
};

/** Changing to the phone layout does not implicitly confirm an in-progress desktop edit. */
export const PlatformChange: Story = {
  render: (args) => <Example {...args} switchPlatform />,
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Pin this place" }));
    const name = await canvas.findByRole("textbox", { name: "Tile name" });
    await userEvent.type(name, " draft");
    canvas.getByRole("button", { name: "Change device layout" }).click();
    await expect(name).toBeVisible();
    await expect(name).toHaveValue("Lake district draft");
    await expect(args.onPinnedChange).not.toHaveBeenCalled();
    await expect(canvas.getByText("No pinned places")).toBeVisible();
  },
};
