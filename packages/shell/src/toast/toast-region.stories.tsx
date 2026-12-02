import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";

import { createToastQueue } from "./queue.js";
import { ToastRegion } from "./toast-region.js";
import type { ToastRegionProps } from "./toast-region.js";

function ToastExample({ initial = false, ...props }: ToastRegionProps & { initial?: boolean }): ReactElement {
  const [time, setTime] = useState(0);
  const [activity, setActivity] = useState("");
  const [{ queue, advance }] = useState(() => {
    let now = 0;
    let sequence = 0;
    const timers = new Map<number, { at: number; run: () => void }>();
    const exampleQueue = createToastQueue({
      clock: {
        now: () => now,
        setTimeout(run, delay) {
          sequence += 1;
          timers.set(sequence, { at: now + delay, run });
          return sequence;
        },
        clearTimeout(handle) {
          timers.delete(handle);
        },
      },
    });
    if (initial) exampleQueue.show({ title: "Existing notification", duration: "long" });
    return {
      queue: exampleQueue,
      advance: (ms: number): number => {
        const end = now + ms;
        for (;;) {
          let next: [number, { at: number; run: () => void }] | undefined;
          for (const entry of timers) if (!next || entry[1].at < next[1].at) next = entry;
          if (!next || next[1].at > end) break;
          const [id, timer] = next;
          now = timer.at;
          timers.delete(id);
          timer.run();
        }
        now = end;
        return now;
      },
    };
  });
  return (
    <div className="sb-metro-actions" data-orientation="vertical" style={{ paddingBlockStart: 160 }}>
      <Button
        onClick={() =>
          queue.show(
            { title: "Backup complete", body: "3 files", launch: "backup" },
            {
              onActivate: (launch) => setActivity(`Opened ${launch}`),
              onDismiss: (reason) => setActivity(reason),
            },
          )
        }
      >
        Show notification
      </Button>
      <Button onClick={() => ["First", "Second", "Third", "Fourth"].forEach((title) => queue.show({ title }))}>
        Show four notifications
      </Button>
      <Button onClick={() => setTime(advance(10_000))}>Advance clock</Button>
      <span>Elapsed time {time}</span>
      <div aria-live="polite">{activity}</div>
      <ToastRegion {...props} queue={queue} />
    </div>
  );
}

const meta = {
  title: "Shell/ToastRegion",
  component: ToastRegion,
  render: (args) => <ToastExample {...args} />,
} satisfies Meta<typeof ToastRegion>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Show notification" });
    await userEvent.click(trigger);
    const notifications = await canvas.findByRole("region", { name: "Notifications" });
    const toast = within(notifications).getByRole("button", { name: "Backup complete 3 files" });
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("Backup complete. 3 files"));
    await userEvent.click(toast);
    await expect(canvas.getByText("Opened backup")).toBeInTheDocument();
    await waitFor(() => expect(notifications).not.toBeVisible());
  },
};

export const DesktopQueue: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show four notifications" }));
    const notifications = await canvas.findByRole("region", { name: "Notifications" });
    const toasts = within(notifications);
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent("First. Second. Third"));
    await expect(toasts.queryByRole("button", { name: "Fourth" })).not.toBeInTheDocument();
    await userEvent.click(toasts.getByRole("button", { name: "Third" }));
    await expect(await toasts.findByRole("button", { name: "Fourth" })).toBeInTheDocument();
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent(/^Fourth$/u));
    await userEvent.click(toasts.getByRole("button", { name: "Fourth" }));
    await expect(canvas.getByRole("status")).toHaveTextContent(/^Fourth$/u);
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Show four notifications" });
    const frame = trigger.closest<HTMLElement>(".sb-metro");
    if (!frame) throw new Error("Expected the phone frame around the toast example.");
    const frameBox = frame.getBoundingClientRect();
    const triggerBox = trigger.getBoundingClientRect();
    const inset =
      getComputedStyle(trigger).direction === "rtl"
        ? frameBox.right - triggerBox.right
        : triggerBox.left - frameBox.left;
    expect(inset).toBeCloseTo(frame.clientWidth * (24 / 480), 0);
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const notifications = await canvas.findByRole("region", { name: "Notifications" });
    const toasts = within(notifications);
    const first = toasts.getByRole("button", { name: "First" });
    await expect(toasts.getAllByRole("button")).toHaveLength(1);
    first.focus();
    fireEvent.keyDown(first, { key: "Escape" });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await waitFor(() => expect(first.parentElement).toHaveAttribute("inert"));
      await expect(toasts.queryByRole("button", { name: "Second" })).not.toBeInTheDocument();
    }
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(await toasts.findByRole("button", { name: "Second" })).toBeInTheDocument();
  },
};

export const ExistingNotification: Story = {
  render: (args) => <ToastExample {...args} initial />,
  play: async ({ canvas }) => {
    const notifications = await canvas.findByRole("region", { name: "Notifications" });
    const body = within(notifications).getByRole("button", { name: "Existing notification" });
    await expect(body.parentElement?.getAnimations()).toHaveLength(0);
  },
};

export const FocusAndTimeout: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Show notification" });
    const clock = canvas.getByRole("button", { name: "Advance clock" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const notifications = await canvas.findByRole("region", { name: "Notifications" });
    const body = within(notifications).getByRole("button", { name: "Backup complete 3 files" });
    body.focus();
    fireEvent.pointerEnter(body, { pointerType: "mouse" });
    fireEvent.pointerLeave(body, { pointerType: "mouse" });
    fireEvent.click(clock);
    await expect(body).toHaveFocus();
    await expect(body).toBeVisible();
    const close = within(notifications).getByRole("button", { name: "Close" });
    await userEvent.tab();
    await expect(close).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByText("user-canceled")).toBeInTheDocument();
    await expect(trigger).toHaveFocus();
  },
};

export const Swipe: Story = {
  globals: { locale: "ar" },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show notification" }));
    const notifications = await canvas.findByRole("region", { name: "Notifications" });
    const body = within(notifications).getByRole("button", { name: "Backup complete 3 files" });
    const toast = body.parentElement;
    if (!toast) throw new Error("Notification did not mount.");
    for (const animation of toast.getAnimations()) animation.finish();

    // Play functions dispatch synthetic pointer events, which have no active native pointer capture.
    const capture = toast.setPointerCapture.bind(toast);
    toast.setPointerCapture = () => {
      // Synthetic input has no active pointer to capture.
    };
    try {
      const press = { pointerId: 1, pointerType: "touch", isPrimary: true, button: 0, clientX: 120, clientY: 20 };
      fireEvent.pointerDown(body, press);
      fireEvent.pointerMove(body, { ...press, clientX: 70, clientY: 100 });
      await expect(getComputedStyle(toast).translate).toMatch(/^0px/u);
      fireEvent.pointerCancel(body, { ...press, clientX: 70, clientY: 100 });

      fireEvent.pointerDown(body, press);
      fireEvent.pointerMove(body, { ...press, clientX: 80 });
      await waitFor(() => expect(getComputedStyle(toast).translate).toMatch(/^-40px/u));
      fireEvent.pointerCancel(body, { ...press, clientX: 80 });
      await waitFor(() => expect(getComputedStyle(toast).translate).toMatch(/^0px/u));
      await expect(body).toBeInTheDocument();

      fireEvent.pointerDown(body, press);
      fireEvent.pointerMove(body, { ...press, clientX: 40 });
      fireEvent.pointerUp(body, { ...press, clientX: 40 });
      await expect(canvas.getByText("user-canceled")).toBeInTheDocument();
      await waitFor(() => expect(notifications).not.toBeVisible());
    } finally {
      toast.setPointerCapture = capture;
    }
  },
};
