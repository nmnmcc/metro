import { MetroProvider } from "@nmnmcc/metro-core";
import { Link, Text } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { CSSProperties } from "react";
import { useState } from "react";
import { expect, fireEvent, fn, waitFor } from "storybook/test";
import { Panorama, PanoramaSection } from "./panorama.js";

const background =
  "linear-gradient(100deg, color-mix(in srgb, var(--metro-accent) 45%, var(--metro-canvas)) 0%, var(--metro-canvas) 45%, color-mix(in srgb, var(--metro-accent) 30%, var(--metro-canvas)) 100%)";

const block: CSSProperties = {
  display: "grid",
  alignContent: "end",
  padding: 8,
  color: "var(--metro-on-accent)",
  background: "var(--metro-accent)",
  textDecoration: "none",
};

const sections = [
  <PanoramaSection key="collection" value="collection" header="collection">
    <ul style={{ display: "grid", gap: 12, margin: 0, padding: 0, listStyle: "none" }}>
      {["artists", "albums", "songs", "playlists", "genres"].map((name) => (
        <li key={name}>
          <Link href={`#${name}`} className="metro-type--subheader" style={{ color: "var(--metro-text)" }}>
            {name}
          </Link>
        </li>
      ))}
    </ul>
  </PanoramaSection>,
  <PanoramaSection key="history" value="history" header="history">
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 }}>
      {["Coast", "Park", "Hills", "Lake"].map((name) => (
        <a key={name} href={`#${name}`} style={{ ...block, aspectRatio: "1" }}>
          {name}
        </a>
      ))}
    </div>
  </PanoramaSection>,
  <PanoramaSection key="new" value="new" header="new">
    <Text as="p">Recently added albums and podcasts appear here.</Text>
  </PanoramaSection>,
  <PanoramaSection key="apps" value="apps" header="apps">
    <Text as="p">Apps that play music and video.</Text>
  </PanoramaSection>,
];

const meta = {
  title: "Navigation/Panorama",
  component: Panorama,
  args: { title: "music+videos", background, children: null, onValueChange: fn() },
  parameters: { platform: "phone", layout: "fullscreen" },
  render: (args) => (
    <Panorama {...args} style={{ blockSize: "44rem" }}>
      {sections}
    </Panorama>
  ),
} satisfies Meta<typeof Panorama>;

export default meta;
type Story = StoryObj<typeof meta>;

function translateX(element: Element | null): number {
  const value = element ? getComputedStyle(element).translate : "none";
  return value === "none" ? 0 : Number.parseFloat(value);
}

/** Sections peek in from the end; the arrow keys move one section and wrap from the last to the first. */
export const Default: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    await expect(canvas.getByRole("heading", { level: 1, name: "music+videos" })).toBeVisible();
    await expect(canvas.getByRole("group", { name: "collection" })).toBeVisible();
    const history = canvas.getByRole("group", { name: "history" }).getBoundingClientRect();
    const view = region.getBoundingClientRect();
    // The next section peeks in: 48 of 480 logical px.
    expect(history.left).toBeLessThan(view.right);
    expect(Math.round(((view.right - history.left) / view.width) * 480)).toBe(48);

    const title = canvasElement.querySelector(".metro-panorama-title");
    const before = translateX(title);
    region.focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("history"));
    await expect(await canvas.findByText(/2 of 4/)).toBeInTheDocument();
    // The title moves, but less than the sections.
    const moved = Math.abs(translateX(title) - before);
    expect(moved).toBeLessThan(history.left - view.left);

    for (const value of ["new", "apps", "collection"]) {
      await userEvent.keyboard("{ArrowRight}");
      await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(value));
    }
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("apps"));
  },
};

/** A mouse drag follows the pointer and a quick release flicks to the next section. */
export const MouseDrag: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    const box = region.getBoundingClientRect();
    const y = box.top + box.height / 2;
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: region, coords: { clientX: box.left + 300, clientY: y } },
      { target: region, coords: { clientX: box.left + 280, clientY: y } },
      { target: region, coords: { clientX: box.left + 200, clientY: y } },
      { keys: "[/MouseLeft]", target: region, coords: { clientX: box.left + 120, clientY: y } },
    ]);
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("history"));
  },
};

/** Multiple commands retarget the same scroll, and intermediate scroll events cannot announce a section. */
export const InterruptedScroll: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvas, canvasElement }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    for (const key of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft"]) {
      fireEvent.keyDown(region, { key });
      region.dispatchEvent(new Event("scrollend"));
    }
    await waitFor(() => {
      expect(args.onValueChange).toHaveBeenCalledTimes(1);
      expect(args.onValueChange).toHaveBeenLastCalledWith("new");
    });
    await waitFor(() => expect(canvasElement.querySelector("[data-metro-settling]")).toBeNull());
    const section = canvas.getByRole("group", { name: "new" });
    expect(section.getBoundingClientRect().left).toBeCloseTo(region.getBoundingClientRect().left, 0);
  },
};

/** A second mouse swipe takes over the first settling scroll from its rendered position. */
export const ConsecutiveSwipes: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    const start = region.scrollLeft;
    const box = region.getBoundingClientRect();
    const y = box.top + box.height / 2;
    const swipe = () =>
      userEvent.pointer([
        { keys: "[MouseLeft>]", target: region, coords: { clientX: box.left + 305, clientY: y } },
        { target: region, coords: { clientX: box.left + 85, clientY: y } },
        { keys: "[/MouseLeft]", target: region, coords: { clientX: box.left + 65, clientY: y } },
      ]);
    await swipe();
    await waitFor(() => expect(region.scrollLeft - start).toBeGreaterThan(box.width * 0.56));
    await swipe();
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("new"));
    expect(region).not.toHaveAttribute("data-metro-settling");
  },
};

/** A controlled value can return to the starting section before the previous target is reached. */
export const ReversedControlledScroll: Story = {
  args: { onValueChange: fn() },
  render: function Render(args) {
    const [value, setValue] = useState("collection");
    return (
      <>
        <button type="button" onClick={() => setValue("history")}>
          Show history
        </button>
        <button type="button" onClick={() => setValue("collection")}>
          Show collection
        </button>
        <Panorama {...args} value={value} style={{ blockSize: "40rem" }}>
          {sections}
        </Panorama>
      </>
    );
  },
  play: async ({ args, canvas, canvasElement }) => {
    fireEvent.click(canvas.getByRole("button", { name: "Show history" }));
    await waitFor(() => expect(canvasElement.querySelector("[data-metro-settling]")).not.toBeNull());
    fireEvent.click(canvas.getByRole("button", { name: "Show collection" }));
    await waitFor(() => expect(canvasElement.querySelector("[data-metro-settling]")).toBeNull());
    const region = canvas.getByRole("region", { name: "music+videos" });
    const section = canvas.getByRole("group", { name: "collection" });
    expect(section.getBoundingClientRect().left).toBeCloseTo(region.getBoundingClientRect().left, 0);
    expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

/** The vertical wheel moves one section per notch. */
export const Wheel: Story = {
  play: async ({ args, canvas }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    region.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true }));
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("history"));
  },
};

/** A wide section pans freely inside; its header drifts at half speed. */
export const WideSection: Story = {
  render: (args) => (
    <Panorama {...args} style={{ blockSize: "44rem" }}>
      <PanoramaSection value="featured" header="featured">
        <Text as="p">Swipe to the wide section.</Text>
      </PanoramaSection>
      <PanoramaSection value="photos" header="all photos" wide>
        <div style={{ display: "grid", gridAutoFlow: "column", gridTemplateRows: "repeat(3, 120px)", gap: 12 }}>
          {Array.from({ length: 18 }, (_, index) => (
            <a key={String(index)} href={`#photo-${index}`} style={{ ...block, inlineSize: 120 }}>
              {`Photo ${index + 1}`}
            </a>
          ))}
        </div>
      </PanoramaSection>
      <PanoramaSection value="albums" header="albums">
        <Text as="p">Albums by date.</Text>
      </PanoramaSection>
    </Panorama>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    region.focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("photos"));
    const wide = canvas.getByRole("group", { name: "all photos" });
    expect(wide.getBoundingClientRect().width).toBeGreaterThan(region.getBoundingClientRect().width);
    // The next key stops at the wide section's far edge before moving on.
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() =>
      expect(Math.round(wide.getBoundingClientRect().right)).toBe(Math.round(region.getBoundingClientRect().right)),
    );
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("albums"));
  },
};

function Controlled() {
  const [value, setValue] = useState("new");
  return (
    <>
      <Text as="p" role="status">{`Showing ${value}`}</Text>
      <Panorama
        title="music+videos"
        background={background}
        value={value}
        onValueChange={setValue}
        style={{ blockSize: "40rem" }}
      >
        {sections}
      </Panorama>
    </>
  );
}

/** Opens on the section the user left last time (controlled value). */
export const ReturnToSection: Story = {
  render: () => <Controlled />,
  play: async ({ canvas }) => {
    const region = canvas.getByRole("region", { name: "music+videos" });
    await waitFor(() => {
      const section = canvas.getByRole("group", { name: "new" }).getBoundingClientRect();
      expect(Math.abs(section.left - region.getBoundingClientRect().left)).toBeLessThan(1);
    });
    await expect(canvas.getByRole("status")).toHaveTextContent("Showing new");
  },
};

/** Right to left: sections continue to the left and Left arrow moves forward. */
export const RightToLeft: Story = {
  render: (args) => (
    <MetroProvider dir="rtl" platform="phone">
      <Panorama {...args} title="موسيقى" style={{ blockSize: "44rem" }}>
        {sections}
      </Panorama>
    </MetroProvider>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "موسيقى" });
    const history = canvas.getByRole("group", { name: "history" }).getBoundingClientRect();
    expect(history.right).toBeGreaterThan(region.getBoundingClientRect().left);
    expect(history.left).toBeLessThan(region.getBoundingClientRect().left);
    region.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("history"));
  },
};
