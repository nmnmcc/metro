import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, fn, waitFor } from "storybook/test";
import { Expander } from "./expander.js";

interface Message {
  readonly id: string;
  readonly from: string;
  readonly preview: string;
}

const thread: Message[] = [
  { id: "m1", from: "Kim Abercrombie", preview: "Are we still on for the gallery opening?" },
  { id: "m2", from: "Nils Holm", preview: "Yes. I booked tickets for seven." },
  { id: "m3", from: "Kim Abercrombie", preview: "Perfect, see you at the entrance." },
];

function Messages({ items }: { items: readonly Message[] }): ReactElement {
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 12 }}>
      {items.map((message) => (
        <li key={message.id}>
          <div className="metro-type--body">{message.from}</div>
          <div className="metro-type--caption metro-muted">{message.preview}</div>
        </li>
      ))}
    </ul>
  );
}

const meta = {
  title: "Collections/Expander",
  component: Expander,
  args: {
    header: "Gallery opening",
    description: "3 messages",
    onExpandedChange: fn(),
    children: <Messages items={thread} />,
  },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "A header that reveals its items beside a vertical tree line, like a conversation thread. Built on the native disclosure; the header tilts when pressed.",
      },
    },
  },
} satisfies Meta<typeof Expander>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Conversation: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const details = canvasElement.querySelector("details");
    const summary = canvasElement.querySelector("summary");
    if (!summary) throw new Error("Expected disclosure trigger");
    await expect(details?.open).toBe(false);
    await userEvent.click(summary);
    await waitFor(() => expect(details?.open).toBe(true));
    await expect(args.onExpandedChange).toHaveBeenLastCalledWith(true);
    await expect(canvas.getByText("Yes. I booked tickets for seven.")).toBeVisible();
    // Keyboard: Enter and Space toggle the header.
    summary.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(details?.open).toBe(false));
    await userEvent.keyboard(" ");
    await waitFor(() => expect(details?.open).toBe(true));
    // Items sit 41 + 3 + 11 px from the start edge, beside the tree line.
    const items = canvasElement.querySelector<HTMLElement>(".metro-expander-items");
    const offset =
      (items?.querySelector("li")?.getBoundingClientRect().left ?? 0) - (details?.getBoundingClientRect().left ?? 0);
    await expect(Math.round(offset)).toBe(55);
    await waitFor(() => expect(details?.getAnimations({ subtree: true })).toHaveLength(0));
  },
};

export const NonExpandable: Story = {
  args: {
    children: undefined,
    header: "Lunch",
    description: undefined,
    nonExpandableHeader: <div className="metro-type--subtitle">Lunch (no replies)</div>,
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvasElement.querySelector("details")).toBeNull();
    await expect(canvas.getByText("Lunch (no replies)")).toBeVisible();
  },
};

function Controlled(): ReactElement {
  const [expanded, setExpanded] = useState(true);
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <button type="button" className="metro-button" onClick={() => setExpanded((value) => !value)}>
        {expanded ? "Collapse thread" : "Expand thread"}
      </button>
      <Expander header="Gallery opening" description="3 messages" expanded={expanded} onExpandedChange={setExpanded}>
        <Messages items={thread} />
        <button type="button" className="metro-button">
          Reply
        </button>
      </Expander>
    </div>
  );
}

export const ControlledThread: Story = {
  render: () => <Controlled />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const details = canvasElement.querySelector("details");
    await expect(details?.open).toBe(true);
    await userEvent.click(canvas.getByRole("button", { name: "Collapse thread" }));
    await waitFor(() => expect(details?.open).toBe(false));
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
  args: { defaultExpanded: true },
  play: async ({ canvasElement }) => {
    const details = canvasElement.querySelector("details");
    if (!details) throw new Error("Expected a phone expander");
    await expect(details.open).toBe(true);
    await expect(details.getAnimations({ subtree: true })).toHaveLength(0);
  },
};

export const Interrupted: Story = {
  render: () => <Controlled />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const details = canvasElement.querySelector("details");
    if (!details) throw new Error("Expected an expander");
    const summary = details.querySelector("summary");
    const content = details.querySelector<HTMLElement>(".metro-expander-content");
    const items = content?.firstElementChild;
    if (!summary || !content || !items) throw new Error("Expected disclosure content");
    await expect(details.open).toBe(true);
    await expect(details.getAnimations({ subtree: true })).toHaveLength(0);

    const reply = canvas.getByRole("button", { name: "Reply" });
    reply.focus();
    canvas.getByRole("button", { name: "Collapse thread" }).click();
    await waitFor(() => expect(summary).toHaveAttribute("aria-expanded", "false"));
    await expect(details.open).toBe(true);
    await expect(content.inert).toBe(true);
    await expect(summary).toHaveFocus();

    const exit = content.getAnimations().at(0);
    if (!exit) throw new Error("Expected exit playback");
    exit.pause();
    exit.currentTime = 75;
    const partial = content.getBoundingClientRect().height;
    await expect(partial).toBeGreaterThan(0);
    await expect(partial).toBeLessThan(content.scrollHeight);

    canvas.getByRole("button", { name: "Expand thread" }).click();
    await waitFor(() => expect(summary).toHaveAttribute("aria-expanded", "true"));
    const entry = content.getAnimations().at(0);
    if (!entry) throw new Error("Expected entry playback");
    entry.pause();
    entry.currentTime = 0;
    await expect(content.getBoundingClientRect().height).toBeCloseTo(partial, 0);
    entry.play();

    await waitFor(() => expect(details.getAnimations({ subtree: true })).toHaveLength(0));
    await expect(details.open).toBe(true);
    await expect(content.inert).toBe(false);
    await userEvent.tab();
    await expect(reply).toHaveFocus();

    canvas.getByRole("button", { name: "Collapse thread" }).click();
    await waitFor(() => expect(details.open).toBe(false));
    await expect(getComputedStyle(items).opacity).toBe("1");

    canvas.getByRole("button", { name: "Expand thread" }).click();
    await waitFor(() => expect(summary).toHaveAttribute("aria-expanded", "true"));
    await expect(getComputedStyle(items).translate).toBe("none");
  },
};

export const ControlledNativeToggle: Story = {
  args: { expanded: false, onExpandedChange: fn() },
  play: async ({ args, canvasElement }) => {
    const details = canvasElement.querySelector("details");
    const summary = details?.querySelector("summary");
    if (!details || !summary) throw new Error("Expected a controlled expander");

    // Browsers change the native details state when find-in-page reveals a match.
    details.open = true;
    await waitFor(() => expect(args.onExpandedChange).toHaveBeenCalledWith(true));
    await expect(args.onExpandedChange).toHaveBeenCalledTimes(1);
    await expect(details.open).toBe(false);
    await expect(summary).toHaveAttribute("aria-expanded", "false");
  },
};

export const LongTitleRtl: Story = {
  globals: { locale: "ar" },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: 250 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    header: "Abendveranstaltungsplanungskalenderzusammenfassung",
    description: "Ausstellungsbenachrichtigungsverlaufzusammenfassung",
    defaultExpanded: true,
  },
  play: async ({ canvasElement }) => {
    const details = canvasElement.querySelector("details");
    const items = details?.querySelector(".metro-expander-items");
    if (!details || !items) throw new Error("Expected a narrow expander");
    await expect(getComputedStyle(details).direction).toBe("rtl");
    await expect(details.scrollWidth).toBeLessThanOrEqual(details.clientWidth);
    await expect(details.getBoundingClientRect().right - items.getBoundingClientRect().right).toBeCloseTo(41, 0);
  },
};
