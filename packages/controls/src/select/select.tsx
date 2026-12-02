import type { MetroStyle, Platform } from "@nmnmcc/metro-core";
import { classes, Icon, useControllableState, useEvent, useMetroPlatform } from "@nmnmcc/metro-core";
import { durations, groupMotion, startMotion, useEnterTransition, useMotionChange } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { bindLayer, isComposing } from "@ui-sdk/core";
import type { ComponentPropsWithRef, KeyboardEvent, MouseEvent, ReactElement, ReactNode } from "react";
import { useCallback, useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import { useFormParticipation } from "./form-field.js";
import { exponentialEasing, pageMotion } from "./picker-motion.js";
import { PickerPage } from "./picker-page.js";
import { pickerStrings } from "./picker-strings.js";
import type { TypeaheadState } from "./select-logic.js";
import {
  inlineLimit as defaultInlineLimit,
  dropdownLayout,
  dropdownMaxItems,
  edgeEnabled,
  isPrintableKey,
  nextEnabled,
  pageEnabled,
  resolveLocale,
  typeahead,
} from "./select-logic.js";

export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean | undefined;
}

/**
 * How the options are presented.
 * - `dropdown`: desktop; the list opens over the field, expanding in place around the selected option.
 * - `inline`: phone; the field itself expands in place to show every option.
 * - `page`: phone; a full-screen picker page lists the options.
 */
export type SelectPresentation = "dropdown" | "inline" | "page";

export interface SelectOptionState {
  readonly selected: boolean;
  /** Keyboard focus is on the option. */
  readonly active: boolean;
  readonly disabled: boolean;
  /** Where the option is drawn (the closed phone field renders the selected option too). */
  readonly presentation: SelectPresentation | "field";
}

interface SelectCommonProps<O extends SelectOption> extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "defaultValue" | "onChange" | "dir"
> {
  options: readonly O[];
  /** Visible label above the field. Without it, pass `aria-label`. */
  label?: ReactNode;
  /** Text shown while nothing is selected. */
  placeholder?: string | undefined;
  /** Title of the phone picker page. The default is the label text. */
  pageTitle?: string | undefined;
  /** Force a presentation; by default desktop uses `dropdown` and phone picks `inline` or `page`. */
  presentation?: SelectPresentation | undefined;
  /** Force the platform behavior instead of following the Metro provider. */
  platform?: Platform | undefined;
  /** On phone, a single selection with this many options or fewer expands in place; more open the page. */
  inlineLimit?: number | undefined;
  /** Custom option content (icons, two-line items). The default is the label. */
  renderOption?: ((option: O, state: SelectOptionState) => ReactNode) | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  disabled?: boolean | undefined;
  required?: boolean | undefined;
  /** Form field name; the value is submitted as the option value (one entry per value when multiple). */
  name?: string | undefined;
  form?: string | undefined;
  /** Language for type-to-find, list formatting and page strings. The default is the document language. */
  locale?: string | undefined;
  /** Mark the field invalid (also set on its own when form validation fails). */
  invalid?: boolean | undefined;
}

export interface SelectSingleProps<O extends SelectOption> extends SelectCommonProps<O> {
  multiple?: false | undefined;
  value?: string | null | undefined;
  defaultValue?: string | null | undefined;
  onValueChange?: ((value: string | null) => void) | undefined;
  summarize?: undefined;
}

export interface SelectMultipleProps<O extends SelectOption> extends SelectCommonProps<O> {
  multiple: true;
  value?: readonly string[] | undefined;
  defaultValue?: readonly string[] | undefined;
  onValueChange?: ((value: readonly string[]) => void) | undefined;
  /** Text for the closed field. The default is the selected labels joined as a translated list. */
  summarize?: ((selected: readonly O[]) => string) | undefined;
}

export type SelectProps<O extends SelectOption = SelectOption> = SelectSingleProps<O> | SelectMultipleProps<O>;

const empty: readonly string[] = [];

/** The selection as a list: one entry for a single value, none for `null`, `undefined` while uncontrolled. */
function toList(input: string | null | readonly string[] | undefined): readonly string[] | undefined {
  if (input === undefined) return undefined;
  if (input === null) return empty;
  return typeof input === "string" ? [input] : input;
}

function syncResetSelection(select: HTMLSelectElement, resetValues: readonly string[]): void {
  const { multiple, options, selectedIndex } = select;
  const selected = new Set(select.selectedOptions);
  const resetIndex = Array.from(options).findIndex((option) => option.value === (resetValues[0] ?? ""));
  for (const option of options) {
    const defaultSelected = multiple ? resetValues.includes(option.value) : option.index === Math.max(0, resetIndex);
    if (option.defaultSelected !== defaultSelected) option.defaultSelected = defaultSelected;
  }
  if (multiple) {
    for (const option of options) option.selected = selected.has(option);
  } else if (select.selectedIndex !== selectedIndex) select.selectedIndex = selectedIndex;
}

function inlineRowLayout(row: Element | undefined): { size: number; shift: number } {
  if (!(row instanceof HTMLElement)) return { size: 0, shift: 0 };
  // Keep 6 of the usual 10 padding units per edge without trimming into custom option content.
  const style = getComputedStyle(row);
  const trimStart = Number(style.paddingBlockStart.replace(/px$/u, "")) * 0.4;
  const trimEnd = Number(style.paddingBlockEnd.replace(/px$/u, "")) * 0.4;
  return { size: Math.max(row.offsetHeight - trimStart - trimEnd, 0), shift: -(row.offsetTop + trimStart) };
}

/** Resolves the presentation for the platform, option count and selection mode. */
export function resolvePresentation(
  platform: Platform,
  count: number,
  multiple: boolean,
  limit: number = defaultInlineLimit,
  forced?: SelectPresentation,
): SelectPresentation {
  if (forced) return forced;
  if (platform === "desktop") return "dropdown";
  return !multiple && count <= limit ? "inline" : "page";
}

/**
 * Metro selection field.
 *
 * - Desktop: a square field with a chevron; the dropdown opens over the field and grows up and down in place
 * so the selected option stays exactly where the value was (up to nine options, then it scrolls).
 * - Phone: the field expands in place for five options or fewer; longer lists, and multiple selection, open a
 * full-screen picker page whose title and rows swivel in. Multiple selection commits with the done command.
 *
 * Keyboard: Up/Down/Home/End change the value of the closed field; Alt+Down, F4, Enter or Space open; in the open
 * list the arrows, Page Up/Down and Home/End move, Enter or Space choose, Escape closes. Typing jumps to a
 * matching option. Works with forms through a hidden native `<select>` (name, required, reset, form actions).
 */
export function Select<O extends SelectOption = SelectOption>(props: SelectProps<O>): ReactElement {
  const {
    options,
    label,
    placeholder,
    pageTitle,
    presentation: forcedPresentation,
    platform: forcedPlatform,
    inlineLimit = defaultInlineLimit,
    renderOption,
    open: openProp,
    defaultOpen = false,
    onOpenChange,
    disabled: disabledProp = false,
    required = false,
    name,
    form,
    locale: localeProp,
    invalid: invalidProp,
    multiple = false,
    value: _value,
    defaultValue: _defaultValue,
    onValueChange: _onValueChange,
    summarize: _summarize,
    id,
    ref,
    className,
    style,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    "aria-describedby": ariaDescribedBy,
    "aria-required": ariaRequired,
    ...rest
  } = props;
  const contextPlatform = useMetroPlatform();
  const platform = forcedPlatform ?? contextPlatform;
  const presentation = resolvePresentation(platform, options.length, multiple, inlineLimit, forcedPresentation);
  const controlledDropdown = presentation === "dropdown" && openProp !== undefined;
  const locale = resolveLocale(localeProp);
  const strings = pickerStrings(locale);

  const [initialValues] = useState(() => toList(props.defaultValue) ?? empty);
  const [values, setValues] = useControllableState<readonly string[]>({
    value: toList(props.value),
    defaultValue: initialValues,
    onChange: (next) => {
      if (props.multiple) props.onValueChange?.(next);
      else props.onValueChange?.(next[0] ?? null);
    },
  });
  const commit = (next: readonly string[]): void => {
    if (next.length === values.length && next.every((entry, index) => entry === values[index])) return;
    setValues(next);
  };

  const [requestedOpen, setOpenState] = useControllableState({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const [fieldsetDisabled, setFieldsetDisabled] = useState(false);
  const disabled = disabledProp || fieldsetDisabled;
  const open = requestedOpen && !disabled;
  const animateEnter = useEnterTransition(open);
  const selectedIndex = options.findIndex((option) => option.value === values[0]);
  const isDisabled = (index: number): boolean => options[index]?.disabled === true;
  const firstActive =
    selectedIndex >= 0 && !isDisabled(selectedIndex) ? selectedIndex : edgeEnabled(options.length, 1, isDisabled);
  const [activeIndex, setActive] = useState(firstActive);
  const active = options[activeIndex] && !isDisabled(activeIndex) ? activeIndex : firstActive;
  const [draft, setDraft] = useState<readonly string[]>(values);
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setActive(firstActive);
      setDraft(values);
    }
  }
  const search = useRef<TypeaheadState | null>(null);

  const fallbackId = useId();
  const baseId = id ?? `metro-select${fallbackId}`;
  const labelId = `${baseId}-label`;
  const listId = `${baseId}-list`;
  const pageId = `${baseId}-page`;
  const optionId = (index: number): string => `${baseId}-option-${index}`;
  const activeId = open && active >= 0 ? optionId(active) : undefined;
  const rootStyle: MetroStyle = {
    ...style,
    // An anchor name must be a dashed identifier, so build it from the generated id only.
    "--metro-select-anchor": `--metro-select${fallbackId.replaceAll(/[^\w-]/gu, "")}`,
  };

  const fieldRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const pageListRef = useRef<HTMLDivElement>(null);
  const nativeRef = useRef<HTMLSelectElement>(null);
  const inlineRef = useRef<HTMLDivElement>(null);
  const dropdownPlayback = useRef<MotionPlayback | null>(null);

  useLayoutEffect(() => {
    const native = nativeRef.current;
    if (!native) return;
    const sync = (): void => setFieldsetDisabled(!disabledProp && native.matches(":disabled"));
    sync();
    const observer = new MutationObserver(sync);
    for (let parent = native.parentElement; parent; parent = parent.parentElement) {
      if (parent.tagName === "FIELDSET") {
        observer.observe(parent, { childList: true, attributeFilter: ["disabled"] });
      }
    }
    return () => observer.disconnect();
  }, [disabledProp]);

  const selectedOptions = options.filter((option) => values.includes(option.value));
  // The hidden select reports a missing value only for these, so the error clears as soon as one is chosen.
  const missing = required && !disabled && selectedOptions.length === 0;
  const [invalidState, setInvalidState] = useState(false);
  if (invalidState && !missing) setInvalidState(false);
  const invalid = invalidProp ?? invalidState;
  const labelText = typeof label === "string" ? label : (ariaLabel ?? "");

  const listFormat = useMemo(() => new Intl.ListFormat(locale, { type: "unit", style: "short" }), [locale]);
  const fieldText =
    props.multiple && props.summarize
      ? props.summarize(selectedOptions)
      : selectedOptions.length > 0
        ? listFormat.format(selectedOptions.map((option) => option.label))
        : "";

  const setOpen = useEvent((next: boolean) => {
    if (next && (disabled || nativeRef.current?.matches(":disabled"))) return;
    if (requestedOpen !== next) search.current = null;
    setOpenState(next);
  });

  useFormParticipation(nativeRef, {
    onReset: () => {
      setInvalidState(false);
      setOpen(false);
      if (props.value === undefined || props.defaultValue !== undefined) commit(initialValues);
    },
    onInvalid: (focus) => {
      setInvalidState(true);
      if (focus) fieldRef.current?.focus();
    },
  });

  const choose = (index: number): void => {
    const option = options[index];
    if (!option || option.disabled || disabled) return;
    if (multiple) {
      const source = presentation === "page" ? draft : values;
      const next = source.includes(option.value)
        ? source.filter((entry) => entry !== option.value)
        : [...source, option.value];
      const ordered = options.map((entry) => entry.value).filter((entry) => next.includes(entry));
      if (presentation === "page") setDraft(ordered);
      else commit(ordered);
      return;
    }
    commit([option.value]);
    setOpen(false);
  };

  useLayoutEffect(() => {
    const element = dropdownRef.current;
    if (presentation !== "dropdown" || !element) return;
    const beforeToggle = (event: Event): void => {
      if (!(event instanceof ToggleEvent) || event.target !== element || event.defaultPrevented) return;
      const closing = event.newState === "closed";
      // The browser can light-dismiss before React receives toggle, while the exit still paints in the top layer.
      element.inert = closing;
      if (!closing) return;
      const clipPath = getComputedStyle(element).clipPath;
      const leaving = startMotion(
        element,
        [
          { clipPath, opacity: 1 },
          { clipPath, opacity: 0 },
        ],
        {
          duration: durations.quick,
          fill: "forwards",
        },
      );
      dropdownPlayback.current?.cancel();
      dropdownPlayback.current = leaving;
    };
    element.addEventListener("beforetoggle", beforeToggle);
    return () => {
      dropdownPlayback.current?.cancel();
      dropdownPlayback.current = null;
      element.removeEventListener("beforetoggle", beforeToggle);
    };
  }, [presentation]);

  // Desktop dropdown: show it in the top layer, place the selected option over the field, then split it open.
  // Positions are measured once per opening, so the selection is read when the dropdown opens.
  const showDropdown = useEffectEvent((animate: boolean): void => {
    const dropdown = dropdownRef.current;
    const field = fieldRef.current;
    const list = listRef.current;
    if (!dropdown || !field || !list || nativeRef.current?.matches(":disabled")) return;
    if (!dropdown.matches(":popover-open")) dropdown.showPopover({ source: field });
    const fieldBox = field.getBoundingClientRect();
    const rows = Array.from(list.children, (child) => (child instanceof HTMLElement ? child.offsetHeight : 0));
    const layout = dropdownLayout({
      fieldTop: fieldBox.top,
      fieldHeight: fieldBox.height,
      itemHeights: rows,
      anchorIndex: selectedIndex,
      viewportHeight: field.ownerDocument.defaultView?.innerHeight ?? 0,
      // The block border of the dropdown, which the options sit inside.
      inset: dropdown.clientTop,
    });
    dropdown.style.setProperty("--metro-select-offset", `${layout.offset}px`);
    dropdown.style.setProperty("--metro-select-height", `${layout.height}px`);
    list.scrollTop = layout.scrollTop;
    // Split open: the list grows out of the field's band.
    const from = Math.max(-layout.offset, 0);
    const to = Math.max(layout.height - from - fieldBox.height, 0);
    if (!animate) {
      dropdownPlayback.current?.cancel();
      dropdownPlayback.current = null;
      return;
    }
    const opening = startMotion(
      dropdown,
      [
        { clipPath: `inset(${from}px 0 ${to}px 0)`, opacity: 1 },
        { clipPath: "inset(0 0 0 0)", opacity: 1 },
      ],
      {
        duration: 333,
        easing: exponentialEasing(6, "out"),
      },
    );
    dropdownPlayback.current?.cancel();
    dropdownPlayback.current = opening;
  });
  useLayoutEffect(() => {
    const dropdown = dropdownRef.current;
    if (presentation !== "dropdown" || !dropdown) return;
    if (open) showDropdown(animateEnter);
    else if (dropdown.matches(":popover-open")) dropdown.hidePopover();
  }, [animateEnter, open, presentation]);

  useLayoutEffect(() => {
    const dropdown = dropdownRef.current;
    if (!controlledDropdown || !open || !dropdown) return;
    // A controlled field must request dismissal before changing the native surface.
    return bindLayer(dropdown, {
      contains: (target) => fieldRef.current?.contains(target) ?? false,
      onDismiss: () => setOpen(false),
    });
  }, [controlledDropdown, open, setOpen]);

  // Keep the active option in view while moving through a scrolled list.
  const scrollActive = useCallback(() => {
    if (!activeId) return;
    const container =
      presentation === "page" ? pageListRef.current : presentation === "dropdown" ? listRef.current : null;
    const element = container?.querySelector<HTMLElement>(`#${CSS.escape(activeId)}`);
    element?.scrollIntoView({ block: "nearest" });
  }, [activeId, presentation]);
  useLayoutEffect(scrollActive, [scrollActive]);

  // Phone inline: the field clips the list to the selected row when closed and grows to show every row when open.
  useLayoutEffect(() => {
    const host = inlineRef.current;
    if (presentation !== "inline" || !host) return;
    const list = host.querySelector<HTMLElement>("[role='listbox']");
    if (!list) return;
    const row = list.children[Math.max(selectedIndex, 0)];
    const measure = (): void => {
      const { size, shift } = inlineRowLayout(row);
      host.style.setProperty("--metro-select-closed-height", `${size}px`);
      host.style.setProperty("--metro-select-open-height", `${list.offsetHeight}px`);
      host.style.setProperty("--metro-select-shift", `${shift}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    if (row) observer.observe(row);
    return () => observer.disconnect();
  }, [presentation, selectedIndex]);
  const inlineState = useMemo(() => ({ presentation, open, selectedIndex }), [presentation, open, selectedIndex]);
  useMotionChange(inlineRef, inlineState, (host, next, previous) => {
    if (next.presentation !== "inline" || previous.presentation !== "inline") return;
    const list = host.querySelector<HTMLElement>("[role='listbox']");
    if (!list || (next.open && previous.open)) return;
    const dimensions = ({ open: expanded, selectedIndex: index }: typeof inlineState) =>
      expanded ? { size: list.offsetHeight, shift: 0 } : inlineRowLayout(list.children[Math.max(index, 0)]);
    const from = dimensions(previous);
    const to = dimensions(next);
    const timing = { duration: pageMotion.expand, easing: exponentialEasing(4, "in-out") };
    return groupMotion([
      startMotion(host, [{ blockSize: `${from.size}px` }, { blockSize: `${to.size}px` }], timing),
      startMotion(list, [{ translate: `0 ${from.shift}px` }, { translate: `0 ${to.shift}px` }], timing),
    ]);
  });

  // Close the inline list when the user interacts anywhere else.
  useEffect(() => {
    if (presentation !== "inline" || !open) return;
    const onPointerDown = (event: Event): void => {
      const { target } = event;
      if (target instanceof Node && (inlineRef.current?.contains(target) || fieldRef.current?.contains(target))) return;
      setOpen(false);
    };
    const root = fieldRef.current?.getRootNode();
    root?.addEventListener("pointerdown", onPointerDown, true);
    return () => root?.removeEventListener("pointerdown", onPointerDown, true);
  }, [presentation, open, setOpen]);

  const move = (index: number): void => {
    if (index >= 0) setActive(index);
  };

  /** Type-to-find: the option whose label starts with the typed text, searching after `from`. */
  const find = (event: KeyboardEvent<HTMLElement>, from: number): number => {
    const result = typeahead(
      options.map((option) => option.label),
      event.key,
      from,
      search.current,
      event.timeStamp,
      { locale, disabled: isDisabled },
    );
    search.current = result.state;
    return result.index;
  };

  /** Keys shared by the open dropdown, the inline list and the picker page. Returns whether the key was used. */
  const listKey = (event: KeyboardEvent<HTMLElement>, pageSize: number): boolean => {
    const count = options.length;
    switch (event.key) {
      case "ArrowDown":
        move(nextEnabled(count, active, 1, isDisabled));
        return true;
      case "ArrowUp":
        move(nextEnabled(count, active, -1, isDisabled));
        return true;
      case "PageDown":
        move(pageEnabled(count, active, pageSize, isDisabled));
        return true;
      case "PageUp":
        move(pageEnabled(count, active, -pageSize, isDisabled));
        return true;
      case "Home":
        move(edgeEnabled(count, 1, isDisabled));
        return true;
      case "End":
        move(edgeEnabled(count, -1, isDisabled));
        return true;
      case "Enter":
      case " ":
        choose(active);
        return true;
      default:
        if (!isPrintableKey(event)) return false;
        move(find(event, active));
        return true;
    }
  };

  /** Keys on the closed field: open it, or change the single value in place. */
  const closedFieldKey = (event: KeyboardEvent<HTMLElement>): boolean => {
    const { key } = event;
    if (
      (event.altKey && (key === "ArrowDown" || key === "ArrowUp")) ||
      key === "F4" ||
      key === "Enter" ||
      key === " "
    ) {
      setOpen(true);
      return true;
    }
    if (multiple) return false;
    const count = options.length;
    const from = selectedIndex;
    let next: number;
    if (key === "ArrowDown" || key === "ArrowUp") {
      next =
        from < 0
          ? edgeEnabled(count, 1, isDisabled)
          : nextEnabled(count, from, key === "ArrowDown" ? 1 : -1, isDisabled);
    } else if (key === "Home") next = edgeEnabled(count, 1, isDisabled);
    else if (key === "End") next = edgeEnabled(count, -1, isDisabled);
    else if (isPrintableKey(event)) next = find(event, from);
    else return false;
    const option = options[next];
    if (option && !option.disabled) commit([option.value]);
    return true;
  };

  const fieldKey = (event: KeyboardEvent<HTMLElement>): boolean => {
    const listOpen = open && presentation !== "page";
    if (event.key === "Tab") {
      if (listOpen) setOpen(false);
      return false;
    }
    if (!listOpen) return closedFieldKey(event);
    if (event.key === "Escape" && controlledDropdown) return false;
    if (
      (event.altKey && (event.key === "ArrowDown" || event.key === "ArrowUp")) ||
      event.key === "F4" ||
      event.key === "Escape"
    ) {
      setOpen(false);
      return true;
    }
    return listKey(event, Math.max(1, Math.min(dropdownMaxItems, options.length) - 1));
  };

  const onFieldKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.defaultPrevented || disabled || isComposing(event)) return;
    if (fieldKey(event)) event.preventDefault();
  };

  const onPageKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.defaultPrevented || isComposing(event)) return;
    if (open && listKey(event, dropdownMaxItems - 1)) event.preventDefault();
  };

  const onFieldClick = (): void => {
    // The dropdown names the field as its invoker, so a click on the field toggles rather than light-dismisses.
    if (disabled) return;
    if (presentation === "dropdown") fieldRef.current?.focus({ preventScroll: true });
    setOpen(!open);
  };

  const renderContent = (option: O, index: number, where: SelectOptionState["presentation"]): ReactNode => {
    const selected = (where === "page" && multiple ? draft : values).includes(option.value);
    const state: SelectOptionState = {
      selected,
      active: open && index === active,
      disabled: option.disabled === true,
      presentation: where,
    };
    return renderOption ? renderOption(option, state) : option.label;
  };

  const renderOptions = (where: SelectPresentation): ReactNode =>
    options.map((option, index) => {
      const selected = (where === "page" && multiple ? draft : values).includes(option.value);
      return (
        // oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- focus stays on the field or list, which point here with aria-activedescendant
        <div
          key={option.value}
          id={optionId(index)}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a native option cannot hold custom option content
          role="option"
          aria-selected={selected}
          aria-disabled={option.disabled ? true : undefined}
          data-active={open && index === active ? "" : undefined}
          data-picker-swivel={where === "page" ? "" : undefined}
          className={classes("metro-select-option", where !== "dropdown" && "metro-target")}
          onPointerMove={() => {
            if (!option.disabled && where === "dropdown") setActive(index);
          }}
          onMouseDown={where === "dropdown" ? (event) => event.preventDefault() : undefined}
          onClick={(event) => {
            event.preventDefault();
            if (option.disabled || disabled || (!open && where !== "inline")) return;
            setActive(index);
            if (where === "inline" && !open) {
              setOpen(true);
              return;
            }
            if (where === "dropdown") fieldRef.current?.focus({ preventScroll: true });
            choose(index);
          }}
        >
          {where === "page" && multiple && (
            <span className="metro-checkbox-control" aria-hidden>
              {selected && <Icon name="check" />}
            </span>
          )}
          <span className="metro-select-option-content">{renderContent(option, index, where)}</span>
        </div>
      );
    });

  const labelledBy = ariaLabelledBy ?? (label ? labelId : undefined);
  const nativeValue = multiple ? [...values] : (values[0] ?? "");
  const resetValues = props.value === undefined ? initialValues : values;
  useLayoutEffect(() => {
    if (nativeRef.current) syncResetSelection(nativeRef.current, resetValues);
  });

  const native = (
    <select
      key="native"
      ref={nativeRef}
      className="metro-select-native"
      aria-hidden
      tabIndex={-1}
      name={name}
      form={form}
      required={required}
      disabled={disabledProp}
      multiple={multiple}
      value={nativeValue}
      onChange={() => {}}
    >
      {!multiple && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value} disabled={option.disabled}>
          {option.label}
        </option>
      ))}
    </select>
  );

  // The field is not a labelable element, so a click on its label moves focus to it the way a <label> would.
  const header = label ? (
    <span
      id={labelId}
      className="metro-select-label"
      onClick={() => {
        if (!disabled) fieldRef.current?.focus();
      }}
    >
      {label}
    </span>
  ) : null;

  const comboboxProps = {
    ref: fieldRef,
    role: "combobox",
    "aria-labelledby": labelledBy,
    "aria-label": labelledBy ? undefined : ariaLabel,
    "aria-describedby": ariaDescribedBy,
    "aria-haspopup": presentation === "page" ? ("dialog" as const) : ("listbox" as const),
    "aria-expanded": open,
    "aria-controls": open ? (presentation === "page" ? pageId : listId) : undefined,
    "aria-disabled": disabled || undefined,
    "aria-required": required || ariaRequired,
    "aria-invalid": invalid || undefined,
    onKeyDown: onFieldKeyDown,
    onBlur: () => {
      if (open && presentation === "inline") setOpen(false);
    },
    onMouseDown: (event: MouseEvent<HTMLDivElement>) => {
      if (disabled) event.preventDefault();
    },
  };

  if (presentation === "inline") {
    const showSummary = !open && (multiple || selectedIndex < 0);
    return (
      <div
        {...rest}
        id={id}
        ref={ref}
        style={rootStyle}
        className={classes("metro-select", "metro-select--inline", className)}
        data-disabled={disabled ? "" : undefined}
      >
        {header}
        <div
          {...comboboxProps}
          tabIndex={disabled ? undefined : 0}
          aria-activedescendant={activeId}
          className="metro-select-field"
          data-open={open ? "" : undefined}
          data-invalid={invalid ? "" : undefined}
          onClick={() => {
            if (!disabled && !open) {
              fieldRef.current?.focus({ preventScroll: true });
              setOpen(true);
            }
          }}
        >
          {!open && !showSummary && <span className="metro-visually-hidden">{fieldText}</span>}
          <div ref={inlineRef} className="metro-select-inline" inert={!open} aria-hidden={!open || undefined}>
            <div
              id={listId}
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the field itself expands to show these rows in place
              role="listbox"
              aria-labelledby={labelledBy}
              aria-label={labelledBy ? undefined : ariaLabel}
              aria-multiselectable={multiple || undefined}
              className="metro-select-inline-list"
            >
              {renderOptions("inline")}
            </div>
          </div>
          {showSummary && (
            <span className={classes("metro-select-inline-summary", !fieldText && "metro-select-placeholder")}>
              {fieldText || placeholder}
            </span>
          )}
        </div>
        {native}
      </div>
    );
  }

  const field = (
    <div
      {...comboboxProps}
      tabIndex={disabled ? undefined : 0}
      aria-activedescendant={presentation === "dropdown" ? activeId : undefined}
      className="metro-select-field"
      data-open={open ? "" : undefined}
      data-invalid={invalid ? "" : undefined}
      onClick={onFieldClick}
    >
      <span className={classes("metro-select-value", !fieldText && "metro-select-placeholder")}>
        {fieldText || placeholder}
      </span>
      {presentation === "dropdown" && <Icon name="down" className="metro-select-arrow" />}
    </div>
  );

  return (
    <div
      {...rest}
      id={id}
      ref={ref}
      style={rootStyle}
      className={classes(
        "metro-select",
        presentation === "page" ? "metro-select--page" : "metro-select--dropdown",
        className,
      )}
      data-disabled={disabled ? "" : undefined}
    >
      {header}
      {field}
      {presentation === "dropdown" && (
        <div
          ref={dropdownRef}
          popover={controlledDropdown ? "manual" : "auto"}
          inert={!open}
          className="metro-select-dropdown"
          onToggle={(event) => {
            if (event.newState === "closed" && open && !event.currentTarget.matches(":popover-open")) setOpen(false);
          }}
        >
          <div
            ref={listRef}
            id={listId}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the list opens over the field around the selected option
            role="listbox"
            aria-labelledby={labelledBy}
            aria-label={labelledBy ? undefined : ariaLabel}
            aria-multiselectable={multiple || undefined}
            className="metro-select-options"
          >
            {renderOptions("dropdown")}
          </div>
        </div>
      )}
      {presentation === "page" && (
        <PickerPage
          id={pageId}
          open={open}
          title={(pageTitle ?? labelText) || strings.chooseItem}
          strings={strings}
          motion="swivel"
          initialFocus={pageListRef}
          returnFocus={fieldRef}
          onShown={scrollActive}
          onCancel={() => setOpen(false)}
          onDone={
            multiple
              ? () => {
                  commit(draft);
                  setOpen(false);
                }
              : undefined
          }
        >
          <div
            ref={pageListRef}
            id={listId}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the full-screen page lists large rows with check boxes
            role="listbox"
            tabIndex={0}
            aria-labelledby={labelledBy}
            aria-label={labelledBy ? undefined : ariaLabel}
            aria-multiselectable={multiple || undefined}
            aria-activedescendant={activeId}
            className="metro-select-page-list"
            onKeyDown={onPageKeyDown}
          >
            {renderOptions("page")}
          </div>
        </PickerPage>
      )}
      {native}
    </div>
  );
}
