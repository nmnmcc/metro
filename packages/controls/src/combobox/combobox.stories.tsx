import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";
import { Combobox } from "./combobox.js";

const cities = ["Seattle", "Seoul", "Sendai", "Seville", "Sevastopol", "Shanghai", "Singapore", "Stockholm"];
const match = (text: string): string[] =>
  text.trim() ? cities.filter((city) => city.toLowerCase().startsWith(text.trim().toLowerCase())) : [];

const meta = {
  title: "Controls/Text input/Combobox",
  component: Combobox,
  args: {
    label: "City",
    suggestions: [],
    onQueryChange: fn(),
    onSuggestionSelect: fn(),
    onQuerySubmit: fn(),
  },
  parameters: { layout: "padded" },
  render: function Render(args) {
    const [suggestions, setSuggestions] = useState<string[]>([]);
    return (
      <div style={{ maxInlineSize: "22rem", minBlockSize: "22rem" }}>
        <Combobox
          {...args}
          suggestions={suggestions}
          onQueryChange={(text, reason) => {
            args.onQueryChange?.(text, reason);
            if (reason === "input") setSuggestions(match(text));
          }}
        />
      </div>
    );
  },
} satisfies Meta<typeof Combobox<string>>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Suggestions follow the typed text; the arrow keys move through them and Enter selects one. */
export const Default: Story = {
  play: async ({ args, canvas, userEvent, step }) => {
    const input = canvas.getByRole("combobox", { name: "City" });
    await step("Typing shows the suggestions", async () => {
      await userEvent.type(input, "se");
      await expect(args.onQueryChange).toHaveBeenLastCalledWith("se", "input");
      const list = await canvas.findByRole("listbox", { name: "Suggestions" });
      await waitFor(() => expect(list).toBeVisible());
      await expect(canvas.getAllByRole("option")).toHaveLength(5);
      await expect(input).toHaveAttribute("aria-expanded", "true");
    });
    await step("Arrow down highlights, Enter selects and submits", async () => {
      await userEvent.keyboard("{ArrowDown}{ArrowDown}");
      await waitFor(() => expect(canvas.getByRole("option", { name: "Seoul" })).toHaveAttribute("data-highlighted"));
      await userEvent.keyboard("{Enter}");
      await expect(args.onSuggestionSelect).toHaveBeenCalledWith("Seoul");
      await expect(args.onQuerySubmit).toHaveBeenLastCalledWith("Seoul", "Seoul");
      await expect(input).toHaveValue("Seoul");
      await expect(args.onQueryChange).toHaveBeenLastCalledWith("Seoul", "suggestion");
    });
  },
};

/** Enter on the typed text submits it without a suggestion. */
export const SubmitText: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "City" });
    await userEvent.type(input, "Sea{Enter}");
    await expect(args.onQuerySubmit).toHaveBeenLastCalledWith("Sea", null);
    await expect(args.onSuggestionSelect).not.toHaveBeenCalled();
  },
};

/** A click on a suggestion selects it. */
export const PointerSelect: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "City" }), "st");
    const option = await canvas.findByRole("option", { name: "Stockholm" });
    await waitFor(() => expect(option).toBeVisible());
    await userEvent.click(option);
    await expect(args.onSuggestionSelect).toHaveBeenCalledWith("Stockholm");
  },
};

/** Suggestions can come from a promise: a loading row shows until it settles. */
export const Async: Story = {
  render: function Render(args) {
    const [suggestions, setSuggestions] = useState<Promise<readonly string[]> | readonly string[]>([]);
    const [release, setRelease] = useState<(() => void) | null>(null);
    return (
      <div style={{ maxInlineSize: "22rem", minBlockSize: "22rem" }}>
        <Combobox
          {...args}
          suggestions={suggestions}
          onQueryChange={(text, reason) => {
            if (reason !== "input") return;
            setSuggestions(
              new Promise((resolve) => {
                setRelease(() => () => resolve(match(text)));
              }),
            );
          }}
        />
        <button type="button" onClick={() => release?.()}>
          Deliver results
        </button>
      </div>
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "City" }), "s");
    await waitFor(() => expect(canvas.getByRole("progressbar", { name: "Loading suggestions" })).toBeVisible());
    canvas.getByRole("button", { name: "Deliver results" }).click();
    await waitFor(() => expect(canvas.getAllByRole("option")).toHaveLength(8));
    await expect(canvas.queryByRole("progressbar")).toBeNull();
  },
};

/** A submit glyph button at the inline end. */
export const WithSubmitIcon: Story = {
  args: { submitIcon: "search", submitLabel: "Find city" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "City" }), "Oslo");
    await userEvent.click(canvas.getByRole("button", { name: "Find city" }));
    await expect(args.onQuerySubmit).toHaveBeenLastCalledWith("Oslo", null);
  },
};

export const Phone: Story = { parameters: { platform: "phone" } };

export const SelectMatchingText: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "City" });
    await userEvent.type(input, "Seattle{ArrowDown}{Enter}");
    await expect(args.onSuggestionSelect).toHaveBeenLastCalledWith("Seattle");
    await expect(args.onQuerySubmit).toHaveBeenLastCalledWith("Seattle", "Seattle");
  },
};
