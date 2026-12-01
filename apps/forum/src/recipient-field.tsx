import { Combobox } from "@nmnmcc/metro-controls";
import { Icon } from "@nmnmcc/metro-core";
import { Menu, MenuItem } from "@nmnmcc/metro-overlays";
import { useId, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";

import type { Person } from "./model.js";
import { contacts } from "./seed.js";
import { sameAddress } from "./store.js";

const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u;

function parseRecipient(text: string): Person | null {
  const trimmed = text.trim().replace(/[;,]$/u, "").trim();
  if (!trimmed) return null;
  const named = /^(?<name>.*?)\s*<(?<address>[^>]+)>$/u.exec(trimmed);
  const address = (named?.groups?.["address"] ?? trimmed).trim();
  if (!emailPattern.test(address)) return null;
  const known = contacts.find((contact) => contact.address.toLowerCase() === address.toLowerCase());
  const name = named?.groups?.["name"]?.trim();
  return known ?? { name: name === undefined || name === "" ? address : name, address };
}

/** A To, Cc or Bcc box: recipients as names, contact suggestions while typing, and a contact list. */
export function RecipientField({
  label,
  value,
  onChange,
  error,
  initialFocus = false,
}: {
  label: string;
  value: readonly Person[];
  onChange: (next: Person[]) => void;
  error?: string | undefined;
  initialFocus?: boolean;
}): ReactElement {
  const id = useId();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const suggestions = needle
    ? contacts
        .filter(
          (contact) =>
            !value.some((person) => sameAddress(person, contact)) &&
            (contact.name
              .toLowerCase()
              .split(/\s+/u)
              .some((part) => part.startsWith(needle)) ||
              contact.address.toLowerCase().startsWith(needle)),
        )
        .slice(0, 6)
    : [];
  const add = (person: Person | null): boolean => {
    if (!person) return false;
    if (!value.some((item) => sameAddress(item, person))) onChange([...value, person]);
    setQuery("");
    return true;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if ((event.key === ";" || event.key === ",") && add(parseRecipient(query))) event.preventDefault();
    if (event.key === "Backspace" && query === "" && value.length > 0) onChange(value.slice(0, -1));
  };
  return (
    <div className="mail-recipients" data-invalid={error ? "" : undefined}>
      <span id={`${id}-label`} className="mail-field-label">
        {label}
      </span>
      {value.length > 0 && (
        <ul className="mail-recipient-list" aria-labelledby={`${id}-label`}>
          {value.map((person) => (
            <li key={person.address}>
              <button
                type="button"
                className="mail-recipient metro-press"
                title={`${person.address} — remove`}
                aria-label={`${person.name}, ${person.address}. Remove`}
                onClick={() => onChange(value.filter((item) => item !== person))}
              >
                {person.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mail-recipient-input">
        <Combobox<Person>
          aria-labelledby={`${id}-label`}
          value={query}
          onValueChange={setQuery}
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
            <button type="button" className="mail-add-contact metro-target" aria-label={`Add ${label} from contacts`}>
              <Icon name="add" />
            </button>
          }
        >
          {contacts
            .filter((contact) => !value.some((person) => sameAddress(person, contact)))
            .slice(0, 12)
            .map((contact) => (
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
