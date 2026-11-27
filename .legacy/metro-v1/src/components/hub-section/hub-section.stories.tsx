import type { Meta, StoryObj } from "@storybook/react-vite";
import { ContentTile } from "../content-tile/content-tile.js";
import { Icon } from "../icon/icon.js";
import { Link } from "../link/link.js";
import { HubSection } from "./hub-section.js";

const meta = {
  title: "Navigation/HubSection",
  component: HubSection,
  args: {
    label: "Albums",
    children: (
      <div style={{ display: "flex", gap: 10 }}>
        {["Summer", "Winter"].map((title, index) => (
          <ContentTile
            key={title}
            href={`#${title}`}
            title={title}
            style={{ width: "10rem" }}
            media={<div style={{ aspectRatio: "1", background: index ? "#476a9e" : "#b5683a" }} />}
          />
        ))}
      </div>
    ),
  },
  parameters: { controls: { exclude: ["children", "headingAction", "viewAll"] } },
} satisfies Meta<typeof HubSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithHeadingLink: Story = {
  args: {
    headingAction: (
      <Link href="#albums">
        Albums
        <Icon name="next" />
      </Link>
    ),
    viewAll: (
      <Link href="#albums" aria-label="View all · Albums">
        View all
      </Link>
    ),
  },
};
