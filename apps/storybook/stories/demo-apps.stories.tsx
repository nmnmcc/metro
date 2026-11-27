import type { Meta, StoryObj } from "@storybook/react-vite";
import { demoApps } from "../.storybook/demo-apps.js";

interface DemoProps {
  app: keyof typeof demoApps;
}

function Demo({ app }: DemoProps) {
  // oxlint-disable-next-line react/iframe-missing-sandbox -- The apps use same-origin storage, forms, and downloads.
  return <iframe className="sb-demo-app" src={`./demos/${app}/`} title={demoApps[app]} />;
}

const meta = {
  title: "Demo Apps",
  component: Demo,
  parameters: { layout: "fullscreen", demoApp: true, controls: { disable: true } },
  tags: ["!autodocs", "!test"],
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Todo: Story = { args: { app: "todo" } };
export const Notes: Story = { args: { app: "notes" } };
export const FieldNotes: Story = { args: { app: "blog" } };
export const Commons: Story = { args: { app: "forum" } };
