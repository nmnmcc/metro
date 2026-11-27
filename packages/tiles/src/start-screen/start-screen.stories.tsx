import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, waitFor } from "storybook/test";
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

function PinnedApps({ rearranging = false }: { rearranging?: boolean }): ReactElement {
  const [current, setCurrent] = useState(groups);
  const [launch, setLaunch] = useState("");
  return (
    <>
      <StartScreen
        groups={current}
        onGroupsChange={setCurrent}
        rearrangeable
        defaultRearranging={rearranging}
        rows={2}
        columns={2}
        renderTile={({ name, size }) => <LiveTile name={name} size={size} onClick={() => setLaunch(name)} />}
        onGroupNameChange={(id, name) =>
          setCurrent((previous) => previous.map((group) => (group.id === id ? { ...group, name } : group)))
        }
      />
      <output data-testid="opened-app">{launch ? `${launch} opened` : "Choose an app"}</output>
      <div data-testid="committed-order" hidden>
        {current.map(({ tiles }) => tiles.map(({ name }) => name).join(", ")).join(" / ")}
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

    await userEvent.keyboard(" {ArrowRight} ");
    await expect(committed).toHaveTextContent("Mail, Photos / Calendar, Notes, Files");
    const resize = canvas.getByRole("button", { name: "Resize Calendar" });
    await userEvent.click(resize);
    await expect(calendar()).toHaveAttribute("data-size", "wide");
    resize.focus();
    await userEvent.keyboard("{Escape}");
    await expect(calendar()).toHaveFocus();
    await expect(resize).not.toBeInTheDocument();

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
