import { RouterLink } from "@nmnmcc/metro";
import { useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { sectionList, sourceArticles } from "../content/articles.js";
import { findSection, findSource } from "../content/catalog.js";
import { MissingPage, NewsPage, PageBar, RefreshCommand } from "../ui/chrome.js";
import { ArticleCollection } from "../ui/collection.js";
import { usePin } from "../ui/pin.js";
import { Ready } from "../ui/ready.js";
import { Wordmark } from "../ui/wordmark.js";

/** A section's front page: every article in Top Stories, World, Business… */
export function SectionPage(): ReactElement {
  const { sectionId } = useParams({ from: "/section/$sectionId" });
  const section = findSection(sectionId);
  const pin = usePin({ id: `section-${sectionId}`, name: section?.name ?? "News", path: `/section/${sectionId}` });
  if (!section) return <MissingPage title="Section not found">This section isn’t in today’s edition.</MissingPage>;
  return (
    <NewsPage
      title={section.name}
      axis="responsive"
      className="news-collection-page"
      parent={
        <RouterLink to="/" className="news-text-link metro-target">
          Daily
        </RouterLink>
      }
    >
      <Ready>
        <ArticleCollection label={`${section.name} articles`} articles={sectionList(section.id)} />
      </Ready>
      <PageBar sticky={pin.open}>
        {pin.command}
        <RefreshCommand />
      </PageBar>
      {pin.flyout}
    </NewsPage>
  );
}

/** A publisher's front page, reached from Sources. */
export function SourcePage(): ReactElement {
  const { sourceId } = useParams({ from: "/sources/$sourceId" });
  const source = findSource(sourceId);
  const pin = usePin({ id: `source-${sourceId}`, name: source?.name ?? "News", path: `/sources/${sourceId}` });
  if (!source) return <MissingPage title="Source not found">This source isn’t available.</MissingPage>;
  const articles = sourceArticles(source.id);
  return (
    <NewsPage
      title={source.name}
      heading={<Wordmark source={source} className="news-wordmark--title" />}
      axis="responsive"
      className="news-collection-page"
      parent={
        <RouterLink to="/sources" className="news-text-link metro-target">
          Sources
        </RouterLink>
      }
    >
      <Ready>
        <p className="news-page-intro">{source.tagline}</p>
        {articles.length > 0 ? (
          <ArticleCollection label={`Articles from ${source.name}`} articles={articles} />
        ) : (
          <p className="news-empty">There are no new articles from {source.name} right now.</p>
        )}
      </Ready>
      <PageBar sticky={pin.open}>
        {pin.command}
        <RefreshCommand />
      </PageBar>
      {pin.flyout}
    </NewsPage>
  );
}
