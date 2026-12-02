import type { photo } from "@metro-demo/photos";

export type PhotoName = Parameters<typeof photo>[0];

export interface Person {
  readonly name: string;
  readonly address: string;
}

export interface Inline {
  readonly text: string;
  readonly bold?: boolean;
  readonly italic?: boolean;
  readonly underline?: boolean;
  readonly href?: string;
}

export type Block =
  | { readonly type: "p"; readonly content: readonly (string | Inline)[] }
  | { readonly type: "heading"; readonly text: string }
  | { readonly type: "image"; readonly photo: PhotoName; readonly alt: string; readonly remote?: boolean }
  | { readonly type: "action"; readonly text: string; readonly href: string }
  | { readonly type: "quote"; readonly header: string; readonly blocks: readonly Block[] }
  | { readonly type: "rule" };

export interface Attachment {
  readonly id: string;
  readonly name: string;
  /** Size in bytes. */
  readonly size: number;
  readonly kind: "image" | "document" | "sheet" | "slides" | "archive" | "audio" | "pdf";
  readonly photo?: PhotoName;
}

export type AccountId = "lumen" | "harbor";

export type SystemFolder = "inbox" | "drafts" | "sent" | "outbox" | "junk" | "deleted" | "archive";

/** A folder id: a system folder or `folder:<name>` for a user folder. */
export type FolderId = SystemFolder | `folder:${string}`;

export type QuickView = "flagged" | "newsletters" | "social";

export type Priority = "high" | "normal" | "low";

export type Category = "person" | "newsletter" | "social";

export interface Message {
  readonly id: string;
  readonly account: AccountId;
  readonly folder: FolderId;
  readonly from: Person;
  readonly to: readonly Person[];
  readonly cc: readonly Person[];
  readonly bcc: readonly Person[];
  readonly subject: string;
  readonly body: readonly Block[];
  /** ISO time it was received, sent or last saved. */
  readonly date: string;
  readonly read: boolean;
  readonly flagged: boolean;
  readonly priority: Priority;
  readonly category: Category;
  readonly attachments: readonly Attachment[];
  /** Font and color the sender picked for the whole message. */
  readonly look?: Look;
}

export interface Look {
  readonly font: string;
  readonly size: number;
  readonly color: TextColor;
}

export interface Account {
  readonly id: AccountId;
  /** The name shown at the top of the folder pane. */
  readonly name: string;
  readonly owner: Person;
  readonly favorites: readonly string[];
  readonly folders: readonly string[];
}

export interface Draft {
  readonly id: string;
  readonly account: AccountId;
  readonly to: readonly Person[];
  readonly cc: readonly Person[];
  readonly bcc: readonly Person[];
  readonly recipientQueries?: Readonly<Partial<Record<RecipientFieldName, string>>>;
  readonly priority: Priority;
  readonly subject: string;
  /** The editor document, serialized. */
  readonly document: unknown;
  readonly quote: Block | null;
  readonly attachments: readonly Attachment[];
  readonly look: Look;
  readonly saved: string;
}

export type RecipientFieldName = "to" | "cc" | "bcc";

export type TextColor = "text" | "accent" | "muted" | "error" | "success" | "warning";

export const systemFolders: readonly SystemFolder[] = [
  "inbox",
  "drafts",
  "sent",
  "outbox",
  "junk",
  "deleted",
  "archive",
];

export const folderNames: Readonly<Record<SystemFolder, string>> = {
  inbox: "Inbox",
  drafts: "Drafts",
  sent: "Sent items",
  outbox: "Outbox",
  junk: "Junk",
  deleted: "Deleted items",
  archive: "Archive",
};

export const quickViewNames: Readonly<Record<QuickView, string>> = {
  flagged: "Flagged",
  newsletters: "Newsletters",
  social: "Social updates",
};

export function isSystemFolder(value: string): value is SystemFolder {
  return (systemFolders as readonly string[]).includes(value);
}

export function folderName(folder: FolderId): string {
  return isSystemFolder(folder) ? folderNames[folder] : folder.slice("folder:".length);
}

/** Where the message list comes from: a folder, a quick view or a favorite person. */
export type Source = FolderId | `quick:${QuickView}` | `person:${string}`;

export interface MailSearch {
  account?: AccountId;
  source?: Source;
  message?: string;
}

export interface ComposeSearch {
  /** The draft being written. An empty id starts a new draft. */
  id: string;
  account?: AccountId;
  /** The message being answered or forwarded. */
  reply?: string;
  mode?: "reply" | "replyAll" | "forward";
}

export const quickViews: readonly QuickView[] = ["flagged", "newsletters", "social"];

export function isQuickView(value: string): value is QuickView {
  return (quickViews as readonly string[]).includes(value);
}

export function isFolderId(value: string): value is FolderId {
  return isSystemFolder(value) || value.startsWith("folder:");
}
