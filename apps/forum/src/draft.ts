import { isRichTextEmpty, richTextFromHtml } from "@nmnmcc/metro-controls";
import type { RichTextValue } from "@nmnmcc/metro-controls";
import { useEvent } from "@nmnmcc/metro-core";
import { useEffect, useRef } from "react";
import type { CSSProperties, RefObject } from "react";

import { fullDate } from "./format.js";
import type { Attachment, Block, ComposeSearch, Draft, Look, Message, Person, RecipientFieldName } from "./model.js";
import { accountById, contacts } from "./seed.js";
import { blocksFromDocument, getMail, htmlFromBlocks, plainText, sameAddress, saveDraft, send } from "./store.js";

export const defaultLook: Look = { font: "default", size: 14, color: "text" };

const emailPattern = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/u;

export function parseRecipient(text: string): Person | null {
  const trimmed = text.trim().replace(/[;,]$/u, "").trim();
  if (!trimmed) return null;
  const named = /^(?<name>.*?)\s*<(?<address>[^>]+)>$/u.exec(trimmed);
  const address = (named?.groups?.["address"] ?? trimmed).trim();
  if (!emailPattern.test(address)) return null;
  const known = contacts.find((contact) => contact.address.toLowerCase() === address.toLowerCase());
  const name = named?.groups?.["name"]?.trim();
  return known ?? { name: name === undefined || name === "" ? address : name, address };
}

export interface RecipientError {
  readonly field: RecipientFieldName;
  readonly message: string;
}

export function resolveRecipients(draft: Draft): Draft | RecipientError {
  const recipients = { to: draft.to, cc: draft.cc, bcc: draft.bcc };
  for (const field of ["to", "cc", "bcc"] as const) {
    const query = draft.recipientQueries?.[field]?.trim();
    if (!query) continue;
    const person = parseRecipient(query);
    if (!person) return { field, message: "Enter a valid email address or choose a contact." };
    if (!recipients[field].some((item) => sameAddress(item, person))) {
      recipients[field] = [...recipients[field], person];
    }
  }
  if (recipients.to.length === 0 && recipients.cc.length === 0 && recipients.bcc.length === 0) {
    return { field: "to", message: "Add at least one recipient in the To, Cc or Bcc box." };
  }
  return { ...draft, ...recipients, recipientQueries: {} };
}

export function lookStyle(look: Look | undefined): CSSProperties | undefined {
  if (!look) return undefined;
  return {
    ...(look.font === "default" ? {} : { fontFamily: look.font }),
    fontSize: `${look.size / 14}rem`,
    color: `var(--mail-ink-${look.color})`,
  };
}

function signatureHtml(): string {
  const { settings } = getMail();
  return settings.signatureOn && settings.signature.trim()
    ? `<p></p><p></p><p>${settings.signature
        .trim()
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .split("\n")
        .join("<br>")}</p>`
    : "<p></p>";
}

function quoteOf(message: Message): Block {
  const lines = [
    `From: ${message.from.name}`,
    `Sent: ${fullDate(message.date)}`,
    `To: ${message.to.map(({ name }) => name).join("; ")}`,
    ...(message.cc.length > 0 ? [`Cc: ${message.cc.map(({ name }) => name).join("; ")}`] : []),
    `Subject: ${message.subject}`,
  ];
  return { type: "quote", header: lines.join("\n"), blocks: message.body };
}

function prefixed(prefix: string, subject: string): string {
  return subject.toLowerCase().startsWith(prefix.toLowerCase()) ? subject : `${prefix} ${subject}`;
}

export function initialDraft(search: ComposeSearch): Draft {
  const mail = getMail();
  const saved = new Date().toISOString();
  const existing = Object.hasOwn(mail.drafts, search.id) ? mail.drafts[search.id] : undefined;
  if (existing) return existing;
  const stored = mail.messages.find((message) => message.id === search.id && message.folder === "drafts");
  if (stored) {
    return {
      id: stored.id,
      account: stored.account,
      to: stored.to,
      cc: stored.cc,
      bcc: stored.bcc,
      priority: stored.priority,
      subject: stored.subject,
      document: richTextFromHtml(htmlFromBlocks(stored.body)),
      quote: null,
      attachments: stored.attachments,
      look: stored.look ?? defaultLook,
      saved,
    };
  }
  const original = search.reply ? mail.messages.find((message) => message.id === search.reply) : undefined;
  const account = original?.account ?? search.account ?? "lumen";
  const owner = accountById(account).owner;
  const base: Draft = {
    id: search.id,
    account,
    to: [],
    cc: [],
    bcc: [],
    priority: "normal",
    subject: "",
    document: richTextFromHtml(signatureHtml()),
    quote: null,
    attachments: [],
    look: defaultLook,
    saved,
  };
  if (!original) return base;
  const others = (people: readonly Person[]): Person[] => people.filter((person) => !sameAddress(person, owner));
  if (search.mode === "forward") {
    return {
      ...base,
      subject: prefixed("FW:", original.subject),
      quote: quoteOf(original),
      attachments: original.attachments,
    };
  }
  if (search.mode === "replyAll") {
    return {
      ...base,
      to: [original.from, ...others(original.to).filter((person) => !sameAddress(person, original.from))],
      cc: others(original.cc),
      subject: prefixed("RE:", original.subject),
      quote: quoteOf(original),
    };
  }
  return { ...base, to: [original.from], subject: prefixed("RE:", original.subject), quote: quoteOf(original) };
}

export function attachmentKind(file: File): Attachment["kind"] {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("audio/")) return "audio";
  if (file.type === "application/pdf") return "pdf";
  if (/zip|compressed|tar/u.test(file.type)) return "archive";
  if (/sheet|csv|excel/u.test(file.type)) return "sheet";
  if (/presentation|powerpoint/u.test(file.type)) return "slides";
  return "document";
}

function isRichText(value: unknown): value is RichTextValue {
  return typeof value === "object" && value !== null && "root" in value;
}

export function documentOf(draft: Draft): RichTextValue {
  return isRichText(draft.document) ? draft.document : richTextFromHtml("<p></p>");
}

export function bodyOf(draft: Draft, document: RichTextValue): Block[] {
  return [...blocksFromDocument(document), ...(draft.quote ? [draft.quote] : [])];
}

export function hasDraft(id: string): boolean {
  return getMail().messages.some((message) => message.id === id && message.folder === "drafts");
}

/** A draft is worth keeping once it has recipients, a subject, attachments or text beyond the signature. */
export function isDraftEmpty(draft: Draft, document: RichTextValue): boolean {
  const typed = isRichTextEmpty(document) ? "" : plainText(blocksFromDocument(document));
  const { settings } = getMail();
  const signature = settings.signatureOn ? settings.signature.trim().replaceAll(/\s+/gu, " ") : "";
  return (
    draft.to.length === 0 &&
    draft.cc.length === 0 &&
    draft.bcc.length === 0 &&
    !Object.values(draft.recipientQueries ?? {}).some((query) => query.trim() !== "") &&
    draft.subject.trim() === "" &&
    draft.attachments.length === 0 &&
    (typed === "" || typed === signature)
  );
}

export function keepDraft(draft: Draft, document: RichTextValue): void {
  saveDraft({ ...draft, document, saved: new Date().toISOString() }, bodyOf(draft, document));
}

export function useDraftAutosave(
  draft: Draft,
  document: RichTextValue,
  left: RefObject<boolean>,
): (force?: boolean) => void {
  const saved = useRef({ draft, document });
  const persist = useEvent((force = false): void => {
    if (left.current || (!force && saved.current.draft === draft && saved.current.document === document)) return;
    if (!force && !hasDraft(draft.id) && isDraftEmpty(draft, document)) return;
    keepDraft(draft, document);
    saved.current = { draft, document };
  });

  useEffect(() => {
    if (saved.current.draft === draft && saved.current.document === document) return;
    const timer = setTimeout(persist, 500);
    return () => clearTimeout(timer);
  }, [draft, document, persist]);

  useEffect(() => {
    const flush = (): void => persist();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [persist]);

  return persist;
}

export function sendDraft(draft: Draft, document: RichTextValue): void {
  send({ ...draft, document, saved: new Date().toISOString() }, bodyOf(draft, document));
}

export { discardDraft } from "./store.js";
