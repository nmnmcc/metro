import { classes, useMetroDirection, useMetroPlatform } from "@nmnmcc/metro-core";
import * as combobox from "@zag-js/combobox";
import { normalizeProps, useMachine } from "@zag-js/react";
import { Fragment, useLayoutEffect, useMemo, useRef } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, ReactElement, ReactNode, Ref } from "react";
import { FieldFrame, useFieldIds } from "../field/field.js";
import { ProgressBar } from "../progress-bar/progress-bar.js";
import type { FieldProps } from "../field/field.js";

/** One selectable entry of a suggestion list. */
export interface SuggestEntry {
  value: string;
  /** Text written into the box when the entry is selected. */
  text: string;
  disabled?: boolean;
  content: ReactNode;
}

/** A run of entries, optionally introduced by a labelled separator. */
export interface SuggestGroup {
  id: string;
  label?: string | undefined;
  entries: readonly SuggestEntry[];
}

export type SuggestInputProps = Omit<
  ComponentPropsWithRef<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "size" | "children" | "ref" | "dir"
>;

export interface SuggestFieldProps extends FieldProps {
  id: string | undefined;
  inputRef: Ref<HTMLInputElement> | undefined;
  inputProps: SuggestInputProps;
  className: string;
  text: string;
  onTextChange: (text: string) => void;
  groups: readonly SuggestGroup[];
  /** Keyboard highlight writes the entry's text into the box (desktop search box). */
  autocomplete: boolean;
  /** Enter with no highlighted entry selects the first one. */
  enterSelectsFirst?: boolean;
  onSelect: (entry: SuggestEntry) => void;
  onSubmit: (text: string) => void;
  endContent?: ReactNode;
  listLabel: string;
  /** Suggestions are on their way: show a loading row. */
  loading?: boolean;
  loadingLabel?: string;
  disabled: boolean | undefined;
}

/**
 * Text box with a live suggestion list (Zag combobox for the keyboard and ARIA model). Suggestions come from the
 * app as the user types; nothing is filtered here. The list is a manual popover in the top layer, placed under
 * the box with CSS anchor positioning (flipping above it when there is no room below).
 */
export function SuggestField({
  id,
  inputRef,
  inputProps,
  className,
  label,
  description,
  error,
  text,
  onTextChange,
  groups,
  autocomplete,
  enterSelectsFirst = false,
  onSelect,
  onSubmit,
  endContent,
  listLabel,
  loading = false,
  loadingLabel = "Loading",
  disabled,
}: SuggestFieldProps): ReactElement {
  const dir = useMetroDirection();
  const platform = useMetroPlatform();
  const ids = useFieldIds(id, { label, description, error }, inputProps["aria-describedby"]);
  const entries = useMemo(() => groups.flatMap((group) => group.entries), [groups]);
  const collection = useMemo(
    () =>
      combobox.collection<SuggestEntry>({
        items: entries,
        itemToValue: (entry) => entry.value,
        itemToString: (entry) => entry.text,
        isItemDisabled: (entry) => entry.disabled ?? false,
      }),
    [entries],
  );
  const byValue = useMemo(() => new Map(entries.map((entry) => [entry.value, entry])), [entries]);

  const service = useMachine(combobox.machine as combobox.Machine<SuggestEntry>, {
    id: ids.control,
    ids: { input: ids.control, label: ids.label ?? `${ids.control}-label` },
    dir,
    collection,
    inputValue: text,
    value: [],
    disabled,
    invalid: Boolean(error),
    allowCustomValue: true,
    inputBehavior: autocomplete ? "autocomplete" : "none",
    selectionBehavior: "preserve",
    openOnClick: false,
    openOnKeyPress: true,
    loopFocus: true,
    loading,
    translations: { triggerLabel: listLabel },
    onInputValueChange: ({ inputValue, reason }) => {
      // Typed text is reported synchronously by the input's own change handler (below), so the controlled value
      // never lags a keystroke. Only machine-driven changes (clearing) are forwarded here.
      if (reason === "clear-trigger") onTextChange(inputValue);
    },
    onSelect: ({ itemValue }) => {
      const entry = byValue.get(itemValue);
      if (entry) onSelect(entry);
    },
  });
  const api = combobox.connect(service, normalizeProps);
  const { defaultValue: _initialValue, ...zagInput } = api.getInputProps();
  const open = api.open && (entries.length > 0 || loading);
  const highlighted = autocomplete && open && api.highlightedValue ? byValue.get(api.highlightedValue) : undefined;

  // The list lives in the top layer while open, so no ancestor can clip it.
  const popover = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const element = popover.current;
    if (!element || typeof element.showPopover !== "function") return;
    const shown = element.matches(":popover-open");
    if (open && !shown) element.showPopover();
    else if (!open && shown) element.hidePopover();
  }, [open]);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    inputProps.onKeyDown?.(event);
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && !(api.open && api.highlightedValue)) {
      const first = entries.find((entry) => !entry.disabled);
      event.preventDefault();
      api.setOpen(false);
      if (enterSelectsFirst && open && first) onSelect(first);
      else onSubmit(event.currentTarget.value);
      return;
    }
    zagInput.onKeyDown?.(event);
  };

  return (
    <FieldFrame
      ids={ids}
      label={label}
      description={description}
      error={error}
      disabled={disabled}
      className={classes("metro-text-field", "metro-suggest", className)}
      data-platform={platform}
    >
      <div {...api.getRootProps()} className="metro-suggest-root">
        <div {...api.getControlProps()} className="metro-text-field-frame" data-invalid={error ? true : undefined}>
          <input
            {...zagInput}
            {...inputProps}
            role="combobox"
            value={highlighted?.text ?? text}
            onChange={(event) => {
              onTextChange(event.currentTarget.value);
              zagInput.onChange?.(event);
              if (!api.open && event.currentTarget.value.trim()) api.setOpen(true);
            }}
            aria-expanded={open}
            aria-invalid={error ? true : inputProps["aria-invalid"]}
            disabled={disabled}
            autoComplete="off"
            ref={inputRef}
            id={ids.control}
            type="search"
            enterKeyHint="search"
            aria-describedby={ids.describedBy}
            aria-labelledby={ids.label ?? inputProps["aria-labelledby"]}
            aria-label={inputProps["aria-label"]}
            className={classes("metro-text-field-input", inputProps.className)}
            onKeyDown={onKeyDown}
            onBlur={(event) => {
              zagInput.onBlur?.(event);
              inputProps.onBlur?.(event);
            }}
            onFocus={(event) => {
              zagInput.onFocus?.(event);
              inputProps.onFocus?.(event);
            }}
          />
          {endContent}
        </div>
        <div ref={popover} popover="manual" className="metro-suggest-popover">
          {loading && (
            <div className="metro-suggest-loading">
              <ProgressBar indeterminate aria-label={loadingLabel} />
            </div>
          )}
          <div
            {...api.getContentProps()}
            aria-labelledby={undefined}
            aria-label={listLabel}
            hidden={!open || entries.length === 0}
            className="metro-suggest-list"
          >
            {groups.map((group) =>
              group.entries.length === 0 && !group.label ? null : group.label ? (
                <div key={group.id} {...api.getItemGroupProps({ id: group.id })} className="metro-suggest-group">
                  <div {...api.getItemGroupLabelProps({ htmlFor: group.id })} className="metro-suggest-separator">
                    <span>{group.label}</span>
                  </div>
                  {group.entries.map((entry) => (
                    <SuggestItem key={entry.value} api={api} entry={entry} />
                  ))}
                </div>
              ) : (
                <Fragment key={group.id}>
                  {group.entries.map((entry) => (
                    <SuggestItem key={entry.value} api={api} entry={entry} />
                  ))}
                </Fragment>
              ),
            )}
          </div>
        </div>
      </div>
    </FieldFrame>
  );
}

function SuggestItem({ api, entry }: { api: combobox.Api; entry: SuggestEntry }): ReactElement {
  return (
    <div
      {...api.getItemProps({ item: entry, persistFocus: true })}
      aria-label={entry.text}
      className="metro-suggest-item"
    >
      {entry.content}
    </div>
  );
}

/** Splits `text` around the first case-insensitive match of `query`, so the typed part stands out. */
export function highlightMatch(text: string, query: string): ReactNode {
  const needle = query.trim().toLocaleLowerCase();
  const at = needle ? text.toLocaleLowerCase().indexOf(needle) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <span className="metro-suggest-hit">{text.slice(at, at + needle.length)}</span>
      {text.slice(at + needle.length)}
    </>
  );
}
