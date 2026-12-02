import { Icon, classes, useControllableState, useEvent } from "@nmnmcc/metro-core";
import { createAutocompleteController } from "@ui-sdk/react/autocomplete";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, Ref } from "react";
import { flushSync } from "react-dom";

import { SuggestField, highlightMatch } from "../combobox/suggest-field.js";
import type { SuggestEntry, SuggestGroup, SuggestInputProps } from "../combobox/suggest-field.js";
import type { FieldProps } from "../field/field.js";
import { useForwardedRef } from "../field/use-ref-callback.js";

/** A query suggestion: selecting it submits that query. */
export interface SearchQuerySuggestion {
  kind: "query";
  text: string;
}

/** A labelled divider that starts a new group of suggestions. */
export interface SearchSeparator {
  kind: "separator";
  label: string;
}

/** A result suggestion: selecting it opens the result (`onResultSelect`) instead of submitting a query. */
export interface SearchResultSuggestion {
  kind: "result";
  /** Names the result to the app. */
  id: string;
  text: string;
  detail?: string;
  /** Image URL, shown at 40 × 40 px. */
  image?: string;
  /** Alternative text for the image. Omit when `text` already names the result. */
  imageAlt?: string;
}

/** A search suggestion. A plain string is a query suggestion. */
export type SearchSuggestion = string | SearchQuerySuggestion | SearchSeparator | SearchResultSuggestion;

export interface SearchFieldProps extends FieldProps, SuggestInputProps {
  ref?: Ref<HTMLInputElement>;
  /** The query text. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Suggestions for the current query. Supply them from `onQueryChange`. */
  suggestions?: readonly SearchSuggestion[];
  /** The text changed as the user entered a query. */
  onQueryChange?: (queryText: string) => void;
  /** The user submitted a query: Enter, the search button, or a selected query suggestion. */
  onQuerySubmit?: (queryText: string) => void;
  /** The user selected a result suggestion. */
  onResultSelect?: (result: SearchResultSuggestion) => void;
  /** Enter selects the first suggestion when none is highlighted. `false` by default. */
  enterSelectsFirst?: boolean;
  /** Type to search: printable keys typed while no other text field has focus go into this box. */
  typeToSearch?: boolean;
  /**
   * Remembers submitted queries (in `localStorage`, under `historyKey`) and offers them while the box is empty.
   * Off by default, so queries are stored only when an app opts in.
   */
  history?: boolean;
  /** Keeps separate histories for different searches in one app. */
  historyKey?: string;
  /** Name that assistive technology reads for the search button. */
  searchButtonLabel?: string;
  /** Name that assistive technology reads for the suggestion list. */
  suggestionsLabel?: string;
}

const historySize = 5;
const noSuggestions: readonly SearchSuggestion[] = [];

function readHistory(key: string): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Put a search button with a magnifying glass at the end of the field. Show query suggestions, named separators,
 * and result suggestions below the field. A result can show an image, text, and detail. Arrow keys copy the
 * highlighted suggestion into the field. Enter or the button sends the query. Choosing a result opens it.
 */
export function SearchField({
  id,
  ref,
  label,
  description,
  error,
  value,
  defaultValue,
  onValueChange,
  suggestions = noSuggestions,
  onQueryChange,
  onQuerySubmit,
  onResultSelect,
  enterSelectsFirst = false,
  typeToSearch = false,
  history: historyEnabled = false,
  historyKey = "default",
  searchButtonLabel = "Search",
  suggestionsLabel = "Search suggestions",
  disabled,
  readOnly,
  className,
  "aria-label": ariaLabel,
  ...inputProps
}: SearchFieldProps): ReactElement {
  const [text, setText] = useControllableState({ value, defaultValue: defaultValue ?? "", onChange: onValueChange });
  const [controller] = useState(createAutocompleteController);
  const input = useRef<HTMLInputElement | null>(null);
  const searchButton = useRef<HTMLButtonElement | null>(null);
  const attach = useForwardedRef(ref, input);
  const storageKey = `metro-search-history:${historyKey}`;
  const source = historyEnabled ? storageKey : null;
  const [history, setHistory] = useState<string[]>(() => (source === null ? [] : readHistory(source)));
  const [historySource, setHistorySource] = useState(source);
  if (historySource !== source) {
    setHistorySource(source);
    setHistory(source === null ? [] : readHistory(source));
  }

  const { groups, results } = useMemo(() => {
    const runs: SuggestGroup[] = [];
    const found = new Map<string, SearchResultSuggestion>();
    const occurrences = new Map<string, number>();
    const itemValue = (kind: "query" | "result", identity: string): string => {
      const key = `${kind}:${encodeURIComponent(JSON.stringify(identity))}`;
      const occurrence = occurrences.get(key) ?? 0;
      occurrences.set(key, occurrence + 1);
      return `${key}:${occurrence}`;
    };
    let current: SuggestGroup & { entries: SuggestEntry[] } = { id: "group-0", entries: [] };
    runs.push(current);
    const visibleSuggestions = text.trim() === "" && history.length > 0 ? history : suggestions;
    visibleSuggestions.forEach((suggestion, index) => {
      if (typeof suggestion === "string" || suggestion.kind === "query") {
        const queryText = typeof suggestion === "string" ? suggestion : suggestion.text;
        current.entries.push({
          value: itemValue("query", queryText),
          text: queryText,
          content: <span className="metro-suggest-text">{highlightMatch(queryText, text)}</span>,
        });
      } else if (suggestion.kind === "separator") {
        current = { id: `group-${index + 1}`, label: suggestion.label, entries: [] };
        runs.push(current);
      } else {
        const key = itemValue("result", suggestion.id);
        found.set(key, suggestion);
        current.entries.push({
          value: key,
          text: suggestion.text,
          labelFromContent: true,
          content: (
            <span className="metro-suggest-result">
              {suggestion.image && (
                <img src={suggestion.image} alt={suggestion.imageAlt ?? ""} className="metro-suggest-result-image" />
              )}
              <span className="metro-suggest-result-text">
                <span className="metro-suggest-text">{highlightMatch(suggestion.text, text)}</span>
                {suggestion.detail && <span className="metro-suggest-detail">{suggestion.detail}</span>}
              </span>
            </span>
          ),
        });
      }
    });
    return { groups: runs, results: found };
  }, [suggestions, history, text]);

  const submit = (queryText: string): void => {
    if (historyEnabled && queryText.trim()) {
      const next = [queryText, ...history.filter((item) => item !== queryText)].slice(0, historySize);
      setHistory(next);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Storage can be unavailable (private browsing); the history then lasts for this page only.
      }
    }
    onQuerySubmit?.(queryText);
  };

  const typed = useEvent((next: string): void => {
    setText(next);
    onQueryChange?.(next);
  });

  function submitSuggestion(queryText: string): void {
    if (onQuerySubmit || !input.current?.form) {
      if (queryText !== text) typed(queryText);
      submit(queryText);
      return;
    }
    // Form validation and FormData must see the committed value, even when the preview differed.
    flushSync(() => {
      if (queryText !== text) typed(queryText);
      submit(queryText);
    });
    const button = searchButton.current;
    if (button?.type === "submit" && !button.matches(":disabled")) button.form?.requestSubmit(button);
  }

  // Type to search: printable keys typed outside any editable field go to the search box.
  useEffect(() => {
    const document = input.current?.ownerDocument;
    if (!typeToSearch || disabled || readOnly || !document) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!/^\S$/u.test(event.key)) return;
      if (
        document.activeElement?.closest(
          "input, textarea, select, dialog, [contenteditable]:not([contenteditable='false']), [role='dialog'], [role='slider'], [role='listbox'], [role='grid']",
        )
      )
        return;
      const box = input.current;
      if (!box || box.matches(":disabled")) return;
      // Move the keystroke into the box ourselves: engines differ on whether a key that moves focus mid-event
      // also lands in the newly focused field.
      box.focus();
      if (!box.matches(":focus")) return;
      event.preventDefault();
      typed(box.value + event.key);
      controller.setOpen(true, { reason: "input-change", event });
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [controller, disabled, readOnly, typeToSearch, typed]);

  return (
    <SuggestField
      id={id}
      inputRef={attach}
      inputProps={{ ...inputProps, readOnly, "aria-label": ariaLabel ?? (label ? undefined : searchButtonLabel) }}
      className={classes("metro-search-field", className)}
      label={label}
      description={description}
      error={error}
      disabled={disabled}
      text={text}
      defaultValue={value === undefined ? (defaultValue ?? "") : defaultValue}
      controller={controller}
      onTextChange={typed}
      groups={groups}
      autocomplete
      enterSelectsFirst={enterSelectsFirst}
      listLabel={suggestionsLabel}
      onSelect={(entry) => {
        const result = results.get(entry.value);
        if (result) {
          onResultSelect?.(result);
          return;
        }
        submitSuggestion(entry.text);
      }}
      onSubmit={(queryText, { event }) => {
        if (onQuerySubmit) event?.preventDefault();
        submit(queryText);
      }}
      renderEndContent={(close) => (
        <button
          ref={searchButton}
          type={onQuerySubmit ? "button" : "submit"}
          form={inputProps.form}
          tabIndex={-1}
          aria-label={searchButtonLabel}
          disabled={disabled}
          className="metro-text-field-button metro-search-field-button"
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => {
            const queryText = input.current?.value ?? text;
            if (queryText !== text) typed(queryText);
            close();
            submit(queryText);
          }}
        >
          <Icon name="search" />
        </button>
      )}
    />
  );
}
