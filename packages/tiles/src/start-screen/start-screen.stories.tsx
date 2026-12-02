import { MetroProvider } from "@nmnmcc/metro-core";
import type { Platform } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, waitFor, within } from "storybook/test";

import { LiveTile } from "../live-tile/live-tile.js";
import type { StartGroup } from "./layout.js";
import { StartScreen } from "./start-screen.js";
import type { StartTile } from "./start-screen.js";

const groups: readonly StartGroup<StartTile>[] = [
  {
    id: "personal",
    name: "Personal",
    tiles: [
      { id: "mail", name: "Mail", size: "medium" },
      { id: "calendar", name: "Calendar", size: "medium" },
      { id: "photos", name: "Photos", size: "wide" },
    ],
  },
  {
    id: "work",
    name: "Work",
    tiles: [
      { id: "notes", name: "Notes", size: "medium" },
      { id: "files", name: "Files", size: "medium" },
    ],
  },
];

interface PinnedAppsProps {
  rearranging?: boolean;
  selectable?: boolean;
  reorderable?: boolean;
  /** Draw the tiles as links. */
  links?: boolean;
}

function PinnedApps({
  rearranging = false,
  selectable = false,
  reorderable = false,
  links = false,
}: PinnedAppsProps): ReactElement {
  const [current, setCurrent] = useState(groups);
  const [launch, setLaunch] = useState("");
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [rearrangeFocus, setRearrangeFocus] = useState("");
  return (
    <>
      <StartScreen
        groups={current}
        onGroupsChange={setCurrent}
        rearrangeable
        defaultRearranging={rearranging}
        onRearrangingChange={(next) => {
          const focused = document.activeElement;
          if (next && focused instanceof HTMLElement) setRearrangeFocus(focused.dataset["startTile"] ?? "");
        }}
        rows={2}
        columns={2}
        {...(selectable ? { selectionMode: "multiple", selectedKeys: selected, onSelectionChange: setSelected } : {})}
        reorderable={reorderable}
        renderTile={({ id, name, size }) => (
          <LiveTile
            name={name}
            size={size}
            {...(links ? { href: `#${id}` } : {})}
            onClick={(event) => {
              event.preventDefault();
              setLaunch(name);
            }}
          />
        )}
        onGroupNameChange={(id, name) =>
          setCurrent((previous) => previous.map((group) => (group.id === id ? { ...group, name } : group)))
        }
      />
      <output data-testid="opened-app">{launch ? `${launch} opened` : "Choose an app"}</output>
      <div data-testid="committed-order" hidden>
        {current.map(({ tiles }) => tiles.map(({ name }) => name).join(", ")).join(" / ")}
      </div>
      <div data-testid="selected-tiles" hidden>
        {selected.join(", ")}
      </div>
      <div data-testid="rearrange-focus" hidden>
        {rearrangeFocus}
      </div>
    </>
  );
}

const meta = {
  title: "Tiles/StartScreen",
  component: StartScreen,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof StartScreen>;

export default meta;
type Story = StoryObj;

export const Desktop: Story = {
  render: () => <PinnedApps />,
  play: async ({ canvas, userEvent }) => {
    const mail = canvas.getByRole("button", { name: "Mail" });
    await expect(canvas.getByRole("region", { name: "Start" }).getAnimations({ subtree: true })).toHaveLength(0);
    await expect(mail).toHaveAttribute("tabindex", "0");
    mail.focus();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await expect(canvas.getByRole("button", { name: "Calendar" })).toHaveFocus();
    await expect(canvas.getByText("Calendar opened")).toBeVisible();
  },
};

export const Rearranging: Story = {
  render: () => <PinnedApps rearranging />,
  play: async ({ canvas, userEvent }) => {
    const calendar = () => canvas.getByRole("button", { name: "Calendar" });
    const committed = canvas.getByTestId("committed-order");
    const order = "Mail, Calendar, Photos / Notes, Files";
    const group = within(canvas.getByRole("region", { name: "Personal" }));
    const groupInput = group.getByRole("textbox", { name: "Group name" });
    const longName = "Personal".repeat(20);
    await userEvent.clear(groupInput);
    await userEvent.paste(longName);
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("button", { name: "Mail" })).toHaveFocus();
    await expect(canvas.getByRole("region", { name: longName })).toContainElement(calendar());
    calendar().focus();
    // Repeated ArrowRight uses the destination grid even while earlier cells are still sliding.
    await userEvent.keyboard(" {ArrowRight}{ArrowRight}");
    await expect(calendar()).toHaveFocus();
    await expect(committed).toHaveTextContent(order);
    await expect(calendar().closest(".metro-start-group")).toContainElement(
      canvas.getByRole("button", { name: "Notes" }),
    );
    await userEvent.keyboard("{Escape}");
    await expect(calendar()).toHaveFocus();
    await expect(calendar().closest(".metro-start-group")).toContainElement(
      canvas.getByRole("button", { name: "Mail" }),
    );
    await expect(committed).toHaveTextContent(order);

    // The first step past the group's end stops in a new group; the second joins the next group at its start.
    await userEvent.keyboard(" {ArrowRight}{ArrowRight} ");
    await expect(committed).toHaveTextContent("Mail, Photos / Calendar, Notes, Files");
    const resize = canvas.getByRole("button", { name: "Resize Calendar" });
    await userEvent.click(resize);
    await expect(calendar()).toHaveAttribute("data-size", "wide");
    resize.focus();
    await userEvent.keyboard("{Escape}");
    await expect(calendar()).toHaveFocus();
    await expect(resize).not.toBeInTheDocument();
    const heading = canvas.getByRole("heading", { name: longName });
    const lineHeight = Number(getComputedStyle(heading).lineHeight.replace(/px$/u, ""));
    expect(heading.getBoundingClientRect().height).toBeGreaterThan(lineHeight);

    await userEvent.keyboard("{ContextMenu}{Delete}");
    await expect(canvas.getByRole("button", { name: "Notes" })).toHaveFocus();
    await expect(committed).toHaveTextContent("Mail, Photos / Notes, Files");
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
  globals: { locale: "ar" },
  render: () => <PinnedApps />,
  play: async ({ canvas, userEvent }) => {
    const mail = canvas.getByRole("button", { name: "Mail" });
    const calendar = canvas.getByRole("button", { name: "Calendar" });
    const frame = mail.closest<HTMLElement>(".sb-metro");
    if (!frame) throw new Error("Expected a phone frame around Start.");
    const originalFrameWidth = frame.style.inlineSize;
    try {
      frame.style.inlineSize = "min(100%, 20rem)";
      const first = mail.getBoundingClientRect();
      const second = calendar.getBoundingClientRect();
      expect(Math.max(second.left - first.right, first.left - second.right)).toBeCloseTo(10, 0);

      mail.focus();
      await userEvent.keyboard("{ArrowLeft}");
      await expect(calendar).toHaveFocus();
      mail.focus();
      const { x, y, width, height } = calendar.getBoundingClientRect();
      const touch = {
        pointerType: "touch",
        pointerId: 9,
        isPrimary: true,
        bubbles: true,
        clientX: x + width / 2,
        clientY: y + height / 2,
      };
      calendar.dispatchEvent(new PointerEvent("pointerdown", { ...touch, buttons: 1 }));
      await waitFor(() => expect(canvas.getByRole("button", { name: "Unpin Calendar" })).toBeVisible(), {
        timeout: 2500,
      });
      await expect(canvas.getByTestId("rearrange-focus")).toHaveTextContent("calendar");
      calendar.dispatchEvent(new PointerEvent("pointerup", touch));
      await userEvent.click(calendar);
      await expect(canvas.getByTestId("opened-app")).toHaveTextContent("Choose an app");
      const selectedCell = calendar.closest<HTMLElement>("[data-start-cell]");
      if (!selectedCell) throw new Error("Expected the selected tile in the Start grid.");
      const tile = selectedCell.getBoundingClientRect();
      const unpin = canvas.getByRole("button", { name: "Unpin Calendar" }).getBoundingClientRect();
      const resize = canvas.getByRole("button", { name: "Resize Calendar" }).getBoundingClientRect();
      const photos = canvas.getByRole("button", { name: "Photos" }).getBoundingClientRect();
      await expect(unpin.left).toBeCloseTo(tile.left, 0);
      await expect(unpin.top).toBeCloseTo(tile.top, 0);
      await expect(photos.top - resize.bottom).toBeGreaterThanOrEqual(9.5);
    } finally {
      frame.style.inlineSize = originalFrameWidth;
    }
  },
};

function ResizingStart(): ReactElement {
  const [platform, setPlatform] = useState<Platform>("desktop");
  return (
    <>
      <button type="button" onClick={() => setPlatform(platform === "desktop" ? "phone" : "desktop")}>
        Switch Start layout
      </button>
      <MetroProvider platform={platform}>
        <PinnedApps selectable />
      </MetroProvider>
    </>
  );
}

/** Start restores the focused tile after the scroll axis changes. */
export const PlatformChange: Story = {
  render: () => <ResizingStart />,
  play: async ({ canvas, userEvent }) => {
    const switchLayout = canvas.getByRole("button", { name: "Switch Start layout" });
    const files = () => canvas.getByRole("button", { name: "Files" });
    const start = canvas.getByRole("region", { name: "Start" });
    files().focus();
    await userEvent.keyboard(" ");
    switchLayout.click();
    await waitFor(() => expect(start).toHaveAttribute("data-form-factor", "phone"));
    await expect(files()).toHaveFocus();
    await expect(files()).toHaveAccessibleDescription(expect.stringContaining("Selected"));

    switchLayout.focus();
    switchLayout.click();
    await waitFor(() => expect(start).toHaveAttribute("data-form-factor", "desktop"));
    await expect(switchLayout).toHaveFocus();
    await expect(files()).toHaveAttribute("tabindex", "0");
  },
};

export const PointerReorder: Story = {
  render: () => <PinnedApps rearranging />,
  play: async ({ canvas }) => {
    const mail = canvas.getByRole("button", { name: "Mail" });
    const calendar = canvas.getByRole("button", { name: "Calendar" });
    const source = mail.getBoundingClientRect();
    const target = calendar.getBoundingClientRect();
    const down = { pointerId: 7, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, bubbles: true };
    const from = { clientX: source.x + source.width / 2, clientY: source.y + source.height / 2 };
    const to = { clientX: target.x + target.width / 2, clientY: target.y + target.height / 2 };
    const committed = canvas.getByTestId("committed-order");
    mail.dispatchEvent(new PointerEvent("pointerdown", { ...down, ...from }));
    window.dispatchEvent(new PointerEvent("pointermove", { ...down, ...to }));
    await waitFor(() => expect(calendar.closest("[data-start-cell]")).toHaveAttribute("data-drop-target"));
    const dragged = mail.closest(".metro-start-face")?.getBoundingClientRect() ?? mail.getBoundingClientRect();
    await expect(Math.abs(dragged.x + dragged.width / 2 - to.clientX)).toBeLessThan(8);
    await expect(committed).toHaveTextContent("Mail, Calendar, Photos / Notes, Files");
    window.dispatchEvent(new PointerEvent("pointerup", { ...down, buttons: 0, clientX: 0, clientY: 0 }));
    await waitFor(() => expect(mail.closest("[data-start-cell]")).not.toHaveAttribute("data-dragging"));
    await expect(committed).toHaveTextContent("Mail, Calendar, Photos / Notes, Files");
    await expect(mail).toHaveFocus();

    const cell = mail.closest("[data-start-cell]")?.getBoundingClientRect() ?? source;
    mail.dispatchEvent(
      new PointerEvent("pointerdown", { ...down, clientX: cell.x + cell.width / 2, clientY: cell.y + cell.height / 2 }),
    );
    window.dispatchEvent(new PointerEvent("pointermove", { ...down, ...to }));
    window.dispatchEvent(new PointerEvent("pointerup", { ...down, ...to, buttons: 0 }));
    await waitFor(() => expect(committed).toHaveTextContent("Calendar, Mail, Photos / Notes, Files"));
    await expect(mail).toHaveFocus();
  },
};

const center = (element: Element): { clientX: number; clientY: number } => {
  const box = element.getBoundingClientRect();
  return { clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
};
const mouse = { pointerId: 7, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, bubbles: true };

/** Right-click, Ctrl+click and Space select several tiles; a plain click still opens one; Escape clears. */
export const MultipleSelection: Story = {
  render: () => <PinnedApps selectable />,
  play: async ({ canvas, userEvent }) => {
    const mail = canvas.getByRole("button", { name: "Mail" });
    const calendar = canvas.getByRole("button", { name: "Calendar" });
    const photos = canvas.getByRole("button", { name: "Photos" });
    const selected = canvas.getByTestId("selected-tiles");
    await userEvent.pointer({ keys: "[MouseRight]", target: mail });
    await expect(selected).toHaveTextContent("mail");
    await expect(mail).toHaveAccessibleDescription(expect.stringContaining("Selected"));
    await expect(mail.closest("[data-start-cell]")).toHaveAttribute("data-checked");
    await userEvent.keyboard("{Control>}");
    await userEvent.click(calendar);
    await userEvent.keyboard("{/Control}");
    await expect(selected).toHaveTextContent("mail, calendar");
    photos.focus();
    await userEvent.keyboard(" ");
    await expect(selected).toHaveTextContent("mail, calendar, photos");
    await userEvent.keyboard(" ");
    await expect(selected).toHaveTextContent("mail, calendar");
    await expect(canvas.getByTestId("opened-app")).toHaveTextContent("Choose an app");
    await userEvent.click(photos);
    await expect(canvas.getByTestId("opened-app")).toHaveTextContent("Photos opened");
    await userEvent.keyboard("{Escape}");
    await expect(selected).toBeEmptyDOMElement();
  },
};

/** A touch slide down a tile (across the sideways pan) selects it; lifting outside the zone does nothing. */
export const CrossSlideSelection: Story = {
  render: () => <PinnedApps selectable />,
  play: async ({ canvas, userEvent }) => {
    const notes = canvas.getByRole("button", { name: "Notes" });
    const start = center(notes);
    const touch = { pointerType: "touch", pointerId: 11, isPrimary: true, bubbles: true };
    notes.dispatchEvent(new PointerEvent("pointerdown", { ...touch, ...start, buttons: 1 }));
    const down = { ...touch, clientX: start.clientX, clientY: start.clientY + 20 };
    notes.dispatchEvent(new PointerEvent("pointermove", { ...down, buttons: 1 }));
    await waitFor(() => expect(notes.closest("[data-start-cell]")).toHaveAttribute("data-cross-slide", "selecting"));
    notes.dispatchEvent(new PointerEvent("pointerup", down));
    await waitFor(() => expect(canvas.getByTestId("selected-tiles")).toHaveTextContent("notes"));
    await expect(notes.closest("[data-start-cell]")).not.toHaveAttribute("data-cross-slide");
    notes.focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByTestId("opened-app")).toHaveTextContent("Notes opened");
  },
};

/** Without rearranging, pressing a tile and moving it drags it; a click without movement still opens it. */
export const DirectDrag: Story = {
  render: () => <PinnedApps reorderable links />,
  play: async ({ canvas, userEvent }) => {
    const mail = canvas.getByRole("link", { name: "Mail" });
    const calendar = canvas.getByRole("link", { name: "Calendar" });
    const committed = canvas.getByTestId("committed-order");
    const dragStart = new DragEvent("dragstart", { bubbles: true, cancelable: true });
    mail.dispatchEvent(dragStart);
    await expect(dragStart.defaultPrevented).toBe(true);

    await userEvent.click(calendar);
    await expect(canvas.getByTestId("opened-app")).toHaveTextContent("Calendar opened");

    const from = center(mail);
    mail.dispatchEvent(new PointerEvent("pointerdown", { ...mouse, ...from }));
    window.dispatchEvent(new PointerEvent("pointermove", { ...mouse, ...from, clientY: from.clientY + 20 }));
    await waitFor(() => expect(mail.closest("[data-start-cell]")).toHaveAttribute("data-dragging"));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true }));
    await waitFor(() => expect(mail.closest("[data-start-cell]")).not.toHaveAttribute("data-dragging"));
    window.dispatchEvent(new PointerEvent("pointerup", { ...mouse, ...from, buttons: 0 }));
    mail.dispatchEvent(new PointerEvent("click", { ...mouse, ...from, buttons: 0, detail: 1, cancelable: true }));
    await expect(canvas.getByTestId("opened-app")).toHaveTextContent("Calendar opened");
    await expect(committed).toHaveTextContent("Mail, Calendar, Photos / Notes, Files");

    mail.dispatchEvent(new PointerEvent("pointerdown", { ...mouse, ...center(mail) }));
    const to = center(calendar);
    window.dispatchEvent(new PointerEvent("pointermove", { ...mouse, ...to }));
    await waitFor(() => expect(calendar.closest("[data-start-cell]")).toHaveAttribute("data-drop-target"));
    window.dispatchEvent(new PointerEvent("pointerup", { ...mouse, ...to, buttons: 0 }));
    calendar.click();
    await waitFor(() => expect(committed).toHaveTextContent("Calendar, Mail, Photos / Notes, Files"));
    await expect(canvas.getByTestId("opened-app")).toHaveTextContent("Calendar opened");
  },
};

/** Dropping a tile in the gap after the last group, or between groups, starts a new group there. */
export const NewGroup: Story = {
  render: () => <PinnedApps reorderable />,
  play: async ({ canvas, canvasElement }) => {
    const committed = canvas.getByTestId("committed-order");
    const drop = async (name: string, gapIndex: number): Promise<void> => {
      const tile = canvas.getByRole("button", { name });
      tile.dispatchEvent(new PointerEvent("pointerdown", { ...mouse, ...center(tile) }));
      const nudge = center(tile);
      window.dispatchEvent(new PointerEvent("pointermove", { ...mouse, ...nudge, clientY: nudge.clientY + 20 }));
      const gap = await waitFor(() => {
        const element = canvasElement.querySelector(`[data-start-new-group="${gapIndex}"]`);
        if (!element) throw new Error("Expected a new-group gap while dragging.");
        return element;
      });
      window.dispatchEvent(new PointerEvent("pointermove", { ...mouse, ...center(gap) }));
      await waitFor(() => expect(gap).toHaveAttribute("data-drop-target"));
      window.dispatchEvent(new PointerEvent("pointerup", { ...mouse, ...center(gap), buttons: 0 }));
    };
    await drop("Files", 2);
    await waitFor(() => expect(committed).toHaveTextContent("Mail, Calendar, Photos / Notes / Files"));
    await expect(canvasElement.querySelector("[data-start-new-group]")).toBeNull();
    await drop("Photos", 1);
    await waitFor(() => expect(committed).toHaveTextContent("Mail, Calendar / Photos / Notes / Files"));
    await expect(canvas.getByRole("button", { name: "Photos" })).toHaveFocus();
  },
};

/**
 * While rearranging, a picked-up tile moved sideways past the end of its group stops in a new group of its own;
 * Space drops it there, the next arrow key joins the neighboring group, and Escape puts it back.
 */
export const KeyboardNewGroup: Story = {
  render: () => <PinnedApps rearranging />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const committed = canvas.getByTestId("committed-order");
    const status = canvasElement.querySelector(".metro-start > [aria-live]");
    const groupCount = (): number => canvasElement.querySelectorAll(".metro-start-group").length;
    const tile = (name: string) => canvas.getByRole("button", { name });
    const groupOf = (name: string) => [
      ...(tile(name).closest(".metro-start-group")?.querySelectorAll("[data-start-tile]") ?? []),
    ];

    tile("Files").focus();
    await userEvent.keyboard(" {ArrowRight}");
    await expect(status).toHaveTextContent("Files in a new group");
    await expect(groupCount()).toBe(3);
    await expect(groupOf("Files")).toEqual([tile("Files")]);
    await expect(committed).toHaveTextContent("Mail, Calendar, Photos / Notes, Files");
    await userEvent.keyboard(" ");
    await expect(committed).toHaveTextContent("Mail, Calendar, Photos / Notes / Files");
    await expect(status).toHaveTextContent("Files moved to a new group");
    await expect(tile("Files")).toHaveFocus();

    // Out to a new group between Personal and Work, back to the end of Personal, then on into Work.
    tile("Photos").focus();
    await userEvent.keyboard(" {ArrowRight}");
    await expect(status).toHaveTextContent("Photos in a new group");
    await expect(groupCount()).toBe(4);
    await userEvent.keyboard("{ArrowLeft}");
    await expect(groupCount()).toBe(3);
    await expect(groupOf("Photos")).toContain(tile("Mail"));
    await userEvent.keyboard("{ArrowRight}{ArrowRight} ");
    await expect(committed).toHaveTextContent("Mail, Calendar / Photos, Notes / Files");
    await expect(status).toHaveTextContent("Photos dropped");

    // Escape returns a tile that was about to start a group, and the new group goes with it.
    await userEvent.keyboard(" {ArrowLeft}");
    await expect(groupCount()).toBe(4);
    await userEvent.keyboard("{Escape}");
    await expect(groupCount()).toBe(3);
    await expect(status).toHaveTextContent("Photos returned to its position");
    await expect(committed).toHaveTextContent("Mail, Calendar / Photos, Notes / Files");
    await expect(tile("Photos")).toHaveFocus();
  },
};
