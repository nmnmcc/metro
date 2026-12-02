import { photo } from "@metro-demo/photos";
import { RouterLink, useTilt } from "@nmnmcc/metro";
import type { ReactElement, ReactNode } from "react";

import type { Article } from "../content/articles.js";
import { findSource } from "../content/catalog.js";
import { TimeAgo } from "./time.js";

/** Source name and how long ago the article was published. */
export function Byline({ article }: { article: Article }): ReactElement {
  return (
    <span className="news-byline">
      <span className="news-byline-source">{findSource(article.source)?.name}</span>
      <span aria-hidden="true"> · </span>
      <TimeAgo minutes={article.minutes} />
    </span>
  );
}

interface StoryLinkProps {
  article: Article;
  className: string;
  children: ReactNode;
}

/** Opens an article in the reader. Tiles tilt toward the press. */
export function StoryLink({ article, className, children }: StoryLinkProps): ReactElement {
  const tilt = useTilt<HTMLAnchorElement>();
  return (
    <RouterLink
      ref={tilt}
      to="/article/$articleId"
      params={{ articleId: article.id }}
      className={className}
      data-metro-focus={`article-${article.id}`}
    >
      {children}
    </RouterLink>
  );
}

type TileSize = "large" | "medium";

/** A photo tile with the headline over it, or a text tile in the chrome color when the article has no photo. */
export function StoryTile({ article, size }: { article: Article; size: TileSize }): ReactElement {
  if (!article.photo) {
    return (
      <StoryLink article={article} className={`news-tile news-tile--${size} news-tile--text`}>
        <span className="news-tile-copy">
          <span className="news-tile-title">{article.title}</span>
          {size === "large" && <span className="news-tile-deck">{article.deck}</span>}
          <Byline article={article} />
        </span>
      </StoryLink>
    );
  }
  return (
    <StoryLink article={article} className={`news-tile news-tile--${size}`}>
      <img
        className="news-tile-photo"
        src={photo(article.photo)}
        alt=""
        loading={size === "large" ? "eager" : "lazy"}
        decoding="async"
      />
      <span className="news-tile-copy news-on-photo">
        <span className="news-tile-title">{article.title}</span>
        <Byline article={article} />
      </span>
    </StoryLink>
  );
}

/** A text headline with its source and time, for the lists at the end of each section. */
export function Headline({ article, thumbnail = false }: { article: Article; thumbnail?: boolean }): ReactElement {
  return (
    <StoryLink article={article} className="news-headline">
      {thumbnail && article.photo && (
        <img className="news-headline-photo" src={photo(article.photo)} alt="" loading="lazy" decoding="async" />
      )}
      <span className="news-headline-copy">
        <span className="news-headline-title">{article.title}</span>
        <Byline article={article} />
      </span>
    </StoryLink>
  );
}

interface MosaicProps {
  articles: readonly Article[];
  /** Photo tiles after the large lead tile; the rest are listed as headlines. */
  mediums?: number;
}

/**
 * A section's articles: a large lead tile, smaller photo tiles, then columns of text headlines. Wide views lay them
 * out in two rows that run sideways; narrow views stack them.
 */
export function Mosaic({ articles, mediums = 2 }: MosaicProps): ReactElement {
  const leadIndex = Math.max(
    0,
    articles.findIndex((article) => article.photo !== undefined),
  );
  const lead = articles[leadIndex];
  const rest = articles.filter((_, index) => index !== leadIndex);
  const tiles = rest.slice(0, mediums);
  const headlines = rest.slice(mediums);
  return (
    <div className="news-mosaic">
      <ul className="news-mosaic-tiles">
        {lead && (
          <li className="news-mosaic-lead">
            <StoryTile article={lead} size="large" />
          </li>
        )}
        {tiles.map((article) => (
          <li key={article.id} className="news-mosaic-tile">
            <StoryTile article={article} size="medium" />
          </li>
        ))}
      </ul>
      {headlines.length > 0 && (
        <ul className="news-mosaic-list">
          {headlines.map((article) => (
            <li key={article.id}>
              <Headline article={article} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
