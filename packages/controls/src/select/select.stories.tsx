import { Icon } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useActionState, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { Button } from "../button/button.js";
import type { SelectOption } from "./select.js";
import { Select } from "./select.js";

const colors: SelectOption[] = [
  { value: "lime", label: "Lime" },
  { value: "green", label: "Green" },
  { value: "emerald", label: "Emerald" },
  { value: "teal", label: "Teal" },
  { value: "cyan", label: "Cyan" },
  { value: "cobalt", label: "Cobalt" },
  { value: "indigo", label: "Indigo" },
  { value: "violet", label: "Violet" },
  { value: "pink", label: "Pink" },
  { value: "magenta", label: "Magenta" },
  { value: "crimson", label: "Crimson" },
  { value: "red", label: "Red" },
  { value: "orange", label: "Orange" },
  { value: "amber", label: "Amber" },
  { value: "yellow", label: "Yellow" },
  { value: "brown", label: "Brown" },
];

const shareTargets: (SelectOption & { readonly icon: IconName })[] = [
  { value: "mail", label: "Mail", icon: "mail" },
  { value: "people", label: "People", icon: "people" },
  { value: "phone", label: "Messaging", icon: "phone" },
];

const sizes: SelectOption[] = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large", disabled: true },
  { value: "extra-large", label: "Extra large" },
];

const meta = {
  title: "Controls/Pickers/Select",
  component: Select,
  args: {
    label: "Accent color",
    options: colors,
    defaultValue: "cobalt",
    onValueChange: fn(),
  },
  parameters: { layout: "padded" },
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

interface Queries {
  getByRole: (role: "combobox", options: { name: string }) => HTMLElement;
}

const field = (canvas: Queries, name: string): HTMLElement => canvas.getByRole("combobox", { name });

const fontSize = (element: Element): number => Number(getComputedStyle(element).fontSize.replace(/px$/u, ""));

/** Desktop: the dropdown opens over the field with the selected option exactly over the value. */
export const Dropdown: Story = {
  play: async ({ args, canvas }) => {
    const combobox = field(canvas, "Accent color");
    await expect(combobox).toHaveTextContent("Cobalt");
    await userEvent.click(combobox);
    const listbox = await canvas.findByRole("listbox", {
      name: "Accent color",
    });
    await waitFor(() => expect(listbox.closest("[popover]")).toHaveProperty("matches", expect.any(Function)));
    await waitFor(() => expect(listbox.closest("[popover]")?.matches(":popover-open")).toBe(true));
    const selected = within(listbox).getByRole("option", { name: "Cobalt" });
    await expect(selected).toHaveAttribute("aria-selected", "true");
    // In-place: the selected row is centred over the closed field.
    await waitFor(() => {
      const fieldBox = combobox.getBoundingClientRect();
      const rowBox = selected.getBoundingClientRect();
      expect(Math.abs(rowBox.top + rowBox.height / 2 - (fieldBox.top + fieldBox.height / 2))).toBeLessThan(2);
    });
    await userEvent.click(within(listbox).getByRole("option", { name: "Teal" }));
    await expect(args.onValueChange).toHaveBeenLastCalledWith("teal");
    await waitFor(() => expect(combobox).toHaveAttribute("aria-expanded", "false"));
    await expect(combobox).toHaveTextContent("Teal");
    await expect(combobox).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(combobox).toHaveAttribute("aria-expanded", "true");
    const dropdown = listbox.closest<HTMLElement>("[popover]");
    if (!dropdown) throw new Error("Expected the native dropdown.");
    dropdown.hidePopover();
    expect(dropdown.inert).toBe(true);
    await waitFor(() => expect(combobox).toHaveAttribute("aria-expanded", "false"));
    await userEvent.keyboard("{Enter}");
    await expect(combobox).toHaveAttribute("aria-expanded", "true");
    await expect(dropdown).not.toHaveAttribute("inert");
    await userEvent.keyboard("{Escape}");
  },
};

/** Keyboard: arrows change the closed field; Alt+Down opens; Enter chooses; Escape closes; typing jumps. */
export const Keyboard: Story = {
  play: async ({ args, canvas }) => {
    const combobox = field(canvas, "Accent color");
    combobox.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("indigo");
    await userEvent.keyboard("{Home}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("lime");
    await userEvent.keyboard("{End}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("brown");
    await userEvent.keyboard("t");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("teal");
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await expect(combobox).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    const active = combobox.getAttribute("aria-activedescendant");
    await expect(document.getElementById(active ?? "")).toHaveTextContent("Cobalt");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(combobox).toHaveAttribute("aria-expanded", "false"));
    await expect(combobox).toHaveTextContent("Teal");
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{ArrowUp}{Enter}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("emerald");
    await expect(combobox).toHaveFocus();
  },
};

/** Placeholder while empty; disabled options are skipped by the keyboard and cannot be chosen. */
export const PlaceholderAndDisabledOptions: Story = {
  args: {
    label: "Size",
    options: sizes,
    defaultValue: null,
    placeholder: "Pick a size",
  },
  play: async ({ args, canvas }) => {
    const combobox = field(canvas, "Size");
    await expect(combobox).toHaveTextContent("Pick a size");
    combobox.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("extra-large");
    await userEvent.click(combobox);
    const large = await canvas.findByRole("option", { name: "Large" });
    await expect(large).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(large);
    await expect(args.onValueChange).not.toHaveBeenCalledWith("large");
    await userEvent.keyboard("{Escape}");
  },
};

export const Disabled: Story = {
  args: { defaultOpen: true, disabled: true },
  play: async ({ args, canvas }) => {
    const combobox = field(canvas, "Accent color");
    await expect(combobox).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(canvas.getByText("Accent color"));
    await expect(combobox).not.toHaveFocus();
    await userEvent.click(combobox);
    await expect(combobox).not.toHaveFocus();
    await expect(combobox).toHaveAttribute("aria-expanded", "false");
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

/** Multiple selection in the dropdown: rows toggle and the list stays open. */
export const MultipleDropdown: Story = {
  render: function Render(args) {
    const [value, setValue] = useState<readonly string[]>(["teal"]);
    return (
      <Select
        label={args.label}
        options={args.options}
        multiple
        value={value}
        onValueChange={(next) => setValue(next)}
        locale="en"
      />
    );
  },
  play: async ({ canvas }) => {
    const combobox = field(canvas, "Accent color");
    await userEvent.click(combobox);
    const listbox = await canvas.findByRole("listbox", {
      name: "Accent color",
    });
    await expect(listbox).toHaveAttribute("aria-multiselectable", "true");
    await userEvent.click(within(listbox).getByRole("option", { name: "Lime" }));
    await expect(combobox).toHaveAttribute("aria-expanded", "true");
    await expect(combobox).toHaveTextContent("Lime, Teal");
    await userEvent.keyboard("{Escape}");
  },
};

/** Phone: five options or fewer expand in place. */
export const PhoneInline: Story = {
  args: {
    label: "Ringtone volume",
    options: sizes.slice(0, 3).map(({ value, label }) => ({ value, label })),
    defaultValue: "medium",
  },
  parameters: { platform: "phone" },
  play: async ({ args, canvas }) => {
    const combobox = field(canvas, "Ringtone volume");
    await expect(combobox.closest(".metro-select")).toHaveClass("metro-select--inline");
    await userEvent.click(combobox);
    await expect(combobox).toHaveAttribute("aria-expanded", "true");
    const listbox = canvas.getByRole("listbox", { name: "Ringtone volume" });
    await userEvent.click(within(listbox).getByRole("option", { name: "Large" }));
    await expect(args.onValueChange).toHaveBeenLastCalledWith("large");
    await expect(combobox).toHaveAttribute("aria-expanded", "false");
    combobox.focus();
    await userEvent.keyboard("{Enter}{ArrowUp}{ArrowUp}{Enter}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("small");
  },
};

/** Wrapped options and placeholders fit the closed field after its available width changes. */
export const PhoneInlineWrapped: Story = {
  args: {
    label: "Display language",
    options: [
      { value: "system", label: "Use system language" },
      { value: "custom", label: "使用偏好的語言顯示應用程式與所有通知" },
    ],
    defaultValue: "custom",
  },
  parameters: { platform: "phone" },
  render: (args) => (
    <>
      <Select {...args} />
      <Select label="Notification language" options={args.options} placeholder="請選擇用於顯示應用程式與通知的語言" />
    </>
  ),
  play: async ({ canvas }) => {
    const selected = field(canvas, "Display language");
    const empty = field(canvas, "Notification language");
    for (const combobox of [selected, empty]) {
      const root = combobox.closest<HTMLElement>(".metro-select");
      if (!root) throw new Error("Expected a Select root.");
      root.style.inlineSize = "10rem";
      combobox.style.fontSize = "180%";
      combobox.style.lineHeight = "1.3";
    }
    await waitFor(() => {
      for (const [combobox, textSelector, containerSelector] of [
        [selected, '[aria-selected="true"] .metro-select-option-content', ".metro-select-inline"],
        [empty, ".metro-select-placeholder", ".metro-select-field"],
      ] as const) {
        const label = combobox.querySelector(textSelector);
        const container = combobox.matches(containerSelector) ? combobox : combobox.querySelector(containerSelector);
        if (!label || !container) throw new Error("Expected the visible label and clipping region.");
        const range = document.createRange();
        range.selectNodeContents(label);
        const glyphs = range.getBoundingClientRect();
        const bounds = container.getBoundingClientRect();
        expect(glyphs.top).toBeGreaterThanOrEqual(bounds.top - 1);
        expect(glyphs.bottom).toBeLessThanOrEqual(bounds.bottom + 1);
      }
    });
  },
};

/** Phone: longer lists open the full-screen picker page; tapping a row chooses it and closes the page. */
export const PhonePage: Story = {
  parameters: { platform: "phone" },
  play: async ({ args, canvas }) => {
    const combobox = field(canvas, "Accent color");
    await userEvent.click(combobox);
    const page = await within(document.body).findByRole("dialog", {
      name: "Accent color",
    });
    await expect(page).toHaveAttribute("open");
    await expect(combobox).toHaveAttribute("aria-controls", page.id);
    const listbox = within(page).getByRole("listbox");
    await waitFor(() => expect(listbox).toHaveFocus());
    const selected = within(listbox).getByRole("option", { name: "Cobalt" });
    await expect(selected).toHaveAttribute("aria-selected", "true");
    await expect(fontSize(selected)).toBeGreaterThan(fontSize(listbox));
    const frame = page.closest<HTMLElement>(".metro-provider");
    if (!frame) throw new Error("Expected a framed phone story");
    const inlineSize = frame.style.inlineSize;
    try {
      frame.style.inlineSize = `${Math.floor(frame.getBoundingClientRect().width * 0.8)}px`;
      await waitFor(() => {
        const view = frame.getBoundingClientRect();
        const dialog = page.getBoundingClientRect();
        expect(dialog.left).toBeCloseTo(view.left, 0);
        expect(dialog.width).toBeCloseTo(view.width, 0);
      });
      await expect(listbox).toHaveFocus();
    } finally {
      frame.style.inlineSize = inlineSize;
    }
    await userEvent.click(within(listbox).getByRole("option", { name: "Violet" }));
    await expect(args.onValueChange).toHaveBeenLastCalledWith("violet");
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    await expect(combobox).toHaveTextContent("Violet");
    await expect(combobox).toHaveFocus();
    // Opening on a below-the-fold selection keeps the active row in view.
    await userEvent.keyboard("{End}{Enter}");
    const reopened = await within(document.body).findByRole("dialog");
    const reopenedList = within(reopened).getByRole("listbox");
    const brown = within(reopenedList).getByRole("option", { name: "Brown" });
    await expect(reopenedList).toHaveAttribute("aria-activedescendant", brown.id);
    await waitFor(() => {
      expect(brown.getBoundingClientRect().bottom).toBeLessThanOrEqual(reopenedList.getBoundingClientRect().bottom + 1);
    });
    // Escape cancels.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    await expect(combobox).toHaveFocus();
  },
};

/** Phone multiple selection: check rows, then commit with done (✓) or discard with cancel (✕). */
export const PhoneMultiple: Story = {
  render: function Render() {
    const [value, setValue] = useState<readonly string[]>([]);
    return (
      <Select
        label="Repeat on"
        pageTitle="Repeat on"
        multiple
        locale="en"
        options={["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => ({
          value: day.toLowerCase(),
          label: day,
        }))}
        value={value}
        onValueChange={setValue}
      />
    );
  },
  parameters: { platform: "phone" },
  play: async ({ canvas }) => {
    const combobox = field(canvas, "Repeat on");
    // A pointer activation can open the dialog without focusing its invoker in WebKit.
    combobox.click();
    const page = await within(document.body).findByRole("dialog", {
      name: "Repeat on",
    });
    const listbox = within(page).getByRole("listbox");
    await expect(listbox).toHaveAttribute("aria-multiselectable", "true");
    await userEvent.click(within(listbox).getByRole("option", { name: "Monday" }));
    await userEvent.click(within(listbox).getByRole("option", { name: "Friday" }));
    await userEvent.click(within(page).getByRole("button", { name: "done" }));
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    await expect(combobox).toHaveTextContent("Monday, Friday");
    await expect(combobox).toHaveFocus();
    await userEvent.click(combobox);
    const again = await within(document.body).findByRole("dialog");
    await userEvent.click(within(again).getByRole("option", { name: "Sunday" }));
    await userEvent.click(within(again).getByRole("button", { name: "cancel" }));
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    await expect(combobox).toHaveTextContent("Monday, Friday");
    await expect(combobox).toHaveFocus();
  },
};

/** A controlled picker opens a fresh draft after Escape discards earlier changes. */
export const PhoneControlledDraft: Story = {
  render: function Render() {
    const [open, setOpen] = useState(false);
    return (
      <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
        <Button onClick={() => setOpen(true)}>Edit colors</Button>
        <Select
          label="Colors"
          options={colors.slice(0, 4)}
          multiple
          defaultValue={["lime"]}
          open={open}
          onOpenChange={setOpen}
        />
      </div>
    );
  },
  parameters: { platform: "phone" },
  play: async ({ canvas, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const edit = canvas.getByRole("button", { name: "Edit colors" });
    await userEvent.click(edit);
    const dialog = await body.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("option", { name: "Green" }));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body.queryByRole("dialog")).toBeNull());
    await userEvent.click(edit);
    const reopened = within(await body.findByRole("dialog"));
    await expect(reopened.getByRole("option", { name: "Lime" })).toHaveAttribute("aria-selected", "true");
    await expect(reopened.getByRole("option", { name: "Green" })).toHaveAttribute("aria-selected", "false");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body.queryByRole("dialog")).toBeNull());
  },
};

/** Option templates: custom content per row. */
export const CustomOptions: Story = {
  args: {
    label: "Share with",
    options: shareTargets,
    defaultValue: "mail",
    renderOption: (option) => {
      const icon = shareTargets.find((target) => target.value === option.value)?.icon;
      return (
        <span style={{ display: "inline-flex", gap: "0.5rem", alignItems: "center" }}>
          {icon && <Icon name={icon} />}
          {option.label}
        </span>
      );
    },
  },
};

/** Forms: name, required, reset and React form actions through a hidden native select. */
export const InAForm: Story = {
  render: function Render() {
    const [submitted, submit] = useActionState((_: string, data: FormData) => {
      const color = data.get("color");
      return typeof color === "string" ? color : "";
    }, "");
    return (
      <form action={submit} className="sb-metro-stack" style={{ justifyItems: "start" }}>
        <Select
          label="Favorite color"
          name="color"
          required
          options={colors}
          defaultValue={null}
          placeholder="None"
          locale="en"
        />
        <div className="sb-metro-actions">
          <Button type="submit">Save</Button>
          <Button type="reset">Reset</Button>
        </div>
        <output>{submitted && `Saved ${submitted}`}</output>
      </form>
    );
  },
  play: async ({ canvas }) => {
    const combobox = field(canvas, "Favorite color");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(combobox).toHaveAttribute("aria-invalid", "true"));
    await expect(combobox).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(combobox).not.toHaveAttribute("aria-invalid"));
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await expect(await canvas.findByText("Saved lime")).toBeInTheDocument();
    // React resets the form after the action; the field returns to its default.
    await waitFor(() => expect(combobox).toHaveTextContent("None"));
  },
};

/** Reset follows the native form owner, including canceled resets and reassociation at runtime. */
export const ExternalFormReset: Story = {
  render: function Render() {
    const [owner, setOwner] = useState("first");
    return (
      <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
        <Select label="Size" name="size" form={`metro-select-${owner}`} options={sizes} defaultValue="small" />
        <div className="sb-metro-actions">
          <form id="metro-select-first" onReset={(event) => event.preventDefault()}>
            <Button type="reset">Reset first</Button>
          </form>
          <Button onClick={() => setOwner("second")}>Switch form</Button>
          <form id="metro-select-second">
            <Button type="reset">Reset second</Button>
          </form>
        </div>
      </div>
    );
  },
  play: async ({ canvas }) => {
    const combobox = field(canvas, "Size");
    combobox.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(combobox).toHaveTextContent("Medium");
    await userEvent.click(canvas.getByRole("button", { name: "Reset first" }));
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    await expect(combobox).toHaveTextContent("Medium");
    await userEvent.click(canvas.getByRole("button", { name: "Switch form" }));
    await userEvent.click(canvas.getByRole("button", { name: "Reset second" }));
    await waitFor(() => expect(combobox).toHaveTextContent("Small"));
  },
};

/** Disabled fieldsets suppress custom interaction and form data, with the native first-legend exception. */
export const Fieldset: Story = {
  render: function Render() {
    const [disabled, setDisabled] = useState(true);
    return (
      <form aria-label="Sizes">
        <Button onClick={() => setDisabled(!disabled)}>Toggle fieldset</Button>
        <fieldset disabled={disabled}>
          <legend>
            <Select label="Legend size" name="legend" options={sizes} defaultValue="small" />
          </legend>
          <Select id="item-size" label="Item size" name="item" options={sizes} defaultValue="small" />
        </fieldset>
      </form>
    );
  },
  play: async ({ canvas }) => {
    const legend = field(canvas, "Legend size");
    const item = field(canvas, "Item size");
    const form = item.closest("form");
    if (!form) throw new Error("Expected the owning form.");
    await expect(item.closest(".metro-select")).toHaveAttribute("id", "item-size");
    await expect(legend).not.toHaveAttribute("aria-disabled");
    await expect(item).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(item);
    await expect(item).toHaveAttribute("aria-expanded", "false");
    await expect(item).not.toHaveFocus();
    expect(new FormData(form).get("item")).toBeNull();
    expect(new FormData(form).get("legend")).toBe("small");
    await userEvent.click(canvas.getByRole("button", { name: "Toggle fieldset" }));
    await waitFor(() => expect(item).not.toHaveAttribute("aria-disabled"));
    item.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(item).toHaveTextContent("Medium");
    expect(new FormData(form).get("item")).toBe("medium");
  },
};

/** Native reset keeps a controlled value in the visible field and in the submission payload. */
export const ControlledReset: Story = {
  render: () => (
    <form>
      <Select label="Size" name="size" options={sizes} value="medium" />
      <Button type="reset">Reset</Button>
    </form>
  ),
  play: async ({ canvas }) => {
    const combobox = field(canvas, "Size");
    const form = combobox.closest("form");
    if (!form) throw new Error("Expected the owning form.");
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await expect(combobox).toHaveTextContent("Medium");
    expect(new FormData(form).get("size")).toBe("medium");
  },
};

/** A controlled dropdown stays visible until the caller accepts a dismissal request. */
export const ControlledDropdownDismissal: Story = {
  args: { onOpenChange: fn() },
  render: function Render(args) {
    const [open, setOpen] = useState(false);
    const [dismissible, setDismissible] = useState(false);
    return (
      <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
        <Button>Outside</Button>
        <Button onClick={() => setDismissible(true)}>Allow dismissal</Button>
        <Select
          {...args}
          open={open}
          onOpenChange={(next) => {
            args.onOpenChange?.(next);
            if (next || dismissible) setOpen(next);
          }}
        />
      </div>
    );
  },
  play: async ({ args, canvas }) => {
    const combobox = field(canvas, "Accent color");
    await userEvent.click(combobox);
    const list = await canvas.findByRole("listbox");
    const popup = list.closest("[popover]");
    if (!popup) throw new Error("Expected the native dropdown.");
    await userEvent.click(canvas.getByRole("button", { name: "Outside" }));
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
    await expect(combobox).toHaveAttribute("aria-expanded", "true");
    expect(popup.matches(":popover-open")).toBe(true);

    await userEvent.click(canvas.getByRole("button", { name: "Allow dismissal" }));
    combobox.focus();
    await userEvent.keyboard("{Escape}");
    await expect(combobox).toHaveAttribute("aria-expanded", "false");
    expect(popup.matches(":popover-open")).toBe(false);
    await expect(combobox).toHaveFocus();

    await userEvent.click(combobox);
    await userEvent.click(canvas.getByRole("button", { name: "Outside" }));
    await expect(combobox).toHaveAttribute("aria-expanded", "false");
    expect(popup.matches(":popover-open")).toBe(false);
  },
};

/** The desktop dropdown wraps long options inside the available width at the viewport edge. */
export const NarrowDropdown: Story = {
  render: () => (
    <div style={{ position: "fixed", insetInlineEnd: 0, insetBlockStart: "10rem", inlineSize: "8rem" }}>
      <Select
        aria-label="Notification language"
        style={{ inlineSize: "100%" }}
        defaultValue="short"
        options={[
          { value: "short", label: "System" },
          { value: "long", label: "Use the same language for apps and all notifications" },
        ]}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    const combobox = field(canvas, "Notification language");
    await userEvent.click(combobox);
    const list = await canvas.findByRole("listbox");
    const popup = list.closest("[popover]");
    if (!popup) throw new Error("Expected the native dropdown.");
    await waitFor(() => {
      const bounds = popup.getBoundingClientRect();
      const fieldBounds = combobox.getBoundingClientRect();
      expect(bounds.width).toBeCloseTo(fieldBounds.width, 0);
      expect(bounds.right).toBeLessThanOrEqual(document.documentElement.clientWidth + 1);
    });
    await userEvent.click(
      within(list).getByRole("option", { name: "Use the same language for apps and all notifications" }),
    );
    await expect(combobox).toHaveTextContent("Use the same language for apps and all notifications");
  },
};
