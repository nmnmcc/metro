import type { Meta, StoryObj } from "@storybook/react-vite";
import { Text } from "../text/text.js";
import { Icon } from "./icon.js";
import { iconNames } from "./paths.js";

const meta = {
  title: "Foundation/Icon",
  component: Icon,
  args: { name: "share" },
  argTypes: { name: { control: "select", options: iconNames } },
  parameters: {
    docs: { description: { component: "Decorative 24×24 stroke icons. `back` and `next` mirror in RTL." } },
  },
} satisfies Meta<typeof Icon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Gallery: Story = {
  render: () => (
    <ul style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(7.5rem, 1fr))", gap: 20, padding: 0 }}>
      {iconNames.map((name) => (
        <li key={name} style={{ display: "grid", justifyItems: "center", gap: 5, listStyle: "none" }}>
          <Icon name={name} />
          <Text roleStyle="supporting">{name}</Text>
        </li>
      ))}
    </ul>
  ),
};
