import { IconButton, Link } from "@nmnmcc/metro-controls";
import { enterContent } from "@nmnmcc/metro-motion";
import type { ReactElement, ReactNode } from "react";

import { savedTime } from "./dates.js";
import { sourceInitial } from "./item-row.js";
import { thumbnailUrl } from "./library.js";
import type { SavedItem } from "./library.js";
import { webAddress } from "./location.js";

const longDate = new Intl.DateTimeFormat("en", { dateStyle: "long", timeStyle: "short" });

export function hostName(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function focusArticleHeading(element: HTMLHeadingElement | null): void {
  element?.focus({ preventScroll: true });
}

/** The saved page in a clean reading layout: source, title, picture, then the text in one readable column. */
export function Article({
  item,
  now,
  showThumbnails,
  headingLevel,
}: {
  item: SavedItem;
  now: number;
  showThumbnails: boolean;
  headingLevel: 1 | 2;
}): ReactElement {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const Section = headingLevel === 1 ? "h2" : "h3";
  const address = webAddress(item.url);
  const sourceLink = address && !address.hostname.replace(/\.$/u, "").endsWith(".example") ? address.href : null;
  return (
    <article className="rl-article" aria-labelledby={`article-${item.id}`}>
      <header className="rl-article-header">
        <p className="rl-article-source">
          <span className="rl-article-initial" aria-hidden="true">
            {sourceInitial(item.source)}
          </span>
          <span>
            {item.source}
            <span className="rl-article-host">{hostName(item.url)}</span>
          </span>
        </p>
        <Heading ref={focusArticleHeading} id={`article-${item.id}`} className="rl-article-title" tabIndex={-1}>
          {item.title}
        </Heading>
        <p className="rl-article-saved">
          Saved{" "}
          <time dateTime={new Date(item.savedAt).toISOString()}>{savedTime(item.savedAt, now).toLowerCase()}</time>
          <span aria-hidden="true"> · </span>
          <span className="metro-visually-hidden">, </span>
          {longDate.format(item.savedAt)}
        </p>
      </header>
      {showThumbnails && item.image && (
        <img className="rl-article-image" src={thumbnailUrl(item.image)} alt="" decoding="async" />
      )}
      <div className="rl-article-body">
        {item.description && <p className="rl-article-lead">{item.description}</p>}
        {item.sections.length === 0
          ? sourceLink && (
              <p>
                <Link href={sourceLink} target="_blank" externalLabel="(opens in a new tab)">
                  Open original page on {hostName(item.url)}
                </Link>
              </p>
            )
          : item.sections.map((section) => (
              <section key={section.heading ?? section.paragraphs[0]}>
                {section.heading && <Section className="rl-article-section">{section.heading}</Section>}
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </section>
            ))}
      </div>
    </article>
  );
}

function enterOnMount(element: HTMLDivElement | null): (() => void) | undefined {
  if (!element) return;
  const controller = new AbortController();
  void enterContent([element], { signal: controller.signal });
  return () => controller.abort();
}

/** The reading view beside the list, like the source app opened next to Reading List. */
export function ReadingPane({
  item,
  now,
  showThumbnails,
  fullWidth,
  onFullWidthChange,
  onClose,
  splitter,
}: {
  splitter: ReactNode;
  item: SavedItem;
  now: number;
  showThumbnails: boolean;
  fullWidth: boolean;
  onFullWidthChange: (fullWidth: boolean) => void;
  onClose: () => void;
}): ReactElement {
  return (
    <section className="rl-reader-region" aria-label="Reading view">
      {splitter}
      <div className="rl-reader">
        <div className="rl-reader-bar">
          <span className="rl-reader-address" title={item.url}>
            {hostName(item.url)}
          </span>
          <IconButton
            icon={fullWidth ? "exit-full-screen" : "full-screen"}
            label={fullWidth ? "Show Reading List" : "Full width"}
            title={fullWidth ? "Show Reading List" : "Full width"}
            aria-pressed={fullWidth}
            onClick={() => onFullWidthChange(!fullWidth)}
          />
          <IconButton icon="close" label="Close reading view" title="Close" onClick={onClose} />
        </div>
        <div ref={enterOnMount} className="rl-reader-scroll" key={item.id}>
          <Article item={item} now={now} showThumbnails={showThumbnails} headingLevel={2} />
        </div>
      </div>
    </section>
  );
}
