import { RouterLink, SearchField, Text } from "@nmnmcc/metro";
import { useNavigate, useSearch } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { searchArticles } from "../content/articles.js";
import { sections } from "../content/catalog.js";
import { NewsPage, PageBar } from "../ui/chrome.js";
import { ArticleCollection } from "../ui/collection.js";
import { Ready } from "../ui/ready.js";

/** Results for the Search charm (and the phone's search page). */
export function SearchPage(): ReactElement {
  const { q = "" } = useSearch({ from: "/search" });
  const navigate = useNavigate({ from: "/search" });
  const query = q.trim();
  const results = query ? searchArticles(query) : [];
  const suggestions = sections.filter((section) => section.id !== "top").slice(0, 6);
  return (
    <NewsPage
      title={query ? `Results for “${query}”` : "Search"}
      axis="responsive"
      className="news-collection-page news-search-page"
    >
      <search className="news-search" aria-label="News">
        <SearchField
          label="Search news"
          value={q}
          maxLength={120}
          onValueChange={(value) => void navigate({ search: { q: value }, replace: true })}
        />
        {query && (
          <output className="news-search-count">
            {results.length === 1 ? "1 article" : `${results.length} articles`}
          </output>
        )}
      </search>
      <Ready>
        {results.length > 0 && <ArticleCollection label="Search results" articles={results} vertical />}
        {query && results.length === 0 && (
          <div className="news-empty">
            <p>No articles match “{query}”. Check the spelling, or try one of these sections:</p>
            <ul className="news-inline-links">
              {suggestions.map((section) => (
                <li key={section.id}>
                  <RouterLink
                    to="/section/$sectionId"
                    params={{ sectionId: section.id }}
                    className="news-text-link metro-target"
                  >
                    {section.name}
                  </RouterLink>
                </li>
              ))}
            </ul>
          </div>
        )}
        {!query && (
          <Text as="p" className="news-empty">
            Search the headlines and stories in today’s edition.
          </Text>
        )}
      </Ready>
      <PageBar />
    </NewsPage>
  );
}
