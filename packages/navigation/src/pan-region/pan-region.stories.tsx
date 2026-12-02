import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, fireEvent, waitFor } from "storybook/test";

import { PanRegion } from "./pan-region.js";
import type { PanOrientation, PanRegionProps } from "./pan-region.js";

const names = ["Recent", "Albums", "People", "Places", "Favorites"];

function Panels() {
  return names.map((name) => (
    <div
      key={name}
      data-metro-anchor={name}
      style={{
        minBlockSize: 170,
        inlineSize: 250,
        maxInlineSize: "100%",
        padding: 10,
        background: "var(--metro-surface)",
      }}
    >
      <h2>{name}</h2>
      {name === "Recent" ? (
        <section
          aria-label="Recent media notes"
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users can scroll the notes
          tabIndex={0}
          data-metro-native-scroll=""
          style={{ overflowBlock: "auto", maxBlockSize: "5rem" }}
        >
          <p style={{ margin: 0, minBlockSize: "9.375rem" }}>Recently added photos and videos</p>
        </section>
      ) : name === "Albums" ? (
        <section
          aria-label="Album notes"
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users can scroll the notes
          tabIndex={0}
          style={{ overflowBlock: "auto", maxBlockSize: "5rem" }}
        >
          <p style={{ margin: 0, minBlockSize: "9.375rem" }}>Recently created albums</p>
        </section>
      ) : (
        <Button>Browse {name}</Button>
      )}
    </div>
  ));
}

function ResizableFrame({ initialWide = false }: { initialWide?: boolean }) {
  const [wide, setWide] = useState(initialWide);
  return (
    <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
      <Button onClick={() => setWide((value) => !value)}>Change frame size</Button>
      <section
        aria-label="Gallery frame"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users can scroll the frame
        tabIndex={0}
        style={{
          container: "metro / inline-size",
          inlineSize: wide ? 1366 : "min(100%, 320px)",
          blockSize: 280,
          overflowY: "auto",
        }}
      >
        <PanRegion
          label="Photo gallery"
          style={{ inlineSize: "min(100%, 320px)", blockSize: 280, boxSizing: "content-box", scrollbarWidth: "none" }}
        >
          <Panels />
        </PanRegion>
      </section>
    </div>
  );
}

function FixedSizeRegion() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [orientation, setOrientation] = useState<PanOrientation>("vertical");
  const [mounted, setMounted] = useState(true);
  const [connected, setConnected] = useState<boolean>();
  return (
    <div className="sb-metro-stack">
      <div className="sb-metro-actions">
        <Button onClick={() => setOrientation((axis) => (axis === "vertical" ? "horizontal" : "vertical"))}>
          Change orientation
        </Button>
        <Button onClick={() => setMounted((value) => !value)}>{mounted ? "Remove region" : "Restore region"}</Button>
        <Button onClick={() => setConnected(scrollRef.current !== null)}>Check scroll reference</Button>
      </div>
      {connected === undefined ? null : <output>{connected ? "Attached" : "Detached"}</output>}
      {mounted && (
        <PanRegion
          label="Fixed-size gallery"
          orientation={orientation}
          scrollRef={scrollRef}
          style={{ inlineSize: "min(100%, 360px)", blockSize: 170, boxSizing: "content-box", scrollbarWidth: "none" }}
        >
          <Panels />
        </PanRegion>
      )}
    </div>
  );
}

const meta = {
  title: "Navigation/PanRegion",
  component: PanRegion,
  args: { label: "Photo gallery", orientation: "horizontal" },
} satisfies Meta<typeof PanRegion>;

export default meta;
type Story = StoryObj<typeof meta>;

function HorizontalGallery(args: PanRegionProps) {
  return (
    <PanRegion {...args} style={{ inlineSize: "min(100%, 640px)", ...args.style }}>
      <Panels />
    </PanRegion>
  );
}

export const Horizontal: Story = {
  args: { style: { scrollBehavior: "smooth" } },
  render: HorizontalGallery,
  play: async ({ canvas, userEvent }) => {
    const gallery = canvas.getByRole("region", { name: "Photo gallery" });
    const viewport = gallery.getBoundingClientRect();
    const first = canvas.getByRole("heading", { name: "Recent" });
    const last = canvas.getByRole("heading", { name: "Favorites" });
    const start = first.getBoundingClientRect().left - viewport.left;
    await userEvent.tab();
    await expect(gallery).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(gallery.scrollLeft).toBe(gallery.scrollWidth - gallery.clientWidth);
    expect(viewport.right - last.getBoundingClientRect().right).toBeCloseTo(start);
    await userEvent.keyboard("{Home}");
    expect(gallery.scrollLeft).toBe(0);
    expect(fireEvent.keyDown(gallery, { key: "ArrowRight", altKey: true })).toBe(true);
    expect(fireEvent.keyDown(gallery, { key: "End", ctrlKey: true })).toBe(true);
    expect(gallery.scrollLeft).toBe(0);
    first.addEventListener("wheel", (event) => event.preventDefault(), { once: true });
    fireEvent.wheel(first, { deltaY: 120 });
    expect(gallery.scrollLeft).toBe(0);
    fireEvent.wheel(canvas.getByText("Recently added photos and videos"), { deltaY: 120 });
    expect(gallery.scrollLeft).toBe(0);
    fireEvent.wheel(canvas.getByText("Recently created albums"), { deltaY: 120 });
    expect(gallery.scrollLeft).toBe(0);
    fireEvent.wheel(gallery, { deltaY: 120, ctrlKey: true });
    expect(gallery.scrollLeft).toBe(0);
    fireEvent.wheel(gallery, { deltaY: 120 });
    expect(gallery.scrollLeft).toBe(120);
  },
};

export const RightToLeft: Story = {
  args: { dir: "rtl" },
  render: HorizontalGallery,
  play: async ({ canvas, userEvent }) => {
    const gallery = canvas.getByRole("region", { name: "Photo gallery" });
    await userEvent.tab();
    await expect(gallery).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(gallery.scrollLeft).toBe(-60);
    await userEvent.keyboard("{ArrowRight}");
    expect(gallery.scrollLeft).toBe(0);
    fireEvent.wheel(gallery, { deltaY: 120 });
    expect(gallery.scrollLeft).toBe(-120);
    await userEvent.keyboard("{End}");
    expect(gallery.scrollLeft).toBe(gallery.clientWidth - gallery.scrollWidth);
  },
};

export const ResizeInsideScrollableFrame: Story = {
  render: () => <ResizableFrame />,
  play: async ({ canvas, userEvent }) => {
    const frame = canvas.getByRole("region", { name: "Gallery frame" });
    const gallery = canvas.getByRole("region", { name: "Photo gallery" });
    const places = canvas.getByRole("heading", { name: "Places" });
    const panel = places.closest("[data-metro-anchor]");
    if (!panel) throw new Error("Places panel is missing its anchor");
    frame.scrollTop = panel.getBoundingClientRect().top - frame.getBoundingClientRect().top;
    fireEvent.scroll(frame);
    await userEvent.click(canvas.getByRole("button", { name: "Change frame size" }));
    await waitFor(() => expect(gallery).toHaveAttribute("tabindex", "0"));
    await waitFor(() => {
      const viewport = gallery.getBoundingClientRect();
      const bounds = panel.getBoundingClientRect();
      expect(bounds.left).toBeGreaterThanOrEqual(viewport.left);
      expect(bounds.right).toBeLessThanOrEqual(viewport.right);
      expect(gallery.scrollLeft).toBeGreaterThan(0);
    });
  },
};

export const FocusDuringSameAxisResize: Story = {
  render: () => (
    <section
      aria-label="Gallery frame"
      style={{
        container: "metro / inline-size",
        inlineSize: 1024,
        blockSize: 240,
        overflowY: "auto",
        overflowAnchor: "none",
      }}
    >
      <PanRegion label="Photo gallery">
        <div style={{ minBlockSize: "max(80px, calc(1100px - 100cqi))" }}>Recently added photos</div>
        <div>
          <Button>Browse albums</Button>
        </div>
      </PanRegion>
    </section>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByRole("region", { name: "Gallery frame" });
    const albums = canvas.getByRole("button", { name: "Browse albums" });
    albums.focus();
    const isVisible = (): boolean => albums.getBoundingClientRect().bottom <= frame.getBoundingClientRect().bottom;
    expect(isVisible()).toBe(true);

    frame.style.inlineSize = "320px";
    await waitFor(() => expect(isVisible()).toBe(true));
    await expect(albums).toHaveFocus();
    expect(frame.scrollTop).toBeGreaterThan(0);

    // A resize should not pull the user back to a focused control they have scrolled past.
    frame.scrollTop = 0;
    fireEvent.scroll(frame);
    frame.style.inlineSize = "640px";
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    expect(isVisible()).toBe(false);
    expect(frame.scrollTop).toBe(0);
  },
};

export const PreservesPannedPositionDuringAxisChange: Story = {
  render: () => <ResizableFrame initialWide />,
  play: async ({ canvas }) => {
    const frame = canvas.getByRole("region", { name: "Gallery frame" });
    const gallery = canvas.getByRole("region", { name: "Photo gallery" });
    const notes = canvas.getByRole("region", { name: "Recent media notes" });
    const favorites = canvas.getByRole("heading", { name: "Favorites" });
    await waitFor(() => expect(gallery).toHaveAttribute("tabindex", "0"));
    notes.focus();
    gallery.scrollLeft = gallery.scrollWidth;
    fireEvent.scroll(gallery);
    expect(notes.getBoundingClientRect().right).toBeLessThan(gallery.getBoundingClientRect().left);

    frame.style.inlineSize = "320px";
    await waitFor(() => expect(gallery).not.toHaveAttribute("tabindex"));
    await waitFor(() => {
      const viewport = frame.getBoundingClientRect();
      const heading = favorites.getBoundingClientRect();
      expect(heading.top).toBeGreaterThanOrEqual(viewport.top);
      expect(heading.bottom).toBeLessThanOrEqual(viewport.bottom);
    });
  },
};

export const ChangeOrientation: Story = {
  render: () => <FixedSizeRegion />,
  play: async ({ canvas, userEvent }) => {
    const gallery = canvas.getByRole("region", { name: "Fixed-size gallery" });
    await expect(gallery).not.toHaveAttribute("tabindex");
    await userEvent.click(canvas.getByRole("button", { name: "Change orientation" }));
    await waitFor(() => expect(gallery).toHaveAttribute("tabindex", "0"));
    gallery.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(gallery.scrollLeft).toBe(60);
  },
};

export const ScrollReference: Story = {
  render: () => <FixedSizeRegion />,
  play: async ({ canvas, userEvent }) => {
    const check = canvas.getByRole("button", { name: "Check scroll reference" });
    await userEvent.click(check);
    await expect(canvas.getByRole("status")).toHaveTextContent("Attached");
    await userEvent.click(canvas.getByRole("button", { name: "Remove region" }));
    await userEvent.click(check);
    await expect(canvas.getByRole("status")).toHaveTextContent("Detached");
  },
};
