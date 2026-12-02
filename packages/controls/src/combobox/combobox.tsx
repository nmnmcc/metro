import { Icon, classes, useControllableState, useEvent } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode, Ref } from "react";

import type { FieldProps } from "../field/field.js";
import { SuggestField, highlightMatch } from "./suggest-field.js";
import type { SuggestGroup, SuggestInputProps } from "./suggest-field.js";

/** Why the query text changed. Ask for new suggestions only on `"input"`. */
export type QueryChangeReason = "input" | "programmatic" | "suggestion";

export interface ComboboxProps<T = string> extends FieldProps, SuggestInputProps {
  ref?: Ref<HTMLInputElement>;
  /** The query text. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /**
   * Suggestions for the current text. Update them in `onQueryChange`. A promise (for example from a fetch started
   * in `onQueryChange`) shows a loading row and keeps the previous suggestions until it resolves; typing stays
   * responsive meanwhile.
   */
  suggestions: readonly T[] | Promise<readonly T[]>;
  /** Text of a suggestion. The default is `String`. */
  getSuggestionText?: (suggestion: T) => string;
  /** A key that stays the same for a suggestion. The default is its position and text. */
  getSuggestionKey?: (suggestion: T) => string;
  /** Content of a suggestion row. The default is the text with the typed part in bold. */
  renderSuggestion?: (suggestion: T, queryText: string) => ReactNode;
  /** Selecting a suggestion writes its text into the box. `true` by default. */
  replaceTextOnSelect?: boolean;
  /** The text changed, with the reason. */
  onQueryChange?: (queryText: string, reason: QueryChangeReason) => void;
  /** The user selected a suggestion (tap, click, or Enter on the highlighted one). */
  onSuggestionSelect?: (suggestion: T) => void;
  /**
   * The user submitted the query: Enter, the submit button, or a selected suggestion (passed as `suggestion`; `null`
   * when they submitted their own text).
   */
  onQuerySubmit?: (queryText: string, suggestion: T | null) => void;
  /** An icon button at the inline end that submits the query. */
  submitIcon?: IconName;
  /** Name that assistive technology reads for the submit button. */
  submitLabel?: string;
  /** Name that assistive technology reads for the suggestion list. */
  suggestionsLabel?: string;
  /** Spoken and shown while a suggestion promise is pending. */
  loadingLabel?: string;
}

/**
 * Metro combobox: a text field that shows a live list of app-supplied suggestions directly below it as the user
 * types. The arrow keys move through the list; a tap, click or Enter selects a suggestion
 * (`onSuggestionSelect`, then `onQuerySubmit`), and Enter on the typed text submits it.
 */
export function Combobox<T = string>({
  id,
  ref,
  label,
  description,
  error,
  value,
  defaultValue,
  onValueChange,
  suggestions,
  getSuggestionText = String,
  getSuggestionKey,
  renderSuggestion,
  replaceTextOnSelect = true,
  onQueryChange,
  onSuggestionSelect,
  onQuerySubmit,
  submitIcon,
  submitLabel = "Search",
  suggestionsLabel = "Suggestions",
  loadingLabel = "Loading suggestions",
  disabled,
  className,
  ...inputProps
}: ComboboxProps<T>): ReactElement {
  const [text, setInnerText] = useControllableState({
    value,
    defaultValue: defaultValue ?? "",
    onChange: onValueChange,
  });
  // Text this control produced itself; any other change of a controlled `value` is a programmatic change.
  const produced = useRef(text);
  const setText = (next: string): void => {
    produced.current = next;
    setInnerText(next);
  };
  const programmatic = useEvent((queryText: string) => onQueryChange?.(queryText, "programmatic"));
  useEffect(() => {
    if (value === undefined || value === produced.current) return;
    produced.current = value;
    programmatic(value);
  }, [value, programmatic]);

  const { items, loading } = useSettled(suggestions);
  const byKey = useMemo(() => {
    const map = new Map<string, T>();
    items.forEach((suggestion, index) => {
      map.set(getSuggestionKey?.(suggestion) ?? `${index}:${getSuggestionText(suggestion)}`, suggestion);
    });
    return map;
  }, [items, getSuggestionKey, getSuggestionText]);
  const groups = useMemo<SuggestGroup[]>(
    () => [
      {
        id: "suggestions",
        entries: Array.from(byKey, ([key, suggestion]) => ({
          value: key,
          text: getSuggestionText(suggestion),
          content: renderSuggestion?.(suggestion, text) ?? (
            <span className="metro-suggest-text">{highlightMatch(getSuggestionText(suggestion), text)}</span>
          ),
        })),
      },
    ],
    [byKey, getSuggestionText, renderSuggestion, text],
  );

  const submit = (queryText: string, suggestion: T | null): void => onQuerySubmit?.(queryText, suggestion);

  return (
    <SuggestField
      id={id}
      inputRef={ref}
      inputProps={inputProps}
      className={classes("metro-combobox", className)}
      label={label}
      description={description}
      error={error}
      disabled={disabled}
      text={text}
      defaultValue={value === undefined ? (defaultValue ?? "") : defaultValue}
      onTextChange={(next, reason) => {
        setText(next);
        onQueryChange?.(next, reason === "reset" ? "programmatic" : "input");
      }}
      groups={groups}
      autocomplete={false}
      listLabel={suggestionsLabel}
      loading={loading}
      loadingLabel={loadingLabel}
      onSelect={(entry) => {
        const suggestion = byKey.get(entry.value);
        if (suggestion === undefined) return;
        onSuggestionSelect?.(suggestion);
        const queryText = replaceTextOnSelect ? entry.text : text;
        if (replaceTextOnSelect && entry.text !== text) {
          setText(entry.text);
          onQueryChange?.(entry.text, "suggestion");
        }
        submit(queryText, suggestion);
      }}
      onSubmit={
        onQuerySubmit &&
        ((queryText, { event }) => {
          event?.preventDefault();
          submit(queryText, null);
        })
      }
      renderEndContent={
        submitIcon
          ? (close) => (
              <button
                type={onQuerySubmit ? "button" : "submit"}
                form={inputProps.form}
                aria-label={submitLabel}
                disabled={disabled}
                className="metro-text-field-button metro-combobox-submit"
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => {
                  close();
                  submit(text, null);
                }}
              >
                <Icon name={submitIcon} />
              </button>
            )
          : undefined
      }
    />
  );
}

/** The latest settled suggestions: an array as is, or what a promise resolved to (the previous items meanwhile). */
function useSettled<T>(source: readonly T[] | Promise<readonly T[]>): { items: readonly T[]; loading: boolean } {
  const pending = !isSuggestionArray(source);
  const [settled, setSettled] = useState<{ source: typeof source | null; items: readonly T[] }>(() => ({
    source: pending ? null : source,
    items: pending ? [] : source,
  }));
  if (!pending && source !== settled.source) setSettled({ source, items: source });
  useEffect(() => {
    if (!pending) return;
    let current = true;
    const settle = async (): Promise<void> => {
      const items = await source.catch(() => []);
      if (current) setSettled({ source, items });
    };
    void settle();
    return () => {
      current = false;
    };
  }, [pending, source]);
  return pending ? { items: settled.items, loading: settled.source !== source } : { items: source, loading: false };
}

function isSuggestionArray<T>(source: readonly T[] | Promise<readonly T[]>): source is readonly T[] {
  return Array.isArray(source);
}
