import { isRichTextEmpty, richTextFromHtml } from "@nmnmcc/metro-controls";
import type { RichTextValue } from "@nmnmcc/metro-controls";
import type { CSSProperties } from "react";

import { fullDate } from "./format.js";
import type { Attachment, Block, ComposeSearch, Draft, Look, Message, Person } from "./model.js";
import { accountById } from "./seed.js";
import { blocksFromDocument, getMail, htmlFromBlocks, plainText, sameAddress, saveDraft, send } from "./store.js";

export const defaultLook: Look = { font: "default", size: 14, color: "text" };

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
  const existing = mail.drafts[search.id];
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

/** A draft is worth keeping once it has recipients, a subject, attachments or text beyond the signature. */
export function isDraftEmpty(draft: Draft, document: RichTextValue): boolean {
  const typed = isRichTextEmpty(document) ? "" : plainText(blocksFromDocument(document));
  const signature = getMail().settings.signature.trim().replaceAll(/\s+/gu, " ");
  return (
    draft.to.length === 0 &&
    draft.cc.length === 0 &&
    draft.bcc.length === 0 &&
    draft.subject.trim() === "" &&
    draft.attachments.length === 0 &&
    (typed === "" || typed === signature)
  );
}

export function keepDraft(draft: Draft, document: RichTextValue): void {
  saveDraft({ ...draft, document, saved: new Date().toISOString() }, bodyOf(draft, document));
}

export function sendDraft(draft: Draft, document: RichTextValue): void {
  send({ ...draft, document, saved: new Date().toISOString() }, bodyOf(draft, document));
}

export { discardDraft } from "./store.js";
