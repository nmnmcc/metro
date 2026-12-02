import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import type { ReactElement } from "react";
import { expect, waitFor } from "storybook/test";

import { useFadePresence } from "./hooks.js";

function FadeTarget(): ReactElement {
  const [attached, setAttached] = useState(true);
  const [open, setOpen] = useState(true);
  const target = useRef<HTMLParagraphElement>(null);
  const present = useFadePresence(target, open);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          setAttached(false);
        }}
      >
        Close and detach
      </button>
      <button type="button" onClick={() => setAttached(true)}>
        Attach
      </button>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {attached && (
        <p ref={target} hidden={!present}>
          Fade target
        </p>
      )}
    </>
  );
}

const meta = { title: "Motion/Fade Presence", component: FadeTarget } satisfies Meta<typeof FadeTarget>;
export default meta;
type Story = StoryObj<typeof meta>;

export const DetachedDuringClose: Story = {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText("Fade target")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Close and detach" }));
    await expect(canvas.queryByText("Fade target")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: /^Attach$/u }));
    await expect(canvas.getByText("Fade target")).not.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Open" }));
    await waitFor(() => expect(canvas.getByText("Fade target")).toBeVisible());
  },
};
