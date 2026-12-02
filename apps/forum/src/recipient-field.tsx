import { Combobox } from "@nmnmcc/metro-controls";
import { Icon } from "@nmnmcc/metro-core";
import { Menu, MenuItem } from "@nmnmcc/metro-overlays";
import { useId, useRef } from "react";
import type { KeyboardEvent, ReactElement } from "react";

import { parseRecipient } from "./draft.js";
import type { Person, RecipientFieldName } from "./model.js";
import { contacts } from "./seed.js";
import { sameAddress } from "./store.js";

/** A To, Cc or Bcc box: recipients as names, contact suggestions while typing, and a contact list. */
export function RecipientField({
  field,
  label,
  value,
  query,
  onQueryChange,
  onChange,
  error,
  initialFocus = false,
}: {
  field: RecipientFieldName;
  label: string;
  value: readonly Person[];
  query: string;
  onQueryChange: (query: string) => void;
  onChange: (next: Person[]) => void;
  error?: string | undefined;
  initialFocus?: boolean;
}): ReactElement {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const available = contacts.filter((contact) => !value.some((person) => sameAddress(person, contact)));
  const needle = query.trim().toLowerCase();
  const suggestions = needle
    ? available
        .filter(
          (contact) =>
            contact.name
              .toLowerCase()
              .split(/\s+/u)
              .some((part) => part.startsWith(needle)) ||
            contact.name.toLowerCase().startsWith(needle) ||
            contact.address.toLowerCase().startsWith(needle),
        )
        .slice(0, 6)
    : [];
  const add = (person: Person | null): boolean => {
    if (!person) return false;
    if (!value.some((item) => sameAddress(item, person))) onChange([...value, person]);
    onQueryChange("");
    return true;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if ((event.key === ";" || event.key === ",") && add(parseRecipient(query))) event.preventDefault();
    if (event.key === "Backspace" && query === "" && value.length > 0) onChange(value.slice(0, -1));
  };
  return (
    <div className="mail-recipients" data-invalid={error ? "" : undefined}>
      <label id={`${id}-label`} htmlFor={id} className="mail-field-label">
        {label}
      </label>
      {value.length > 0 && (
        <ul className="mail-recipient-list" aria-labelledby={`${id}-label`}>
          {value.map((person) => (
            <li key={person.address}>
              <button
                type="button"
                className="mail-recipient metro-target metro-press"
                title={`${person.address} — remove`}
                aria-label={`${person.name}, ${person.address}. Remove`}
                onClick={() => {
                  onChange(value.filter((item) => item !== person));
                  input.current?.focus();
                }}
              >
                {person.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mail-recipient-input">
        <Combobox<Person>
          id={id}
          ref={input}
          data-recipient-field={field}
          aria-labelledby={`${id}-label`}
          value={query}
          onValueChange={onQueryChange}
          autoComplete="off"
          suggestions={suggestions}
          getSuggestionText={(person) => person.name}
          getSuggestionKey={(person) => person.address}
          renderSuggestion={(person) => (
            <span className="mail-suggestion">
              <span>{person.name}</span>
              <span className="mail-suggestion-address">{person.address}</span>
            </span>
          )}
          replaceTextOnSelect={false}
          onSuggestionSelect={(person) => {
            add(person);
          }}
          onQuerySubmit={(text, suggestion) => {
            if (!suggestion) add(parseRecipient(text));
          }}
          onBlur={() => {
            add(parseRecipient(query));
          }}
          onKeyDown={onKeyDown}
          suggestionsLabel="Contacts"
          error={error}
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- a new message starts in the To box
          autoFocus={initialFocus}
        />
        <Menu
          placement="bottom"
          trigger={
            <button
              type="button"
              className="mail-add-contact metro-target"
              aria-label={`Add ${label} from contacts`}
              disabled={available.length === 0}
            >
              <Icon name="add" />
            </button>
          }
        >
          {available.slice(0, 12).map((contact) => (
            <MenuItem
              key={contact.address}
              onClick={() => {
                add(contact);
              }}
            >
              {contact.name}
            </MenuItem>
          ))}
        </Menu>
      </div>
    </div>
  );
}
