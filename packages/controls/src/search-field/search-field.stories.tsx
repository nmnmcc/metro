import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import type { ComponentProps, ReactElement } from "react";
import { expect, fireEvent, fn, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
import { storyPicture } from "../field/story-image.js";
import { SearchField } from "./search-field.js";
import type { SearchResultSuggestion, SearchSuggestion } from "./search-field.js";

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

function SearchWithSuggestions(args: ComponentProps<typeof SearchField>): ReactElement {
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
}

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
  render: SearchWithSuggestions,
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
    await step("Escape restores the query, and the list can be opened again immediately", async () => {
      await userEvent.clear(input);
      await userEvent.type(input, "Jazz{ArrowDown}");
      await waitFor(() => expect(input).toHaveValue("Jazz albums"));
      await userEvent.keyboard("{Escape}");
      await expect(input).toHaveValue("Jazz");
      await expect(input).toHaveFocus();
      await expect(input).toHaveAttribute("aria-expanded", "false");
      await userEvent.keyboard("{ArrowDown}");
      await waitFor(() => expect(input).toHaveAttribute("aria-expanded", "true"));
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

/** The search button submits the keyboard preview that was visible before the pointer press. */
export const SubmitPreview: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "Search music" });
    const button = canvas.getByRole("button", { name: "Search" });
    await userEvent.type(input, "Blue{ArrowDown}");
    await waitFor(() => expect(input).toHaveValue("Blue albums"));
    await fireEvent.pointerDown(button, { button: 0, pointerType: "mouse", isPrimary: true });
    await expect(input).toHaveValue("Blue albums");
    await expect(input).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(button);
    await expect(args.onQuerySubmit).toHaveBeenCalledTimes(1);
    await expect(args.onQuerySubmit).toHaveBeenLastCalledWith("Blue albums");
    await expect(input).toHaveValue("Blue albums");
    await expect(input).toHaveAttribute("aria-expanded", "false");
    await expect(input).toHaveFocus();
  },
};

/** Press F2 to deliver the pending suggestions after a query has been submitted. */
export const DelayedSuggestions: Story = {
  render: function Render(args) {
    const [available, setAvailable] = useState(false);
    return (
      <div style={{ minBlockSize: "18rem" }}>
        <SearchField
          {...args}
          suggestions={available ? ["Blue albums"] : []}
          onKeyDown={(event) => {
            if (event.key === "F2") setAvailable((value) => !value);
          }}
        />
      </div>
    );
  },
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "Search music" });
    await userEvent.type(input, "Blue");
    await expect(input).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(canvas.getByRole("button", { name: "Search" }));
    await expect(args.onQuerySubmit).toHaveBeenLastCalledWith("Blue");
    await userEvent.keyboard("{F2}");
    await expect(input).toHaveAttribute("aria-expanded", "false");
    await expect(input).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(canvas.getByRole("option", { name: "Blue albums" })).toBeVisible());

    await userEvent.keyboard("{Escape}{F2}");
    await userEvent.clear(input);
    await userEvent.type(input, "Blue{Enter}");
    await expect(args.onQuerySubmit).toHaveBeenCalledTimes(2);
    await userEvent.keyboard("{F2}");
    await expect(input).toHaveAttribute("aria-expanded", "false");
  },
};

/** Selecting a result suggestion opens the result instead of searching. */
export const ResultSelect: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "Search music" }), "Blue");
    const result = await canvas.findByRole("option", { name: /Blue Quartet/u });
    await waitFor(() => expect(result).toBeVisible());
    await expect(result).toHaveAccessibleName("Blue Quartet Jazz · 12 albums");
    await userEvent.click(result);
    await expect(args.onResultSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "artist-1" }));
    await expect(args.onQuerySubmit).not.toHaveBeenCalled();
  },
};

const quartet: SearchResultSuggestion = {
  kind: "result",
  id: "quartet",
  text: "Blue Quartet",
  detail: "Jazz · 12 albums",
};
const band: SearchResultSuggestion = { kind: "result", id: "band", text: "Blue Band", detail: "Rock · 3 albums" };
const artists = [quartet, band];
const reorderedArtists = [band, quartet];

/** Press F2 to change result order while the user is reviewing the list. */
export const ReorderedResults: Story = {
  render: function Render(args) {
    const [reversed, setReversed] = useState(false);
    return (
      <div style={{ minBlockSize: "18rem" }}>
        <SearchField
          {...args}
          suggestions={reversed ? reorderedArtists : artists}
          onKeyDown={(event) => {
            if (event.key === "F2") setReversed((value) => !value);
          }}
        />
      </div>
    );
  },
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "Search music" });
    await userEvent.type(input, "Blue{ArrowDown}");
    await waitFor(() => expect(input).toHaveValue("Blue Quartet"));
    await userEvent.keyboard("{F2}");
    await waitFor(() => expect(canvas.getAllByRole("option")[0]).toHaveAccessibleName("Blue Band Rock · 3 albums"));
    await expect(input).toHaveValue("Blue Quartet");
    await userEvent.keyboard("{Enter}");
    await expect(args.onResultSelect).toHaveBeenCalledTimes(1);
    await expect(args.onResultSelect).toHaveBeenLastCalledWith(expect.objectContaining({ id: "quartet" }));
    await expect(args.onQuerySubmit).not.toHaveBeenCalled();
  },
};

/** Type to search: keys typed anywhere on the page go into the field. */
export const TypeToSearch: Story = {
  args: { typeToSearch: true },
  render: function Render(args) {
    const modal = useRef<HTMLDialogElement>(null);
    return (
      <div className="sb-metro-stack">
        <Button style={{ justifySelf: "start" }} onClick={() => modal.current?.showModal()}>
          Open dialog
        </Button>
        <dialog ref={modal} aria-label="Search settings">
          <form method="dialog">
            <Button type="submit">Done</Button>
          </form>
        </dialog>
        <div hidden>
          <SearchField typeToSearch aria-label="Hidden search" />
        </div>
        <SearchWithSuggestions {...args} />
      </div>
    );
  },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "Search music" });
    const trigger = canvas.getByRole("button", { name: "Open dialog" });
    await userEvent.click(trigger);
    const done = canvas.getByRole("button", { name: "Done" });
    await expect(done).toHaveFocus();
    await userEvent.keyboard("m");
    await expect(done).toHaveFocus();
    await expect(input).toHaveValue("");
    await userEvent.click(done);

    trigger.focus();
    await fireEvent.keyDown(trigger, { key: "m", isComposing: true });
    await expect(trigger).toHaveFocus();
    await expect(input).toHaveValue("");

    await userEvent.keyboard("m");
    await expect(input).toHaveFocus();
    await expect(input).toHaveValue("m");
    await expect(canvas.getByLabelText("Hidden search")).toHaveValue("");
    await waitFor(() => expect(canvas.getByRole("option", { name: "m albums" })).toBeVisible());
  },
};

/** Without a search callback, the field works with native submission and reset. */
export const NativeForm: Story = {
  render: function Render() {
    const [submitted, setSubmitted] = useState("");
    return (
      <form
        className="sb-metro-stack"
        onSubmit={(event) => {
          event.preventDefault();
          const query = new FormData(event.currentTarget).get("query");
          setSubmitted(typeof query === "string" ? query : "");
        }}
        style={{ maxInlineSize: "22rem" }}
      >
        <SearchField
          label="Search music"
          defaultValue="Miles"
          name="query"
          suggestions={["Jazz records", "Soul albums"]}
        />
        <Button type="reset" style={{ justifySelf: "start" }}>
          Reset
        </Button>
        <output aria-label="Submitted query">{submitted}</output>
      </form>
    );
  },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "Search music" });
    const output = canvas.getByRole("status", { name: "Submitted query" });
    await userEvent.clear(input);
    await userEvent.type(input, "Blue{Enter}");
    await expect(output).toHaveTextContent("Blue");
    await userEvent.clear(input);
    await userEvent.type(input, "Jazz{ArrowDown}");
    await waitFor(() => expect(input).toHaveValue("Jazz records"));
    await userEvent.click(canvas.getByRole("button", { name: "Search" }));
    await expect(output).toHaveTextContent("Jazz records");
    await userEvent.clear(input);
    await userEvent.type(input, "Soul{ArrowDown}{ArrowDown}{Enter}");
    await expect(output).toHaveTextContent("Soul albums");
    await userEvent.clear(input);
    await userEvent.type(input, "Jazz");
    await userEvent.click(await canvas.findByRole("option", { name: "Jazz records" }));
    await expect(output).toHaveTextContent("Jazz records");
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(input).toHaveValue("Miles"));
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
