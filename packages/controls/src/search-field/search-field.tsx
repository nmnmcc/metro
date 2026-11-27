import { Icon, classes, useControllableState, useEvent } from "@nmnmcc/metro-core";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, Ref } from "react";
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
  /** Identifies the result to the app. */
  id: string;
  text: string;
  detail?: string;
  /** Image URL, shown at 40 × 40 px. */
  image?: string;
  /** Alternative text for the image. Omit when `text` already identifies the result. */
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
  /** The user changed the query text. */
  onQueryChange?: (queryText: string) => void;
  /** The user submitted a query: Enter, the search button, or a selected query suggestion. */
  onQuerySubmit?: (queryText: string) => void;
  /** The user selected a result suggestion. */
  onResultSelect?: (result: SearchResultSuggestion) => void;
  /** Enter selects the first suggestion when none is highlighted. Defaults to `false`. */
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
  /** Accessible name of the search button. */
  searchButtonLabel?: string;
  /** Accessible name of the suggestion list. */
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
 * Metro search field: an in-app search box with a search (magnifier) button at the inline end. Query
 * suggestions, labelled separators and result suggestions (image, text, detail) drop down below it. The arrow keys
 * write the highlighted suggestion into the box; Enter or the button submits the query, and selecting a result
 * suggestion opens that result.
 */
export function SearchField({
  id,
  ref,
  label,
  description,
  error,
  value,
  defaultValue = "",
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
  className,
  "aria-label": ariaLabel,
  ...inputProps
}: SearchFieldProps): ReactElement {
  const [text, setText] = useControllableState({ value, defaultValue, onChange: onValueChange });
  const input = useRef<HTMLInputElement | null>(null);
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
    let current: SuggestGroup & { entries: SuggestEntry[] } = { id: "group-0", entries: [] };
    runs.push(current);
    const source: readonly SearchSuggestion[] = text.trim() === "" && history.length > 0 ? history : suggestions;
    source.forEach((suggestion, index) => {
      if (typeof suggestion === "string" || suggestion.kind === "query") {
        const queryText = typeof suggestion === "string" ? suggestion : suggestion.text;
        current.entries.push({
          value: `query:${index}`,
          text: queryText,
          content: <span className="metro-suggest-text">{highlightMatch(queryText, text)}</span>,
        });
      } else if (suggestion.kind === "separator") {
        current = { id: `group-${index + 1}`, label: suggestion.label, entries: [] };
        runs.push(current);
      } else {
        const key = `result:${index}`;
        found.set(key, suggestion);
        current.entries.push({
          value: key,
          text: suggestion.text,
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

  // Type to search: printable keys typed outside any editable field go to the search box.
  useEffect(() => {
    if (!typeToSearch || disabled) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.length !== 1 || event.key === " ") return;
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        active.closest(
          "input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='dialog'], [role='slider'], [role='listbox'], [role='grid']",
        )
      )
        return;
      const box = input.current;
      if (!box) return;
      // Move the keystroke into the box ourselves: engines differ on whether a key that moves focus mid-event
      // also lands in the newly focused field.
      event.preventDefault();
      box.focus();
      typed(box.value + event.key);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [typeToSearch, disabled, typed]);

  return (
    <SuggestField
      id={id}
      inputRef={attach}
      inputProps={{ ...inputProps, "aria-label": ariaLabel ?? (label ? undefined : searchButtonLabel) }}
      className={classes("metro-search-field", className)}
      label={label}
      description={description}
      error={error}
      disabled={disabled}
      text={text}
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
        if (entry.text !== text) {
          setText(entry.text);
          onQueryChange?.(entry.text);
        }
        submit(entry.text);
      }}
      onSubmit={submit}
      endContent={
        <button
          type="button"
          tabIndex={-1}
          aria-label={searchButtonLabel}
          disabled={disabled}
          className="metro-text-field-button metro-search-field-button"
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => submit(input.current?.value ?? text)}
        >
          <Icon name="search" />
        </button>
      }
    />
  );
}
