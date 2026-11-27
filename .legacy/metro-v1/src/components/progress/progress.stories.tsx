import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { useTask } from "../../hooks/use-task.js";
import { Button } from "../button/button.js";
import { Notice } from "../notice/notice.js";
import { Progress } from "./progress.js";

const meta = {
  title: "Patterns/Progress",
  component: Progress,
  args: { label: "Syncing collection", value: 40, max: 100, blocking: false },
  argTypes: { value: { control: { type: "range", min: 0, max: 100 } } },
} satisfies Meta<typeof Progress>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Determinate: Story = {};

export const Indeterminate: Story = { args: { value: null } };

export const BlockingRing: Story = { args: { value: null, blocking: true } };

export const Cancelable: Story = {
  args: { cancel: { label: "Cancel sync", onCancel: fn() } },
};

/** `useTask` delays the indicator, reports progress and resolves to a distinct outcome. */
export const WithUseTask: Story = {
  render: function Render() {
    const task = useTask<string>(0);
    const { state } = task;
    return (
      <div style={{ display: "grid", gap: 20, justifyItems: "start" }}>
        <Button
          variant="primary"
          disabled={state.status === "running"}
          onClick={() =>
            void task.run(async ({ signal, report }) => {
              for (let value = 25; value <= 100; value += 25) {
                await new Promise((resolve) => setTimeout(resolve, 80));
                signal.throwIfAborted();
                report(value);
              }
              return "Collection synced.";
            })
          }
        >
          Sync collection
        </Button>
        {state.status === "running" && (
          <Progress label="Syncing collection" value={state.value} cancel={{ label: "Cancel sync", onCancel: task.cancel }} />
        )}
        {state.status === "success" && <Notice kind="success">{state.result}</Notice>}
        {state.status === "canceled" && <Notice>Sync canceled.</Notice>}
      </div>
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sync collection" }));
    await expect(await canvas.findByRole("progressbar", { name: "Syncing collection" })).toBeVisible();
    await waitFor(() => expect(canvas.getByText("Collection synced.")).toBeVisible(), { timeout: 3000 });
  },
};
