import { Button, Link, Text } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { CSSProperties, ReactNode } from "react";
import { useState } from "react";
import { expect, fireEvent, fn, waitFor } from "storybook/test";

import { Page } from "../page/page.js";
import { Hub, HubSection } from "./hub.js";

const tileStyle: CSSProperties = {
  display: "grid",
  alignContent: "end",
  padding: 10,
  color: "var(--metro-on-accent)",
  background: "var(--metro-accent)",
  textDecoration: "none",
};

const recent = ["Coast", "Park", "Hills", "Lake", "Dunes", "Harbor"];
const albumNames = ["Summer", "Winter", "Spring", "Autumn"];
const placeNames = ["Riverside", "Mountains", "Coast", "Imports"];

/** Reference layout: Recent 540 px, Albums 330 px, Places 380 px, 80 px apart. */
function Library({ onAlbums }: { onAlbums?: () => void }) {
  return (
    <Hub label="Browse photos">
      <HubSection header="Recent" value="recent" style={{ inlineSize: "min(33.75rem, 100%)" }} data-section="recent">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "20px 40px" }}>
          {recent.map((name) => (
            <a
              key={name}
              href={`#recent-${name}`}
              style={{ ...tileStyle, minBlockSize: 80 }}
              data-metro-anchor={`recent-${name}`}
            >
              {name}
            </a>
          ))}
        </div>
      </HubSection>
      <HubSection
        header="Albums"
        value="albums"
        {...(onAlbums ? { onHeaderClick: onAlbums } : {})}
        viewAll={<Link href="#albums">View all</Link>}
        style={{ inlineSize: "min(20.625rem, 100%)" }}
        data-section="albums"
      >
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 160px))", gap: 10 }}>
          {albumNames.map((name) => (
            <a
              key={name}
              href={`#album-${name}`}
              style={{ ...tileStyle, aspectRatio: "1" }}
              data-metro-anchor={`album-${name}`}
            >
              {name}
            </a>
          ))}
        </div>
      </HubSection>
      <HubSection
        header="Places"
        value="places"
        headerLink={<a href="#places">Places</a>}
        style={{ inlineSize: "min(23.75rem, 100%)" }}
        data-section="places"
      >
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          {placeNames.map((name) => (
            <a
              key={name}
              href={`#place-${name}`}
              style={{ ...tileStyle, blockSize: 185 }}
              data-metro-anchor={`place-${name}`}
              aria-label={`${name} 1 photo`}
            >
              {name}
            </a>
          ))}
        </div>
      </HubSection>
    </Hub>
  );
}

function Window({ width, children }: { width: number; children: ReactNode }) {
  return (
    <div data-window="" style={{ container: "metro / inline-size", inlineSize: width }}>
      {children}
    </div>
  );
}

function left(canvasElement: HTMLElement, selector: string): number {
  const frame = canvasElement.querySelector("[data-window]")?.getBoundingClientRect();
  const element = canvasElement.querySelector(selector)?.getBoundingClientRect();
  return Math.round((element?.left ?? Number.NaN) - (frame?.left ?? 0));
}

const meta = {
  title: "Navigation/Hub",
  component: Hub,
  args: { label: "Browse photos" },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Hub>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Wide hub at 1366 px: sections start at x = 120, 740 and 1150; the region pans sideways. */
export const Wide: Story = {
  render: () => (
    <Window width={1366}>
      <Page title="Library" axis="responsive">
        <Library />
      </Page>
    </Window>
  ),
  play: async ({ canvas, canvasElement }) => {
    expect(left(canvasElement, "[data-section=recent]")).toBe(120);
    expect(left(canvasElement, "[data-section=albums]")).toBe(740);
    expect(left(canvasElement, "[data-section=places]")).toBe(1150);
    const region = canvas.getByRole("region", { name: "Browse photos" });
    await expect(region).toHaveAttribute("tabindex", "0");
  },
};

/** Keyboard and wheel panning: End and Home on the focused region; the vertical wheel pans sideways. */
export const Panning: Story = {
  render: () => (
    <Window width={1366}>
      <Page title="Library" axis="responsive">
        <Library />
      </Page>
    </Window>
  ),
  play: async ({ canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "Browse photos" });
    const scrollEnd = region.scrollWidth - region.clientWidth;
    expect(scrollEnd).toBeGreaterThan(0);
    region.focus();
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(region.scrollLeft).toBe(scrollEnd));
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(region.scrollLeft).toBe(0));
    fireEvent.wheel(region, { deltaY: 120 });
    await waitFor(() => expect(region.scrollLeft).toBe(Math.min(120, scrollEnd)));
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(region.scrollLeft).toBe(Math.min(180, scrollEnd)));
  },
};

function InteractiveLibrary() {
  return (
    <Window width={1366}>
      <Page title="Library" axis="responsive">
        <Library onAlbums={fn()} />
      </Page>
    </Window>
  );
}

/** Interactive headers end with a chevron; Left/Right move between them. */
export const InteractiveHeaders: Story = {
  render: () => <InteractiveLibrary />,
  play: async ({ canvas, userEvent }) => {
    const albums = canvas.getByRole("button", { name: "Albums" });
    const places = canvas.getByRole("link", { name: "Places" });
    await expect(canvas.getByRole("heading", { name: "Recent", level: 2 })).toBeVisible();
    await expect(albums.querySelector(".metro-hub-section-chevron")).not.toBeNull();
    albums.focus();
    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
    await expect(albums).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(places).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(albums).toHaveFocus();
    await expect(canvas.getByRole("link", { name: "View all" })).toBeVisible();
  },
};

/** On the first or last header, an arrow toward the missing header moves to the nearest item on screen that way. */
export const EdgeHeaders: Story = {
  render: () => <InteractiveLibrary />,
  play: async ({ canvas, userEvent }) => {
    const albums = canvas.getByRole("button", { name: "Albums" });
    albums.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(document.activeElement?.closest("[data-section='recent']")).not.toBeNull();
    await expect(document.activeElement).toHaveAttribute("href");
  },
};

/** Keyboard navigation keeps the destination header visible even when the section is taller than the window. */
export const ShortWindowHeaders: Story = {
  render: () => (
    <Window width={320}>
      <Page title="Library" axis="responsive">
        <section aria-label="Short window" style={{ blockSize: 240, overflowY: "auto" }}>
          <Library onAlbums={fn()} />
        </section>
      </Page>
    </Window>
  ),
  play: async ({ canvas, userEvent }) => {
    const albums = canvas.getByRole("button", { name: "Albums" });
    const places = canvas.getByRole("link", { name: "Places" });
    const viewport = canvas.getByRole("region", { name: "Short window" });
    places.focus();
    await userEvent.keyboard("{ArrowUp}");
    await expect(albums).toHaveFocus();
    const bounds = viewport.getBoundingClientRect();
    expect(albums.getBoundingClientRect().top).toBeGreaterThanOrEqual(bounds.top);
    expect(albums.getBoundingClientRect().bottom).toBeLessThanOrEqual(bounds.bottom);
    await userEvent.keyboard("{ArrowDown}");
    await expect(places).toHaveFocus();
    expect(places.getBoundingClientRect().top).toBeGreaterThanOrEqual(bounds.top);
    expect(places.getBoundingClientRect().bottom).toBeLessThanOrEqual(bounds.bottom);
  },
};

/** Each hub's header navigation skips unavailable headings and stays in its own region. */
export const HeaderFocusScope: Story = {
  render: () => (
    <Hub label="Library" orientation="vertical">
      <HubSection header="Albums" headerLink={<a href="#albums">Albums</a>}>
        <Hub label="Album previews" orientation="vertical">
          <HubSection header="Travel" headingLevel={3} headerLink={<a href="#travel">Travel</a>}>
            <Text as="p">Recent trips</Text>
          </HubSection>
        </Hub>
      </HubSection>
      <HubSection header="Shared" headerLink={<a href="#shared">Shared</a>} style={{ display: "none" }} />
      <HubSection
        header="Favorites"
        headerLink={
          <a href="#favorites" aria-disabled="true" tabIndex={-1} onClick={(event) => event.preventDefault()}>
            Favorites
          </a>
        }
      />
      <HubSection header="Places" headerLink={<a href="#places">Places</a>}>
        <Text as="p">Recommended places</Text>
      </HubSection>
    </Hub>
  ),
  play: async ({ canvas, userEvent }) => {
    const albums = canvas.getByRole("link", { name: "Albums" });
    const places = canvas.getByRole("link", { name: "Places" });
    const travel = canvas.getByRole("link", { name: "Travel" });
    albums.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(places).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    await expect(albums).toHaveFocus();
    travel.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(travel).toHaveFocus();
  },
};

/** Right-to-left hubs advance with Left and pan from the right edge. */
export const RTLHeaders: Story = {
  render: () => <InteractiveLibrary />,
  globals: { locale: "ar" },
  play: async ({ canvas, userEvent }) => {
    const region = canvas.getByRole("region", { name: "Browse photos" });
    const albums = canvas.getByRole("button", { name: "Albums" });
    const places = canvas.getByRole("link", { name: "Places" });
    albums.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(places).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(albums).toHaveFocus();
    region.focus();
    await userEvent.keyboard("{End}");
    expect(region.scrollLeft).toBeLessThan(0);
    await userEvent.keyboard("{Home}");
    expect(region.scrollLeft).toBe(0);
  },
};

/** Narrow hub (320 px): sections stack in one column with 20 px margins and scroll down. */
export const Narrow: Story = {
  render: () => (
    <Window width={320}>
      <Page title="Library" axis="responsive">
        <Library />
      </Page>
    </Window>
  ),
  play: async ({ canvas, canvasElement }) => {
    expect(left(canvasElement, "[data-section=recent]")).toBe(20);
    expect(left(canvasElement, "[data-section=albums]")).toBe(20);
    const region = canvas.getByRole("region", { name: "Browse photos" });
    await expect(region).not.toHaveAttribute("tabindex");
    const frame = canvasElement.querySelector<HTMLElement>("[data-window]");
    expect(frame?.scrollWidth).toBe(320);
  },
};

function Resizable() {
  const [width, setWidth] = useState(1366);
  return (
    <>
      <div className="sb-metro-actions sb-metro-gutter">
        <Button onClick={() => setWidth(320)}>Narrow window</Button>
        <Button onClick={() => setWidth(1366)}>Wide window</Button>
      </div>
      <Window width={width}>
        <Page title="Library" axis="responsive">
          <Library />
        </Page>
      </Window>
    </>
  );
}

/** When the axis changes with the window, the focused item stays in view and keeps focus. */
export const AxisChange: Story = {
  render: () => <Resizable />,
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("link", { name: "Imports 1 photo" });
    const region = canvas.getByRole("region", { name: "Browse photos" });
    tile.focus();
    // Fire a resize from the fixture without changing focus, as a real window resize would.
    fireEvent.click(canvas.getByRole("button", { name: "Narrow window" }));
    await waitFor(() => expect(region).not.toHaveAttribute("tabindex"));
    await expect(tile).toHaveFocus();
    await waitFor(() => {
      const box = tile.getBoundingClientRect();
      expect(box.top).toBeLessThan(window.innerHeight);
      expect(box.bottom).toBeGreaterThan(0);
    });
    fireEvent.click(canvas.getByRole("button", { name: "Wide window" }));
    await waitFor(() => expect(region).toHaveAttribute("tabindex", "0"));
    await expect(tile).toHaveFocus();
    await waitFor(() => {
      const box = tile.getBoundingClientRect();
      const view = region.getBoundingClientRect();
      expect(box.left).toBeGreaterThanOrEqual(view.left - 1);
      expect(box.right).toBeLessThanOrEqual(view.right + 1);
    });
  },
};

/** Phone: sections stack on the 24 px guide with 42.667 px section titles. */
export const Phone: Story = {
  parameters: { platform: "phone" },
  render: () => (
    <Page appTitle="Contoso photos" title="library" axis="responsive">
      <Library />
    </Page>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Recent", level: 2 })).toBeVisible();
    await expect(canvas.getByRole("region", { name: "Browse photos" })).not.toHaveAttribute("tabindex");
  },
};

/** A section without a link or click handler has a plain-text header. */
export const StaticSection: Story = {
  render: () => (
    <Hub label="News">
      <HubSection header="Top stories">
        <Text as="p">A static header is plain text without a chevron.</Text>
      </HubSection>
    </Hub>
  ),
  play: async ({ canvas }) => {
    const heading = canvas.getByRole("heading", { name: "Top stories" });
    await expect(heading.querySelector("button, a")).toBeNull();
  },
};

/** Arrow keys move focus to the nearest item on screen, across sections; Up from the top row reaches the header. */
export const ArrowKeys: Story = {
  render: () => (
    <Window width={1366}>
      <Page title="Library" axis="responsive">
        <Library />
      </Page>
    </Window>
  ),
  play: async ({ canvas, userEvent }) => {
    const coast = canvas.getByRole("link", { name: "Coast" });
    coast.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("link", { name: "Park" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(canvas.getByRole("link", { name: "Lake" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(["Summer", "Spring"]).toContain(document.activeElement?.textContent);
    coast.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(coast).toHaveFocus();
  },
};

/** Arrow navigation off: the arrow keys leave focus where it is. */
export const ArrowKeysOff: Story = {
  render: () => (
    <Hub label="Browse photos" arrowNavigation={false}>
      <HubSection header="Recent">
        <a href="#one">One</a> <a href="#two">Two</a>
      </HubSection>
    </Hub>
  ),
  play: async ({ canvas, userEvent }) => {
    const one = canvas.getByRole("link", { name: "One" });
    one.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(one).toHaveFocus();
  },
};

export const ArrowKeysSkipUnavailableItems: Story = {
  render: () => (
    <Hub label="Browse photos">
      <HubSection header="Recent">
        <div style={{ display: "flex", gap: 10 }}>
          <button type="button">First</button>
          <button type="button" style={{ visibility: "hidden" }}>
            Hidden
          </button>
          <button type="button" aria-disabled="true">
            Unavailable
          </button>
          <button type="button">Next</button>
        </div>
      </HubSection>
    </Hub>
  ),
  play: async ({ canvas, userEvent }) => {
    canvas.getByRole("button", { name: "First" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("button", { name: "Next" })).toHaveFocus();
  },
};

/** A header link keeps its own text. */
export const HeaderLinkText: Story = {
  render: () => (
    <Hub label="Contact">
      <HubSection header="Connected to" headerLink={<a href="#connected">Linked profiles</a>}>
        <Text as="p">Two profiles</Text>
      </HubSection>
    </Hub>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Linked profiles" })).toBeVisible();
  },
};

/** Section headers on the title row: the header baseline sits at y = 100 and items start at y = 140. */
export const TitleRowHeaders: Story = {
  render: () => (
    <Window width={1366}>
      <div className="metro-page" style={{ padding: 0 }}>
        <Hub label="Forecast" sectionHeaderAlign="title">
          <HubSection header="Hourly" data-section="hourly" style={{ inlineSize: 400 }}>
            <p data-content="" style={{ margin: 0 }}>
              Sunny all afternoon
            </p>
          </HubSection>
        </Hub>
      </div>
    </Window>
  ),
  play: ({ canvasElement }) => {
    const frame = canvasElement.querySelector("[data-window]")?.getBoundingClientRect();
    const content = canvasElement.querySelector("[data-content]")?.getBoundingClientRect();
    const header = canvasElement.querySelector(".metro-hub-section-header")?.getBoundingClientRect();
    expect(Math.round((header?.bottom ?? 0) - (frame?.top ?? 0))).toBe(140);
    expect(Math.round((content?.top ?? 0) - (frame?.top ?? 0))).toBe(140);
  },
};

export const TitleRowHeadersWrap: Story = {
  render: () => (
    <Window width={320}>
      <div className="metro-page" style={{ padding: 0 }}>
        <Hub label="Forecast" sectionHeaderAlign="title">
          <HubSection header="Forecast and weather conditions for the surrounding countryside">
            <p style={{ margin: 0 }}>Sunny all afternoon</p>
          </HubSection>
        </Hub>
      </div>
    </Window>
  ),
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const heading = canvas.getByRole("heading", { level: 2 }).getBoundingClientRect();
    expect(canvas.getByText("Sunny all afternoon").getBoundingClientRect().top).toBeGreaterThanOrEqual(heading.bottom);
  },
};
