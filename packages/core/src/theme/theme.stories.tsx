import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { MetroProvider } from "../provider/metro-provider.js";
import { accentNames } from "./accents.js";

const meta = {
  title: "Core/Theme",
  component: MetroProvider,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "`MetroProvider` sets theme (light/dark), accent, platform and direction. Accent fills keep the exact Metro color; text on and beside them is adjusted to 4.5:1.",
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
