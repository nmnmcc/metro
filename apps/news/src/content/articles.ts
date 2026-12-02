import { captions, pools } from "./bodies.js";
import { sections } from "./catalog.js";
import type { SectionId, Topic } from "./catalog.js";
import { entries } from "./stories.js";
import type { StoryEntry } from "./stories.js";

export interface Article extends StoryEntry {
  readonly body: readonly string[];
  readonly quote: string;
  /** The pull quote sits after this paragraph. */
  readonly quoteAfter: number;
  readonly caption: string | undefined;
}

const bodyLength = 5;

function toArticle(entry: StoryEntry, index: number): Article {
  const pool = pools[entry.section];
  const count = pool.paragraphs.length;
  const body = Array.from({ length: bodyLength }, (_, step) => pool.paragraphs[(index * 2 + step) % count] ?? "");
  return {
    ...entry,
    body: [entry.lead, ...body],
    quote: pool.quotes[index % pool.quotes.length] ?? "",
    quoteAfter: 2 + (index % 2),
    caption: entry.photo ? captions[entry.photo] : undefined,
  };
}

export const articles: readonly Article[] = entries.map(toArticle);

export function findArticle(id: string): Article | undefined {
  return articles.find((article) => article.id === id);
}

export function sectionArticles(section: SectionId): readonly Article[] {
  return articles.filter((article) => article.section === section);
}

export function sourceArticles(source: string): readonly Article[] {
  return articles.filter((article) => article.source === source).toSorted((a, b) => a.minutes - b.minutes);
}

function words(text: string): string[] {
  return text
    .toLocaleLowerCase("en")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 1);
}

function haystack(article: Article): string {
  return [article.title, article.deck, ...article.body].join(" ").toLocaleLowerCase("en");
}

/** Articles whose text mentions every word of the query, newest first. */
export function searchArticles(query: string): readonly Article[] {
  const terms = words(query);
  if (terms.length === 0) return [];
  return articles
    .filter((article) => {
      const text = haystack(article);
      return terms.every((term) => text.includes(term));
    })
    .toSorted((a, b) => a.minutes - b.minutes);
}

/** Articles for a topic: any keyword matches. A custom topic (free text) uses its own words. */
export function topicArticles(topic: Pick<Topic, "keywords" | "name">): readonly Article[] {
  const terms =
    topic.keywords.length > 0 ? topic.keywords.map((keyword) => keyword.toLocaleLowerCase("en")) : words(topic.name);
  return articles
    .filter((article) => {
      const text = haystack(article);
      return terms.some((term) => text.includes(term));
    })
    .toSorted((a, b) => a.minutes - b.minutes);
}

/** Up to `count` other stories from the same section or source, separate from the next article. */
export function relatedArticles(article: Article, next: Article | undefined, count = 4): readonly Article[] {
  const others = articles.filter((other) => other.id !== article.id && other.id !== next?.id);
  const sameSection = others.filter((other) => other.section === article.section);
  const sameSource = others.filter((other) => other.source === article.source && other.section !== article.section);
  return [...sameSection, ...sameSource].slice(0, Math.max(0, count));
}

/** A section's full list. Top Stories adds the lead article of every other section after its own. */
export function sectionList(section: SectionId): readonly Article[] {
  if (section !== "top") return sectionArticles(section);
  const leads = sections
    .filter(({ id }) => id !== "top")
    .map(({ id }) => sectionArticles(id)[0])
    .filter((article) => article !== undefined);
  return [...sectionArticles("top"), ...leads];
}

/** The order the reader steps through with Previous and Next stays within the article's own section. */
export function readingOrder(article: Article): readonly Article[] {
  return sectionArticles(article.section);
}

/** The lead stories that rotate through the hero at the start of the Daily hub. */
export const leadStories: readonly Article[] = sectionList("top").slice(0, 4);

/** Each hub section and the articles it previews (Top Stories continues after the hero's lead stories). */
export const hubSections = sections.map((section) => ({
  section,
  articles: section.id === "top" ? sectionList("top").slice(4, 11) : sectionArticles(section.id),
}));
