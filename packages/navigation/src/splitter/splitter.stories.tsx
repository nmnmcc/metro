import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { CSSProperties } from "react";
import { expect, fireEvent, fn } from "storybook/test";

import { Splitter } from "./splitter.js";
import type { SplitterProps } from "./splitter.js";

const paneStyle = { minInlineSize: 0, overflow: "auto", padding: 20 } as const;

function TwoPanes({
  dir,
  containerStyle,
  ...props
}: Partial<SplitterProps> & { dir?: "ltr" | "rtl"; containerStyle?: CSSProperties }) {
  const [split, setSplit] = useState(props.defaultValue ?? 40);
  return (
    <div dir={dir} style={{ display: "flex", inlineSize: 1000, blockSize: 300, ...containerStyle }}>
      <section id="list-pane" aria-label="Reading List" style={{ ...paneStyle, flex: `0 0 ${split}%` }}>
        Saved items
      </section>
      <Splitter
        label="Resize Reading List"
        controls="list-pane"
        min={20}
        max={70}
        getValueText={(value) => `Reading List uses ${Math.round(value)}% of the width`}
        {...props}
        value={split}
        onValueChange={(value) => {
          setSplit(value);
          props.onValueChange?.(value);
        }}
      />
      <section aria-label="Reading view" style={{ ...paneStyle, flex: "1 1 0" }}>
        The article
      </section>
    </div>
  );
}

const meta = {
  title: "Navigation/Splitter",
  component: Splitter,
  args: { label: "Resize Reading List", controls: "list-pane" },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Splitter>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A window splitter: a focusable separator whose value is the list pane's share of the width. */
export const Default: Story = {
  render: () => <TwoPanes />,
  play: async ({ canvas }) => {
    const splitter = canvas.getByRole("separator", { name: "Resize Reading List" });
    await expect(splitter).toHaveAttribute("aria-valuenow", "40");
    await expect(splitter).toHaveAttribute("aria-valuemin", "20");
    await expect(splitter).toHaveAttribute("aria-valuemax", "70");
    await expect(splitter).toHaveAttribute("aria-orientation", "vertical");
    await expect(splitter).toHaveAttribute("aria-controls", "list-pane");
    await expect(splitter).toHaveAttribute("aria-valuetext", "Reading List uses 40% of the width");
  },
};

/** Arrow keys move the bar (Shift for larger steps); Home and End go to the limits; Enter collapses and restores. */
export const Keyboard: Story = {
  render: () => <TwoPanes />,
  play: async ({ canvas, userEvent }) => {
    const splitter = canvas.getByRole("separator");
    await userEvent.tab();
    await expect(splitter).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(splitter).toHaveAttribute("aria-valuenow", "45");
    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    await expect(splitter).toHaveAttribute("aria-valuenow", "35");
    await userEvent.keyboard("{End}");
    await expect(splitter).toHaveAttribute("aria-valuenow", "70");
    await userEvent.keyboard("{Home}");
    await expect(splitter).toHaveAttribute("aria-valuenow", "20");
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await userEvent.keyboard("{Enter}");
    await expect(splitter).toHaveAttribute("aria-valuenow", "20");
    fireEvent.keyDown(splitter, { key: "Enter", repeat: true });
    await userEvent.keyboard("{Home}");
    await expect(splitter).toHaveAttribute("aria-valuenow", "20");
    await userEvent.keyboard("{Enter}");
    await expect(splitter).toHaveAttribute("aria-valuenow", "30");
  },
};

/** In right-to-left layouts the list sits on the right, so Left grows it: the bar follows the key on screen. */
export const RightToLeft: Story = {
  render: () => <TwoPanes dir="rtl" />,
  play: async ({ canvas, userEvent }) => {
    const splitter = canvas.getByRole("separator");
    splitter.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(splitter).toHaveAttribute("aria-valuenow", "45");
  },
};

/** Dragging the bar by 100 px gives the pane another 10% of the container's 1000 px content width. */
export const Drag: Story = {
  args: { onValueChange: fn() },
  render: (args) => (
    <TwoPanes
      {...(args.onValueChange ? { onValueChange: args.onValueChange } : {})}
      containerStyle={{ boxSizing: "content-box", borderInline: "4px solid transparent", paddingInline: 24 }}
    />
  ),
  play: async ({ args, canvas }) => {
    const splitter = canvas.getByRole("separator");
    const box = splitter.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    fireEvent.pointerDown(splitter, { pointerId: 1, button: 0, isPrimary: true, clientX: x, clientY: y });
    await expect(splitter).toHaveAttribute("data-dragging");
    fireEvent.pointerMove(splitter, { pointerId: 1, clientX: x + 100, clientY: y });
    fireEvent.pointerUp(splitter, { pointerId: 1, clientX: x + 100, clientY: y });
    await expect(splitter).toHaveAttribute("aria-valuenow", "50");
    await expect(splitter).not.toHaveAttribute("data-dragging");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(50);

    const start = splitter.getBoundingClientRect().left + box.width / 2;
    fireEvent.pointerDown(splitter, { pointerId: 2, button: 0, isPrimary: true, clientX: start, clientY: y });
    fireEvent.pointerMove(splitter, { pointerId: 2, clientX: start - 100, clientY: y });
    await expect(splitter).toHaveAttribute("aria-valuenow", "40");
    fireEvent.lostPointerCapture(splitter, { pointerId: 2 });
    await expect(splitter).not.toHaveAttribute("data-dragging");
    await expect(splitter).toHaveAttribute("aria-valuenow", "50");
    fireEvent.pointerMove(splitter, { pointerId: 2, clientX: start + 100, clientY: y });
    await expect(splitter).toHaveAttribute("aria-valuenow", "50");
  },
};

/** Stacked panes: a horizontal bar that moves with Up and Down. */
export const Horizontal: Story = {
  render: function StackedPanes() {
    const [split, setSplit] = useState(50);
    return (
      <div style={{ display: "flex", flexDirection: "column", blockSize: 400, inlineSize: 600 }}>
        <section id="top-pane" aria-label="Messages" style={{ ...paneStyle, flex: `0 0 ${split}%` }}>
          Messages
        </section>
        <Splitter
          label="Resize messages"
          controls="top-pane"
          orientation="horizontal"
          value={split}
          onValueChange={setSplit}
        />
        <section aria-label="Preview" style={{ ...paneStyle, flex: "1 1 0" }}>
          Preview
        </section>
      </div>
    );
  },
  play: async ({ canvas, userEvent }) => {
    const splitter = canvas.getByRole("separator");
    await expect(splitter).toHaveAttribute("aria-orientation", "horizontal");
    splitter.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(splitter).toHaveAttribute("aria-valuenow", "55");
    await userEvent.keyboard("{ArrowRight}");
    await expect(splitter).toHaveAttribute("aria-valuenow", "55");
  },
};

/** A disabled splitter leaves the tab order and keeps its value. */
export const Disabled: Story = {
  render: () => <TwoPanes disabled />,
  play: async ({ canvas, userEvent }) => {
    const splitter = canvas.getByRole("separator");
    await expect(splitter).toHaveAttribute("aria-disabled", "true");
    await expect(splitter).toHaveAttribute("tabindex", "-1");
    splitter.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(splitter).toHaveAttribute("aria-valuenow", "40");
  },
};
