import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";
import { storyPicture } from "../field/story-image.js";
import { SearchField } from "./search-field.js";
import type { SearchSuggestion } from "./search-field.js";

const thumbnail = storyPicture(40, 40);

const suggestionsFor = (text: string): SearchSuggestion[] =>
  text.trim()
    ? [
        `${text} albums`,
        `${text} live`,
        { kind: "separator", label: "Artists" },
        { kind: "result", id: "artist-1", text: `${text} Quartet`, detail: "Jazz · 12 albums", image: thumbnail },
        { kind: "result", id: "artist-2", text: `The ${text} Band`, detail: "Rock · 3 albums", image: thumbnail },
      ]
    : [];

const meta = {
  title: "Controls/Text input/SearchField",
  component: SearchField,
  args: {
    placeholder: "Search music",
    "aria-label": "Search music",
    onQueryChange: fn(),
    onQuerySubmit: fn(),
    onResultSelect: fn(),
  },
  parameters: { layout: "padded" },
  render: function Render(args) {
    const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
    return (
      <div style={{ maxInlineSize: "22rem", minBlockSize: "24rem" }}>
        <SearchField
          {...args}
          suggestions={suggestions}
          onQueryChange={(text) => {
            args.onQueryChange?.(text);
            setSuggestions(suggestionsFor(text));
          }}
        />
      </div>
    );
  },
} satisfies Meta<typeof SearchField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Query suggestions, a labelled separator and result suggestions with image and detail. */
export const Default: Story = {
  play: async ({ args, canvas, userEvent, step }) => {
    const input = canvas.getByRole("combobox", { name: "Search music" });
    await step("Typing requests suggestions", async () => {
      await userEvent.type(input, "Blue");
      await expect(args.onQueryChange).toHaveBeenLastCalledWith("Blue");
      await waitFor(() => expect(canvas.getByRole("listbox", { name: "Search suggestions" })).toBeVisible());
      await expect(canvas.getByRole("group", { name: "Artists" })).toBeVisible();
      await expect(canvas.getAllByRole("option")).toHaveLength(4);
    });
    await step("Arrow keys write the highlighted query into the field", async () => {
      await userEvent.keyboard("{ArrowDown}");
      await waitFor(() => expect(input).toHaveValue("Blue albums"));
      await userEvent.keyboard("{Enter}");
      await expect(args.onQuerySubmit).toHaveBeenLastCalledWith("Blue albums");
    });
  },
};

/** Enter or the search button submits the typed query. */
export const Submit: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "Search music" });
    await userEvent.type(input, "Jazz{Enter}");
    await expect(args.onQuerySubmit).toHaveBeenLastCalledWith("Jazz");
    await userEvent.click(canvas.getByRole("button", { name: "Search" }));
    await expect(args.onQuerySubmit).toHaveBeenCalledTimes(2);
  },
};

/** Selecting a result suggestion opens the result instead of searching. */
export const ResultSelect: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "Search music" }), "Blue");
    const result = await canvas.findByRole("option", { name: /Blue Quartet/u });
    await waitFor(() => expect(result).toBeVisible());
    await userEvent.click(result);
    await expect(args.onResultSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "artist-1" }));
    await expect(args.onQuerySubmit).not.toHaveBeenCalled();
  },
};

/** Type to search: keys typed anywhere on the page go into the field. */
export const TypeToSearch: Story = {
  args: { typeToSearch: true },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "Search music" });
    input.blur();
    await userEvent.keyboard("m");
    await expect(input).toHaveFocus();
    await expect(input).toHaveValue("m");
  },
};

/** With history on, submitted queries come back as suggestions while the field is empty. */
export const History: Story = {
  args: { history: true, historyKey: "story" },
  play: async ({ canvas, userEvent }) => {
    localStorage.removeItem("metro-search-history:story");
    const input = canvas.getByRole("combobox", { name: "Search music" });
    await userEvent.type(input, "Blue{Enter}");
    await userEvent.clear(input);
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(canvas.getByRole("option", { name: "Blue" })).toBeVisible());
    localStorage.removeItem("metro-search-history:story");
  },
};
