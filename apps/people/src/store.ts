import { useSyncExternalStore } from "react";

import { me as seedMe, myPosts, posts as seedPosts, seedContacts } from "./data.js";
import type { Comment, Contact, NetworkId, Post } from "./data.js";

export type SortOrder = "first" | "last";
export type ThemeChoice = "system" | "light" | "dark";

export interface Settings {
  readonly sortBy: SortOrder;
  readonly hiddenNetworks: readonly NetworkId[];
  readonly connected: readonly NetworkId[];
  readonly onlineOnly: boolean;
  readonly theme: ThemeChoice;
}

export interface PeopleState {
  readonly contacts: readonly Contact[];
  readonly me: Contact;
  readonly settings: Settings;
  readonly liked: readonly string[];
  readonly comments: Readonly<Record<string, readonly Comment[]>>;
}

const storageKey = "metro-people-state-v1";

const initial: PeopleState = {
  contacts: seedContacts,
  me: seedMe,
  settings: {
    sortBy: "first",
    hiddenNetworks: [],
    connected: ["friendly", "chirp", "workline"],
    onlineOnly: false,
    theme: "system",
  },
  liked: [],
  comments: {},
};

function load(): PeopleState {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return initial;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- this app wrote the saved state itself
    const saved = JSON.parse(raw) as Partial<PeopleState> | null;
    if (!saved || typeof saved !== "object") return initial;
    return {
      ...initial,
      ...saved,
      settings: { ...initial.settings, ...saved.settings },
    };
  } catch {
    return initial;
  }
}

let state: PeopleState = load();
const listeners = new Set<() => void>();

function update(change: (current: PeopleState) => PeopleState): void {
  state = change(state);
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Without storage the changes last until the page reloads.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function patch<T extends object>(value: T, change: Partial<T>): T {
  return { ...value, ...change };
}

export function usePeople(): PeopleState {
  return useSyncExternalStore(subscribe, () => state);
}

export function peopleState(): PeopleState {
  return state;
}

export function displayName(contact: Contact): string {
  const name = [contact.prefix, contact.first, contact.middle, contact.last, contact.suffix]
    .filter(Boolean)
    .join(" ")
    .trim();
  return (
    [name, contact.nickname, contact.company, contact.emails[0]?.value, contact.phones[0]?.value].find(Boolean) ??
    "Unnamed"
  );
}

export function sortName(contact: Contact, order: SortOrder): string {
  const parts = order === "last" ? [contact.last, contact.first] : [contact.first, contact.last];
  return parts.filter(Boolean).join(" ") || displayName(contact);
}

export function groupKey(contact: Contact, order: SortOrder): string {
  const letter = sortName(contact, order).normalize("NFD").charAt(0).toUpperCase();
  return /[A-Z]/u.test(letter) ? letter : "#";
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

export function compareContacts(order: SortOrder): (left: Contact, right: Contact) => number {
  return (left, right) => {
    const leftKey = groupKey(left, order);
    const rightKey = groupKey(right, order);
    if (leftKey !== rightKey) return leftKey === "#" ? -1 : rightKey === "#" ? 1 : collator.compare(leftKey, rightKey);
    return collator.compare(sortName(left, order), sortName(right, order));
  };
}

export function visibleContacts(people: PeopleState): Contact[] {
  const { hiddenNetworks, connected, onlineOnly, sortBy } = people.settings;
  return people.contacts
    .filter((contact) => {
      if (
        contact.account !== "mailbox" &&
        (hiddenNetworks.includes(contact.account) || !connected.includes(contact.account))
      )
        return false;
      return !onlineOnly || contact.online;
    })
    .toSorted(compareContacts(sortBy));
}

export function findContact(people: PeopleState, id: string): Contact | undefined {
  return id === "me" ? people.me : people.contacts.find((contact) => contact.id === id);
}

export function findPost(id: string): Post | undefined {
  return seedPosts.find((item) => item.id === id) ?? myPosts.find((item) => item.id === id);
}

export function saveContact(contact: Contact): void {
  update((current) =>
    contact.id === "me"
      ? { ...current, me: contact }
      : current.contacts.some((item) => item.id === contact.id)
        ? { ...current, contacts: current.contacts.map((item) => (item.id === contact.id ? contact : item)) }
        : { ...current, contacts: [...current.contacts, contact] },
  );
}

export function deleteContact(id: string): void {
  update((current) => ({
    ...current,
    contacts: current.contacts
      .filter((item) => item.id !== id)
      .map((item) =>
        item.linked.includes(id) ? patch(item, { linked: item.linked.filter((other) => other !== id) }) : item,
      ),
  }));
}

export function setFavorite(id: string, favorite: boolean): void {
  update((current) => ({
    ...current,
    contacts: current.contacts.map((item) => (item.id === id ? patch(item, { favorite }) : item)),
  }));
}

export function setLinked(id: string, other: string, linked: boolean): void {
  update((current) => ({
    ...current,
    contacts: current.contacts.map((item) => {
      if (item.id !== id && item.id !== other) return item;
      const partner = item.id === id ? other : id;
      const rest = item.linked.filter((entry) => entry !== partner);
      return { ...item, linked: linked ? [...rest, partner] : rest };
    }),
  }));
}

export function updateSettings(change: Partial<Settings>): void {
  update((current) => ({ ...current, settings: { ...current.settings, ...change } }));
}

export function toggleLike(postId: string): void {
  update((current) => ({
    ...current,
    liked: current.liked.includes(postId)
      ? current.liked.filter((item) => item !== postId)
      : [...current.liked, postId],
  }));
}

export function addComment(postId: string, text: string): void {
  const comment: Comment = { id: `${postId}-${Date.now()}`, author: "me", text, at: Date.now() };
  update((current) => ({
    ...current,
    comments: { ...current.comments, [postId]: [...(current.comments[postId] ?? []), comment] },
  }));
}

export function newContactId(people: PeopleState, contact: Contact): string {
  const base =
    `${contact.first}${contact.last}`
      .normalize("NFD")
      .toLowerCase()
      .replaceAll(/[^a-z0-9]/gu, "") || "contact";
  let id = base;
  for (let index = 2; findContact(people, id); index += 1) id = `${base}${index}`;
  return id;
}
