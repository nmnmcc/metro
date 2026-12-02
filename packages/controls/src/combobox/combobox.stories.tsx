import type { Meta, StoryObj } from "@storybook/react-vite";
import { createAgent } from "@ui-sdk/react/agent";
import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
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
    await expect(input).toHaveAttribute("aria-expanded", "false");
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
      const option = canvas.getByRole("option", { name: "Seoul" });
      await waitFor(() => expect(input).toHaveAttribute("aria-activedescendant", option.id));
      await expect(input).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect(args.onSuggestionSelect).toHaveBeenCalledWith("Seoul");
      await expect(args.onQuerySubmit).toHaveBeenLastCalledWith("Seoul", "Seoul");
      await expect(input).toHaveValue("Seoul");
      await expect(args.onQueryChange).toHaveBeenLastCalledWith("Seoul", "suggestion");
    });
    await step("Dismissal keeps the query and accepts a new one", async () => {
      await userEvent.clear(input);
      await userEvent.type(input, "s{ArrowDown}{Escape}");
      await expect(input).toHaveFocus();
      await expect(input).toHaveValue("s");
      await expect(input).toHaveAttribute("aria-expanded", "false");
      await expect(input).not.toHaveAttribute("aria-activedescendant");
      await userEvent.keyboard("t");
      await waitFor(() => expect(canvas.getByRole("option", { name: "Stockholm" })).toBeVisible());
      await expect(canvas.getAllByRole("option")).toHaveLength(1);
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

export const LocalizedSuggestion: Story = {
  args: { suggestions: ["İstanbul"] },
  render: (args) => (
    <div style={{ inlineSize: "10rem", minBlockSize: "10rem" }}>
      <Combobox {...args} />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "City" });
    await userEvent.type(input, "sta");
    const option = await canvas.findByRole("option", { name: "İstanbul" });
    await expect(option).toHaveTextContent("İstanbul");
    const highlighted = canvas.getByText("sta", { exact: true });
    await expect(getComputedStyle(highlighted).display).toBe("inline");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(input).toHaveValue("İstanbul");
  },
};

export const AboveField: Story = {
  args: { suggestions: ["Seattle", "Seoul"] },
  parameters: { layout: "fullscreen" },
  render: (args) => (
    <div style={{ position: "fixed", insetBlockEnd: "0.5rem", insetInlineStart: "1rem", inlineSize: "12rem" }}>
      <Combobox {...args} />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "City" }), "se");
    const list = await canvas.findByRole("listbox", { name: "Suggestions" });
    await waitFor(() => expect(list.closest("[data-side]")).toHaveAttribute("data-side", "top"));
    await expect(getComputedStyle(list).borderBlockEndWidth).toBe("0px");
    await expect(getComputedStyle(list).borderBlockStartWidth).toBe("2px");
  },
};

/** Suggestions can come from a promise: a loading row shows until it settles. */
export const Async: Story = {
  render: function Render(args) {
    const [suggestions, setSuggestions] = useState<Promise<readonly string[]> | readonly string[]>([]);
    const [release, setRelease] = useState<(() => void) | null>(null);
    return (
      <div className="sb-metro-stack" style={{ maxInlineSize: "22rem", minBlockSize: "22rem" }}>
        <Button
          style={{ justifySelf: "start" }}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => release?.()}
        >
          Deliver results
        </Button>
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

/** A submit icon button at the inline end. */
export const WithSubmitIcon: Story = {
  args: { submitIcon: "search", submitLabel: "Find city" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("combobox", { name: "City" }), "Oslo");
    const submit = canvas.getByRole("button", { name: "Find city" });
    await userEvent.click(submit);
    await expect(args.onQuerySubmit).toHaveBeenLastCalledWith("Oslo", null);
    await userEvent.tab();
    await expect(submit).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onQuerySubmit).toHaveBeenCalledTimes(2);
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "City" });
    await userEvent.type(input, "st");
    const list = await canvas.findByRole("listbox", { name: "Suggestions" });
    const field = input.closest(".metro-text-field-frame");
    if (!field) throw new Error("Combobox field frame missing");
    await waitFor(async () => {
      const fieldBounds = field.getBoundingClientRect();
      const listBounds = list.getBoundingClientRect();
      await expect(listBounds.width).toBeCloseTo(fieldBounds.width, 0);
      await expect(listBounds.left).toBeCloseTo(fieldBounds.left, 0);
    });
    await userEvent.click(canvas.getByRole("option", { name: "Stockholm" }));
    await expect(input).toHaveValue("Stockholm");
    await expect(input).toHaveFocus();
  },
};

export const SelectMatchingText: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "City" });
    await userEvent.type(input, "Seattle{ArrowDown}{Enter}");
    await expect(args.onSuggestionSelect).toHaveBeenLastCalledWith("Seattle");
    await expect(args.onQuerySubmit).toHaveBeenLastCalledWith("Seattle", "Seattle");
  },
};

export const RefreshingSuggestions: Story = {
  render: function Render(args) {
    const [suggestions, setSuggestions] = useState<readonly string[] | Promise<readonly string[]>>([]);
    const [requests, setRequests] = useState<ReadonlyMap<string, () => void>>(() => new Map());
    return (
      <div className="sb-metro-stack" style={{ maxInlineSize: "22rem", minBlockSize: "25rem" }}>
        <div className="sb-metro-actions">
          <Button onPointerDown={(event) => event.preventDefault()} onClick={() => requests.get("sea")?.()}>
            Deliver Sea results
          </Button>
          <Button onPointerDown={(event) => event.preventDefault()} onClick={() => requests.get("se")?.()}>
            Deliver Se results
          </Button>
        </div>
        <Combobox
          {...args}
          suggestions={suggestions}
          onQueryChange={(text, reason) => {
            if (reason !== "input") return;
            if (text.length <= 1) {
              setSuggestions(match(text));
              return;
            }
            setSuggestions(
              new Promise((resolve) => {
                setRequests((pending) => new Map(pending).set(text, () => resolve(match(text))));
              }),
            );
          }}
        />
      </div>
    );
  },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "City" });
    await userEvent.type(input, "s");
    await waitFor(() => expect(canvas.getAllByRole("option")).toHaveLength(8));

    await userEvent.keyboard("ea");
    await expect(input).toHaveValue("sea");
    await waitFor(() => expect(canvas.getByRole("progressbar", { name: "Loading suggestions" })).toBeVisible());
    await expect(canvas.getAllByRole("option")).toHaveLength(8);

    // Requests can be completed while the suggestions remain open and the input keeps focus.
    const deliver = canvas.getByRole("button", { name: "Deliver Sea results" });
    const { left, top, width, height } = deliver.getBoundingClientRect();
    await expect(deliver.contains(document.elementFromPoint(left + width / 2, top + height / 2))).toBe(true);
    await userEvent.click(deliver);
    await expect(input).toHaveFocus();
    await waitFor(() => expect(canvas.getAllByRole("option")).toHaveLength(1));
    canvas.getByRole("button", { name: "Deliver Se results" }).click();
    await expect(canvas.getByRole("option", { name: "Seattle" })).toBeVisible();
    await waitFor(() => expect(canvas.queryByRole("progressbar")).toBeNull());
    await expect(canvas.getAllByRole("option")).toHaveLength(1);
  },
};

const agent = createAgent();

export const NativeForm: Story = {
  render: function Render() {
    const [submitted, setSubmitted] = useState("");
    return (
      <form
        className="sb-metro-stack"
        onSubmit={(event) => {
          event.preventDefault();
          const city = new FormData(event.currentTarget).get("city");
          setSubmitted(typeof city === "string" ? city : "");
        }}
        aria-label="City preferences"
      >
        <Combobox name="city" label="City" defaultValue="Seattle" suggestions={cities} required />
        <div className="sb-metro-actions">
          <Button type="submit">Save city</Button>
          <Button type="reset">Reset city</Button>
        </div>
        <output aria-label="Saved city">{submitted}</output>
      </form>
    );
  },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "City" });
    const result = canvas.getByRole("status", { name: "Saved city" });
    const form = canvas.getByRole<HTMLFormElement>("form", { name: "City preferences" });
    await expect(input).toHaveValue("Seattle");
    await userEvent.clear(input);
    await expect(input).toBeInvalid();
    await userEvent.type(input, "Oslo{Enter}");
    await expect(result).toHaveTextContent("Oslo");
    await userEvent.click(canvas.getByRole("button", { name: "Reset city" }));
    await waitFor(() => expect(input).toHaveValue("Seattle"));

    const control = agent.snapshot().find((entry) => !entry.offPage && entry.label === "City");
    await expect(control?.component).toBe("autocomplete");
    await expect(control?.actions).toContain("setValue");
    const action = await agent.act({ steps: [{ ref: "City", action: "setValue", args: ["Sendai"] }] });
    await expect(action.ok, action.error?.message).toBe(true);
    await expect(new FormData(form).get("city")).toBe("Sendai");
  },
};
