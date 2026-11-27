import type { Meta, StoryObj } from "@storybook/react-vite";
import { Text } from "./text.js";
import type { TextRole } from "./text.js";

const roles: readonly TextRole[] = ["page-title", "section-title", "item-title", "body", "supporting", "action"];

const meta = {
  title: "Foundation/Text",
  component: Text,
  args: { children: "Pacific Coast", roleStyle: "body", as: "span", truncate: false },
  argTypes: {
    roleStyle: { control: "select", options: roles },
    as: { control: "select", options: ["span", "p", "h1", "h2", "h3", "h4"] },
  },
} satisfies Meta<typeof Text>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const TypeRamp: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 20 }}>
      {roles.map((role) => (
        <Text key={role} as="p" roleStyle={role}>
          {role} · 太平洋海岸 · ساحل المحيط الهادئ
        </Text>
      ))}
    </div>
  ),
};

export const Truncated: Story = {
  args: {
    truncate: true,
    children: "A very long photo title that does not fit in the available space and is truncated",
    style: { maxWidth: "15rem", display: "block" },
  },
};
