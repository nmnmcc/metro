import { photo } from "@metro-demo/photos";
import { RouterLink } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import type { Article } from "../content/articles.js";
import { findSection, findSource } from "../content/catalog.js";
import { TimeAgo } from "./time.js";
import { Wordmark } from "./wordmark.js";

export function sectionName(article: Article): string {
  return findSection(article.section)?.name ?? "News";
}

/** The top of an article: title, deck, section, source, author, time, and the lead photo with its caption. */
export function ArticleLead({ article, showImages }: { article: Article; showImages: boolean }): ReactElement {
  const section = findSection(article.section);
  const source = findSource(article.source);
  return (
    <header className="news-article-lead" data-metro-anchor={`${article.id}-lead`}>
      <h1 id={`title-${article.id}`} className="news-article-title" tabIndex={-1} data-metro-page-heading="">
        {article.title}
      </h1>
      <p className="news-article-deck">{article.deck}</p>
      <p className="news-article-meta">
        {section && (
          <RouterLink to="/section/$sectionId" params={{ sectionId: section.id }} className="news-article-kicker">
            {section.name}
          </RouterLink>
        )}
        {source && (
          <RouterLink to="/sources/$sourceId" params={{ sourceId: source.id }} className="news-article-source">
            <Wordmark source={source} />
          </RouterLink>
        )}
        <span>By {article.author}</span>
        <TimeAgo minutes={article.minutes} />
      </p>
      {showImages && article.photo && (
        <figure className="news-article-figure">
          <img src={photo(article.photo)} alt="" />
          <figcaption>{article.caption}</figcaption>
        </figure>
      )}
    </header>
  );
}
