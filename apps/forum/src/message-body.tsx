import { photo } from "@metro-demo/photos";
import { Link, RichText } from "@nmnmcc/metro-controls";
import type { CSSProperties, ReactElement, ReactNode } from "react";

import type { Block, Inline } from "./model.js";

const urlPattern = /(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/gu;

/** Keys from content, numbered when the same content repeats. */
function keyed<T>(items: readonly T[], keyOf: (item: T) => string): [string, T][] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const base = keyOf(item).slice(0, 48);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return [`${base}#${count}`, item];
  });
}

function blockKey(block: Block): string {
  switch (block.type) {
    case "p":
      return `p:${block.content.map((part) => (typeof part === "string" ? part : part.text)).join("")}`;
    case "heading":
    case "action":
      return `${block.type}:${block.text}`;
    case "image":
      return `image:${block.photo}`;
    case "quote":
      return `quote:${block.header}`;
    case "rule":
      return "rule";
    default:
      return "block";
  }
}

function autoLink(text: string, blocked: boolean): ReactNode {
  if (blocked) return text;
  const parts = text.split(urlPattern).map((part) => ({ part, url: /^https?:\/\//u.test(part) }));
  return keyed(parts, ({ part }) => part).map(([key, { part, url }]) =>
    url ? (
      <Link key={key} href={part} target="_blank" rel="noreferrer">
        {part}
      </Link>
    ) : (
      <span key={key}>{part}</span>
    ),
  );
}

function renderInline([key, part]: [string, string | Inline], blocked: boolean): ReactNode {
  if (typeof part === "string") return <span key={key}>{autoLink(part, blocked)}</span>;
  let node: ReactNode =
    part.href && !blocked ? (
      <Link href={part.href} target="_blank" rel="noreferrer">
        {part.text}
      </Link>
    ) : (
      keyed(part.text.split("\n"), (line) => line).map(([lineKey, line], position) => (
        <span key={lineKey}>
          {position > 0 && <br />}
          {autoLink(line, blocked)}
        </span>
      ))
    );
  if (part.underline) node = <u>{node}</u>;
  if (part.italic) node = <em>{node}</em>;
  if (part.bold) node = <strong>{node}</strong>;
  return <span key={key}>{node}</span>;
}

function renderBlock([index, block]: [string, Block], imagesShown: boolean, blocked: boolean): ReactNode {
  switch (block.type) {
    case "p":
      return (
        <p key={index}>
          {keyed(block.content, (part) => (typeof part === "string" ? part : part.text)).map((entry) =>
            renderInline(entry, blocked),
          )}
        </p>
      );
    case "heading":
      return (
        <h3 key={index} className="mail-body-heading">
          {block.text}
        </h3>
      );
    case "image":
      return blocked || (block.remote && !imagesShown) ? (
        <figure key={index} className="mail-body-blocked">
          <figcaption>{block.alt}</figcaption>
        </figure>
      ) : (
        <img key={index} className="mail-body-image" src={photo(block.photo)} alt={block.alt} loading="lazy" />
      );
    case "action":
      return (
        <p key={index}>
          {blocked ? (
            <span>{block.text}</span>
          ) : (
            <a className="mail-body-action" href={block.href} target="_blank" rel="noreferrer">
              {block.text}
            </a>
          )}
        </p>
      );
    case "quote":
      return (
        <blockquote key={index} className="mail-body-quote">
          <p className="mail-body-quote-header">{block.header}</p>
          {keyed(block.blocks, blockKey).map((entry) => renderBlock(entry, imagesShown, blocked))}
        </blockquote>
      );
    case "rule":
      return <hr key={index} />;
    default:
      return null;
  }
}

/** The body of a message, laid out with Metro body text. */
export function MessageBody({
  blocks,
  imagesShown,
  blocked = false,
  style,
}: {
  blocks: readonly Block[];
  imagesShown: boolean;
  blocked?: boolean;
  style?: CSSProperties | undefined;
}): ReactElement {
  return (
    <RichText className="mail-body" style={style}>
      {keyed(blocks, blockKey).map((entry) => renderBlock(entry, imagesShown, blocked))}
    </RichText>
  );
}
