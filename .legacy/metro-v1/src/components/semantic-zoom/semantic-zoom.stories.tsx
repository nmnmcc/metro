import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Text } from "../text/text.js";
import { SemanticZoom } from "./semantic-zoom.js";

const months = [
  { id: "2026-10", label: "October 2026", photos: ["Pacific Coast", "Golden Meadow", "Blue Hour"] },
  { id: "2026-07", label: "July 2026", photos: ["Alpine Lake"] },
  { id: "2026-01", label: "January 2026", photos: ["First Snow"] },
  { id: "2025-10", label: "October 2025", photos: ["River Walk"] },
];

const meta = {
  title: "Navigation/SemanticZoom",
  component: SemanticZoom,
  args: {
    label: "Photo groups",
    showOverviewLabel: "Show groups",
    showItemsLabel: "Show photos",
    groups: months.map(({ id, label, photos }) => ({
      id,
      label,
      summary: <Text roleStyle="supporting">{`${photos.length} photos`}</Text>,
    })),
    children: (
      <div style={{ display: "grid", gap: 40 }}>
        {months.map(({ id, label, photos }) => (
          <section key={id} data-metro-anchor={id}>
            <Text as="h2" roleStyle="section-title" tabIndex={-1}>
              {label}
            </Text>
            <ul>
              {photos.map((photo) => (
                <li key={photo}>
                  <a href={`#${photo}`}>{photo}</a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    ),
  },
  parameters: { controls: { exclude: ["children", "groups"] } },
} satisfies Meta<typeof SemanticZoom>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show groups" }));
    const january = await canvas.findByRole("button", { name: /January 2026/ });
    await userEvent.click(january);
    await waitFor(() => expect(canvas.getByRole("heading", { name: "January 2026" })).toHaveFocus());
  },
};
