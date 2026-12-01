import type { ThemePreference } from "@nmnmcc/metro-core";
import { useSyncExternalStore } from "react";

import type { AccountId, Block, Draft, FolderId, Inline, Message, Person, Source } from "./model.js";

export type { Source } from "./model.js";
import { accountById, incoming, seedMessages, toMessage } from "./seed.js";

export const storageKey = "metro-mail.v1";

export type DownloadMode = "arrive" | "15" | "30" | "60" | "manual";

export interface Settings {
  readonly notifications: Readonly<Record<AccountId, boolean>>;
  readonly autoImages: boolean;
  readonly signatureOn: boolean;
  readonly signature: string;
  readonly accountNames: Readonly<Record<AccountId, string>>;
  readonly download: Readonly<Record<AccountId, DownloadMode>>;
  /** Folders and views pinned to Start, as `account|source`. */
  readonly pinned: readonly string[];
  /** Light, dark, or the system setting. */
  readonly theme: ThemePreference;
}

export interface MailState {
  readonly version: 1;
  readonly messages: readonly Message[];
  readonly drafts: Readonly<Record<string, Draft>>;
  /** Mail that a sync still has to deliver. */
  readonly incoming: readonly string[];
  readonly imagesShown: readonly string[];
  readonly lastSync: string;
  readonly settings: Settings;
}

const defaultSettings: Settings = {
  notifications: { lumen: true, harbor: true },
  autoImages: false,
  signatureOn: true,
  signature: "Sent from Mail",
  accountNames: { lumen: "Lumen", harbor: "Harbor Studio" },
  download: { lumen: "arrive", harbor: "15" },
  pinned: [],
  theme: "system",
};

function initialState(): MailState {
  const now = Date.now();
  return {
    version: 1,
    messages: seedMessages(now),
    drafts: {},
    incoming: incoming.map(({ id }) => id),
    imagesShown: [],
    lastSync: new Date(now).toISOString(),
    settings: defaultSettings,
  };
}

function isMailState(value: unknown): value is MailState {
  return (
    typeof value === "object" &&
    value !== null &&
    "version" in value &&
    value.version === 1 &&
    "messages" in value &&
    Array.isArray(value.messages) &&
    "drafts" in value &&
    typeof value.drafts === "object" &&
    "settings" in value &&
    typeof value.settings === "object"
  );
}

function read(): MailState {
  try {
    const stored = localStorage.getItem(storageKey);
    const value: unknown = stored === null ? null : JSON.parse(stored);
    if (isMailState(value)) return { ...value, settings: { ...defaultSettings, ...value.settings } };
  } catch {
    // A damaged or blocked store starts the mailbox over.
  }
  return initialState();
}

let state: MailState = read();
const listeners = new Set<() => void>();

function commit(update: (current: MailState) => MailState): void {
  state = update(state);
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // The mailbox keeps working in memory when storage is full or blocked.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent): void => {
    if (event.key !== storageKey) return;
    state = read();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useMail(): MailState {
  return useSyncExternalStore(subscribe, () => state);
}

export function getMail(): MailState {
  return state;
}

function updateMessages(ids: readonly string[], change: (message: Message) => Message | null): void {
  const set = new Set(ids);
  commit((current) => ({
    ...current,
    messages: current.messages.flatMap((message) => {
      if (!set.has(message.id)) return [message];
      const next = change(message);
      return next ? [next] : [];
    }),
  }));
}

export function setRead(ids: readonly string[], value: boolean): void {
  updateMessages(ids, (message) => (message.read === value ? message : { ...message, read: value }));
}

export function setFlagged(ids: readonly string[], flagged: boolean): void {
  updateMessages(ids, (message) => ({ ...message, flagged }));
}

export function moveTo(ids: readonly string[], folder: FolderId): void {
  updateMessages(ids, (message) => ({ ...message, folder }));
}

/** Deleting moves mail to Deleted items; deleting it there (or a draft) removes it for good. */
export function remove(ids: readonly string[]): void {
  const set = new Set(ids);
  commit((current) => {
    const drafts = { ...current.drafts };
    const messages = current.messages.flatMap((message) => {
      if (!set.has(message.id)) return [message];
      if (message.folder === "deleted") return [];
      if (message.folder === "drafts") {
        delete drafts[message.id];
        return [{ ...message, folder: "deleted" as const }];
      }
      return [{ ...message, folder: "deleted" as const, read: true }];
    });
    return { ...current, messages, drafts };
  });
}

export function showImages(id: string): void {
  commit((current) => ({ ...current, imagesShown: [...new Set([...current.imagesShown, id])] }));
}

export function updateSettings(change: (settings: Settings) => Settings): void {
  commit((current) => ({ ...current, settings: change(current.settings) }));
}

/** Delivers waiting mail for the account. Resolves with the number of new messages. */
export async function sync(account: AccountId, signal?: AbortSignal): Promise<number> {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, 1400);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Sync was canceled.", "AbortError"));
    });
  });
  const now = Date.now();
  const arriving = incoming.filter((seed) => (seed.account ?? "lumen") === account && state.incoming.includes(seed.id));
  commit((current) => ({
    ...current,
    lastSync: new Date(now).toISOString(),
    incoming: current.incoming.filter((id) => !arriving.some((seed) => seed.id === id)),
    messages: [...arriving.map((seed) => toMessage(seed, now)), ...current.messages],
  }));
  return arriving.length;
}

export function resetMailbox(): void {
  commit(initialState);
}

// Drafts and sending

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function saveDraft(draft: Draft, body: readonly Block[]): void {
  const owner = accountById(draft.account).owner;
  const message: Message = {
    id: draft.id,
    account: draft.account,
    folder: "drafts",
    from: owner,
    to: draft.to,
    cc: draft.cc,
    bcc: draft.bcc,
    subject: draft.subject,
    body,
    date: draft.saved,
    read: true,
    flagged: false,
    priority: draft.priority,
    category: "person",
    attachments: draft.attachments,
    look: draft.look,
  };
  commit((current) => {
    const exists = current.messages.some((item) => item.id === draft.id);
    return {
      ...current,
      drafts: { ...current.drafts, [draft.id]: draft },
      messages: exists
        ? current.messages.map((item) => (item.id === draft.id ? message : item))
        : [message, ...current.messages],
    };
  });
}

export function discardDraft(id: string): void {
  commit((current) => {
    const drafts = { ...current.drafts };
    delete drafts[id];
    return { ...current, drafts, messages: current.messages.filter((message) => message.id !== id) };
  });
}

/** Sends a draft: it waits in the Outbox for a moment, then moves to Sent items. */
export function send(draft: Draft, body: readonly Block[]): void {
  saveDraft(draft, body);
  const sentAt = new Date().toISOString();
  commit((current) => {
    const drafts = { ...current.drafts };
    delete drafts[draft.id];
    return {
      ...current,
      drafts,
      messages: current.messages.map((message) =>
        message.id === draft.id ? { ...message, folder: "outbox" as const, date: sentAt } : message,
      ),
    };
  });
  setTimeout(() => {
    updateMessages([draft.id], (message) => (message.folder === "outbox" ? { ...message, folder: "sent" } : message));
  }, 1800);
}

// Queries

export function sourceMatches(source: Source, message: Message): boolean {
  if (source.startsWith("quick:")) {
    if (message.folder === "deleted" || message.folder === "junk" || message.folder === "drafts") return false;
    if (source === "quick:flagged") return message.flagged;
    if (source === "quick:newsletters") return message.category === "newsletter";
    return message.category === "social";
  }
  if (source.startsWith("person:")) {
    const address = source.slice("person:".length);
    return message.folder === "inbox" && message.from.address === address;
  }
  return message.folder === source;
}

export function messagesIn(mail: MailState, account: AccountId, source: Source): Message[] {
  return mail.messages
    .filter((message) => message.account === account && sourceMatches(source, message))
    .toSorted((a, b) => b.date.localeCompare(a.date));
}

export function unreadIn(mail: MailState, account: AccountId, source: Source): number {
  return mail.messages.filter(
    (message) => message.account === account && !message.read && sourceMatches(source, message),
  ).length;
}

export function countIn(mail: MailState, account: AccountId, source: Source): number {
  return mail.messages.filter((message) => message.account === account && sourceMatches(source, message)).length;
}

export function personName(address: string): string {
  return state.messages.find((message) => message.from.address === address)?.from.name ?? address;
}

// Converting between the editor document and message blocks

interface SerializedNode {
  readonly type?: unknown;
  readonly text?: unknown;
  readonly format?: unknown;
  readonly children?: unknown;
  /** Node state, such as a link's `url`. */
  readonly $?: unknown;
}

function isNode(value: unknown): value is SerializedNode {
  return typeof value === "object" && value !== null;
}

function childrenOf(node: SerializedNode): SerializedNode[] {
  return Array.isArray(node.children) ? node.children.filter(isNode) : [];
}

function linkUrl(node: SerializedNode): string | undefined {
  if (node.type !== "link" || !isNode(node.$) || !("url" in node.$)) return undefined;
  return typeof node.$.url === "string" ? node.$.url : undefined;
}

function inlines(node: SerializedNode, href?: string): Inline[] {
  return childrenOf(node).flatMap((child): Inline[] => {
    if (child.type === "linebreak") return [{ text: "\n" }];
    if (typeof child.text !== "string") return inlines(child, linkUrl(child) ?? href);
    const format = typeof child.format === "number" ? child.format : 0;
    return [
      {
        text: child.text,
        ...(href ? { href } : {}),
        ...((format & 1) === 0 ? {} : { bold: true }),
        ...((format & 2) === 0 ? {} : { italic: true }),
        ...((format & 8) === 0 ? {} : { underline: true }),
      },
    ];
  });
}

/** Turns an editor document into message blocks. */
export function blocksFromDocument(document: unknown): Block[] {
  if (!isNode(document) || !("root" in document) || !isNode(document.root)) return [];
  return childrenOf(document.root).map((node): Block => {
    if (node.type === "heading")
      return {
        type: "heading",
        text: inlines(node)
          .map(({ text }) => text)
          .join(""),
      };
    return { type: "p", content: inlines(node) };
  });
}

function escape(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function inlineHtml(part: string | Inline): string {
  if (typeof part === "string") return escape(part);
  let html = escape(part.text).replaceAll("\n", "<br>");
  if (part.bold) html = `<b>${html}</b>`;
  if (part.italic) html = `<i>${html}</i>`;
  if (part.underline) html = `<u>${html}</u>`;
  if (part.href) html = `<a href="${escape(part.href).replaceAll('"', "&quot;")}">${html}</a>`;
  return html;
}

/** Turns message blocks into the HTML the editor can import. */
export function htmlFromBlocks(blocks: readonly Block[]): string {
  return blocks
    .map((block) => {
      switch (block.type) {
        case "p":
          return `<p>${block.content.map(inlineHtml).join("")}</p>`;
        case "heading":
          return `<p><b>${escape(block.text)}</b></p>`;
        case "action":
          return `<p>${escape(block.text)}: ${escape(block.href)}</p>`;
        case "quote":
          return `<p>${escape(block.header)}</p>${htmlFromBlocks(block.blocks)}`;
        case "image":
        case "rule":
          return "";
        default:
          return "";
      }
    })
    .join("");
}

export function plainText(blocks: readonly Block[]): string {
  return blocks
    .map((block) => {
      switch (block.type) {
        case "p":
          return block.content.map((part) => (typeof part === "string" ? part : part.text)).join("");
        case "heading":
        case "action":
          return block.text;
        case "quote":
          return plainText(block.blocks);
        case "image":
        case "rule":
          return "";
        default:
          return "";
      }
    })
    .filter(Boolean)
    .join(" ")
    .replaceAll(/\s+/gu, " ")
    .trim();
}

export function sameAddress(a: Person, b: Person): boolean {
  return a.address.toLowerCase() === b.address.toLowerCase();
}
