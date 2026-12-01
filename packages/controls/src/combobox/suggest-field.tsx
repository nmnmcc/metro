import { classes, useMetroPlatform } from "@nmnmcc/metro-core";
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  createAutocompleteController,
} from "@ui-sdk/react/autocomplete";
import type { AutocompleteController, AutocompleteSubmitDetails } from "@ui-sdk/react/autocomplete";
import { Fragment, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode, Ref } from "react";

import { FieldFrame, useFieldIds } from "../field/field.js";
import type { FieldProps } from "../field/field.js";
import { useFormReset } from "../field/form.js";
import { useForwardedRef } from "../field/use-ref-callback.js";
import { ProgressBar } from "../progress-bar/progress-bar.js";

/** One selectable entry of a suggestion list. */
export interface SuggestEntry {
  value: string;
  /** Text written into the box when the entry is selected. */
  text: string;
  /** Use the visible option contents as its accessible name while filling the field with `text`. */
  labelFromContent?: boolean;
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
  defaultValue: string | undefined;
  controller?: AutocompleteController;
  onTextChange: (text: string, reason: "input" | "reset") => void;
  groups: readonly SuggestGroup[];
  /** Keyboard highlight writes the entry's text into the box (desktop search box). */
  autocomplete: boolean;
  /** Enter with no highlighted entry selects the first one. */
  enterSelectsFirst?: boolean;
  onSelect: (entry: SuggestEntry) => void;
  onSubmit?: ((text: string, details: AutocompleteSubmitDetails) => void) | undefined;
  renderEndContent?: ((close: () => void) => ReactNode) | undefined;
  listLabel: string;
  /** Suggestions are on their way: show a loading row. */
  loading?: boolean;
  loadingLabel?: string;
  disabled: boolean | undefined;
}

/**
 * Free-text input with app-supplied suggestions in a top-layer list aligned to the field.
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
  defaultValue,
  controller: externalController,
  onTextChange,
  groups,
  autocomplete,
  enterSelectsFirst = false,
  onSelect,
  onSubmit,
  renderEndContent,
  listLabel,
  loading = false,
  loadingLabel = "Loading",
  disabled,
}: SuggestFieldProps): ReactElement {
  const platform = useMetroPlatform();
  const ids = useFieldIds(id, { label, description, error }, inputProps["aria-describedby"]);
  const entries = useMemo(() => groups.flatMap((group) => group.entries), [groups]);
  const byValue = useMemo(() => new Map(entries.map((entry) => [entry.value, entry])), [entries]);
  const [internalController] = useState(createAutocompleteController);
  const controller = externalController ?? internalController;
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);
  const [requestedOpen, setRequestedOpen] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  const field = useRef<HTMLInputElement | null>(null);
  const attachInput = useForwardedRef(inputRef, field);
  const open = requestedOpen && (entries.length > 0 || loading);
  const preview = autocomplete && open && highlight !== null ? byValue.get(highlight)?.text : undefined;
  const { name, form, required, readOnly, style, className: inputClass, ...input } = inputProps;
  const close = (): void => {
    setRequestedOpen(false);
    setHighlight(null);
  };
  useFormReset(field, () => {
    close();
    if (defaultValue !== undefined && text !== defaultValue) onTextChange(defaultValue, "reset");
  });

  const choose = (entry: SuggestEntry): void => {
    close();
    onSelect(entry);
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
      <Autocomplete
        controller={controller}
        value={text}
        onValueChange={(next, details) => {
          if (details.reason === "item-press") {
            const entry = details.item && byValue.get(details.item.value);
            details.cancel();
            if (entry) choose(entry);
          } else {
            setHighlight(null);
            // The UI SDK agent resolves an option's label to its value before requesting a change.
            const option = details.source === "agent" ? byValue.get(next) : undefined;
            onTextChange(option?.text ?? next, "input");
          }
        }}
        open={open}
        onOpenChange={(next, details) => {
          // A field action belongs to the anchor and may read the current suggestion before it submits.
          if (!next && details.reason === "outside-press" && anchor && details.event?.composedPath().includes(anchor)) {
            details.cancel();
            return;
          }
          if (next) setRequestedOpen(true);
          else close();
        }}
        onHighlight={setHighlight}
        status={loading ? "loading" : "idle"}
        filter={false}
        loop
        onSubmit={(queryText, details) => {
          close();
          onSubmit?.(queryText, details);
        }}
        {...(name !== undefined && { name })}
        {...(form !== undefined && { form })}
        {...(required !== undefined && { required })}
        {...(readOnly !== undefined && { readOnly })}
        {...(disabled !== undefined && { disabled })}
      >
        <div ref={setAnchor} className="metro-text-field-frame" data-invalid={error ? true : undefined}>
          <AutocompleteInput
            {...input}
            {...(style !== undefined && { style })}
            ref={attachInput}
            id={ids.control}
            type="search"
            enterKeyHint="search"
            aria-invalid={error ? true : input["aria-invalid"]}
            aria-describedby={ids.describedBy}
            aria-labelledby={ids.label ?? input["aria-labelledby"]}
            className={classes("metro-text-field-input", inputClass)}
            render={(props) => (
              <input {...props} value={preview ?? text} aria-autocomplete={autocomplete ? "both" : "list"} />
            )}
            onBlur={(event) => {
              input.onBlur?.(event);
              if (!open) close();
            }}
            onKeyDown={(event) => {
              input.onKeyDown?.(event);
              if (event.defaultPrevented || event.nativeEvent.isComposing) return;
              if (event.key === "Escape" && !open && requestedOpen) close();
              if (event.key !== "Enter" || !open) return;
              const key = controller.getHighlighted();
              const entry =
                key === null
                  ? enterSelectsFirst
                    ? entries.find((item) => !item.disabled)
                    : undefined
                  : byValue.get(key);
              // UI SDK sends a value change only when selection changes the text.
              if (!entry || entry.disabled || (key !== null && entry.text !== text)) return;
              event.preventDefault();
              choose(entry);
            }}
          />
          {renderEndContent?.(close)}
        </div>
        <AutocompleteContent anchor={anchor} align="start" sideOffset={0} className="metro-suggest-popover">
          {loading && (
            <div className="metro-suggest-loading">
              <ProgressBar indeterminate aria-label={loadingLabel} />
            </div>
          )}
          <AutocompleteList
            tabIndex={-1}
            aria-label={listLabel}
            hidden={entries.length === 0}
            className="metro-suggest-list"
            render={(props) => <div {...props} aria-labelledby={undefined} />}
          >
            {groups.map((group) =>
              group.label ? (
                <AutocompleteGroup key={group.id} className="metro-suggest-group">
                  <AutocompleteGroupLabel className="metro-suggest-separator">{group.label}</AutocompleteGroupLabel>
                  {suggestItems(group.entries, text, choose)}
                </AutocompleteGroup>
              ) : (
                <Fragment key={group.id}>{suggestItems(group.entries, text, choose)}</Fragment>
              ),
            )}
          </AutocompleteList>
        </AutocompleteContent>
      </Autocomplete>
    </FieldFrame>
  );
}

function suggestItems(
  entries: readonly SuggestEntry[],
  text: string,
  choose: (entry: SuggestEntry) => void,
): ReactNode {
  return entries.map((entry) => (
    <AutocompleteItem
      key={entry.value}
      value={entry.value}
      label={entry.text}
      className="metro-suggest-item"
      onClick={(event) => {
        if (entry.disabled || entry.text !== text) return;
        event.preventDefault();
        choose(entry);
      }}
      render={(props) => <div {...props} aria-label={entry.labelFromContent ? undefined : entry.text} />}
      {...(entry.disabled !== undefined && { disabled: entry.disabled })}
    >
      {entry.content}
    </AutocompleteItem>
  ));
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
