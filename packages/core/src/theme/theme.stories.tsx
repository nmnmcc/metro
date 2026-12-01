import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect } from "storybook/test";

import { MetroProvider } from "../provider/metro-provider.js";
import { MetroPortal } from "../provider/portal.js";
import { accentColors, accentNames } from "./accents.js";

const meta = {
  title: "Core/Theme",
  component: MetroProvider,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "`MetroProvider` sets the system, light, or dark theme and the accent, device layout, and writing direction. Fills keep the exact Metro accent color. Text on or beside them uses colors with at least 4.5:1 contrast.",
      },
    },
  },
} satisfies Meta<typeof MetroProvider>;

export default meta;
type Story = StoryObj<typeof meta>;

const swatches = (
  <ul
    style={{
      display: "grid",
      gridTemplateColumns: "repeat(auto-fill, minmax(9rem, 1fr))",
      gap: 10,
      padding: 0,
      margin: 0,
    }}
  >
    {accentNames.map((name) => (
      <li key={name} style={{ listStyle: "none" }}>
        <MetroProvider accent={name} style={{ minBlockSize: 0, background: "transparent" }}>
          <div
            style={{
              background: "var(--metro-accent)",
              color: "var(--metro-on-accent)",
              padding: 10,
              blockSize: "6rem",
              display: "flex",
              alignItems: "end",
            }}
          >
            <span className="metro-type--caption">{name}</span>
          </div>
        </MetroProvider>
      </li>
    ))}
  </ul>
);

export const Accents: Story = { render: () => swatches };

export const TypeRamp: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 20 }}>
      {(["header", "subheader", "title", "subtitle", "body", "caption"] as const).map((style) => (
        <p key={style} className={`metro-type--${style}`} style={{ margin: 0 }}>
          {style} · 太平洋海岸 · ساحل المحيط
        </p>
      ))}
    </div>
  ),
};

/** Without Segoe UI, Open Sans is self-hosted as the substitute, including the Light weight used by headers. */
export const FontFallback: Story = {
  ...TypeRamp,
  play: async () => {
    const light = await document.fonts.load('300 56px "Open Sans Variable"');
    const regular = await document.fonts.load('400 16px "Open Sans Variable"');
    await expect(light.length).toBeGreaterThan(0);
    await expect(regular.length).toBeGreaterThan(0);
  },
};

export const PhoneTypeRamp: Story = { ...TypeRamp, parameters: { platform: "phone" } };

function NestedThemeDemo(): ReactElement {
  const [phone, setPhone] = useState(false);
  return (
    <MetroProvider
      data-testid="system-provider"
      dir="rtl"
      theme="system"
      platform="phone"
      accent="cobalt"
      style={{ inlineSize: "min(100%, 24rem)", minBlockSize: 0 }}
    >
      <h2 className="metro-type--header">Phone canvas</h2>
      <button type="button" className="metro-target" onClick={() => setPhone((current) => !current)}>
        Switch nested theme
      </button>
      <MetroProvider
        data-testid="nested-provider"
        theme={phone ? "dark" : "light"}
        platform={phone ? "phone" : "desktop"}
        dir={phone ? "rtl" : "ltr"}
        accent={phone ? "emerald" : "crimson"}
        style={{ minBlockSize: 0 }}
      >
        <h2 className="metro-type--header">Nested canvas</h2>
        <MetroProvider data-testid="inherited-provider" style={{ minBlockSize: 0 }}>
          Inherited theme
        </MetroProvider>
        <label>
          Draft <input />
        </label>
        <MetroPortal>
          <p className="metro-type--header">Portaled content</p>
        </MetroPortal>
      </MetroProvider>
    </MetroProvider>
  );
}

function fontSize(element: HTMLElement): number {
  return Number(getComputedStyle(element).fontSize.replace(/px$/u, ""));
}

/** A nested provider keeps its own metrics and its portals follow the active environment. */
export const NestedTheme: Story = {
  render: () => <NestedThemeDemo />,
  play: async ({ canvas, userEvent }) => {
    const system = canvas.getByTestId("system-provider");
    const app = canvas.getByTestId("nested-provider");
    const title = canvas.getByRole("heading", { name: "Nested canvas" });
    const portal = canvas.getByText("Portaled content");
    const draft = canvas.getByRole("textbox", { name: "Draft" });
    const token = (name: string): string => getComputedStyle(portal).getPropertyValue(name).trim();
    const rootFontSize = fontSize(document.documentElement);
    const forcedColors = matchMedia("(forced-colors: active)").matches;
    const inherited = canvas.getByTestId("inherited-provider");
    const systemDark = matchMedia("(prefers-color-scheme: dark)").matches;

    await expect(system).toHaveAttribute("data-metro-theme", systemDark ? "dark" : "light");
    if (!forcedColors) {
      await expect(getComputedStyle(system).backgroundColor).toBe(systemDark ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)");
    }
    await expect(app).toHaveAttribute("data-metro-platform", "desktop");
    await expect(fontSize(title)).toBe(3.5 * rootFontSize);
    await expect(fontSize(portal)).toBe(fontSize(title));
    await expect(token("--metro-wp")).toBe("1px");
    await expect(token("--metro-accent")).toBe(forcedColors ? "Highlight" : accentColors.crimson);
    await expect(inherited).toHaveAttribute("data-metro-theme", "light");
    await expect(getComputedStyle(portal).colorScheme).toBe("light");
    if (!forcedColors) await expect(getComputedStyle(app).backgroundColor).toBe("rgb(255, 255, 255)");
    await expect(getComputedStyle(portal).direction).toBe("ltr");

    await userEvent.type(draft, "Keep this text");
    await userEvent.click(canvas.getByRole("button", { name: "Switch nested theme" }));
    await expect(app).toHaveAttribute("data-metro-platform", "phone");
    await expect(app).toHaveAttribute("data-metro-theme", "dark");
    await expect(fontSize(title)).toBeCloseTo((72 * app.clientWidth) / 480, 0);
    await expect(fontSize(portal)).toBe(fontSize(title));
    await expect(token("--metro-accent")).toBe(forcedColors ? "Highlight" : accentColors.emerald);
    await expect(inherited).toHaveAttribute("data-metro-theme", "dark");
    await expect(getComputedStyle(portal).colorScheme).toBe("dark");
    if (!forcedColors) {
      await expect(getComputedStyle(app).backgroundColor).toBe("rgb(0, 0, 0)");
      await expect(getComputedStyle(inherited).backgroundColor).toBe("rgb(29, 29, 29)");
    }
    await expect(getComputedStyle(portal).direction).toBe("rtl");
    await expect(draft).toHaveValue("Keep this text");
  },
};

/**
 * `.metro-theme--dark`, `.metro-theme--light` and `.metro-on-media` switch the theme for a subtree without a nested
 * provider. Use them for text and controls laid over a photo. Portaled overlays still follow the provider.
 */
export const SubtreeTheme: Story = {
  render: () => (
    <MetroProvider theme="light" style={{ minBlockSize: 0 }}>
      <div className="metro-theme--dark" data-testid="dark" style={{ background: "var(--metro-canvas)", padding: 20 }}>
        <p className="metro-type--subtitle">Dark section</p>
      </div>
      <div className="metro-on-media" data-testid="media" style={{ backgroundColor: "#3a6e8f", padding: 20 }}>
        <p className="metro-on-media--scrim metro-type--subtitle" data-testid="scrim" style={{ padding: 10 }}>
          Over a photo
        </p>
      </div>
    </MetroProvider>
  ),
  play: async ({ canvas }) => {
    if (matchMedia("(forced-colors: active)").matches) return;
    const dark = canvas.getByTestId("dark");
    const media = canvas.getByTestId("media");
    await expect(getComputedStyle(dark).colorScheme).toBe("dark");
    await expect(getComputedStyle(dark).color).toBe("rgb(255, 255, 255)");
    await expect(getComputedStyle(dark).backgroundColor).toBe("rgb(29, 29, 29)");
    await expect(getComputedStyle(media).color).toBe("rgb(255, 255, 255)");
    await expect(getComputedStyle(canvas.getByTestId("scrim")).backgroundColor).toBe("rgba(0, 0, 0, 0.4)");
  },
};
