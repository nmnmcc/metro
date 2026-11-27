import type { Meta, StoryObj } from "@storybook/react-vite";
import { ContentTile } from "./content-tile.js";

const meta = {
  title: "Foundation/ContentTile",
  component: ContentTile,
  args: {
    href: "#photo/coast",
    title: "Pacific Coast",
    description: "Oct 24, 2026",
    media: <div style={{ aspectRatio: "3 / 2", background: "linear-gradient(135deg, #2b6f8f, #8fc1a9)" }} />,
    style: { width: "15.625rem" },
  },
} satisfies Meta<typeof ContentTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const TextOnly: Story = { args: { media: undefined } };
