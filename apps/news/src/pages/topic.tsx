import { AppBarButton, RouterLink } from "@nmnmcc/metro";
import { useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { topicArticles } from "../content/articles.js";
import { findTopic } from "../content/catalog.js";
import { addMyTopic, removeMyTopic, useMyTopics } from "../state.js";
import { MissingPage, NewsPage, PageBar, RefreshCommand } from "../ui/chrome.js";
import { ArticleCollection } from "../ui/collection.js";
import { Ready } from "../ui/ready.js";

/** A topic's articles, from Topics or a My News section header. */
export function TopicPage(): ReactElement {
  const { topicId } = useParams({ from: "/topics/$topicId" });
  const mine = useMyTopics();
  const known = findTopic(topicId);
  const custom = mine.find((topic) => topic.id === topicId);
  const topic = known ?? custom;
  const followed = mine.some((item) => item.id === topicId);
  const navigate = useNavigate();
  if (!topic) return <MissingPage title="Topic not found">This topic isn’t in My News anymore.</MissingPage>;
  const articles = topicArticles(topic);
  return (
    <NewsPage
      title={topic.name}
      axis="responsive"
      className="news-collection-page"
      parent={
        <RouterLink to={known ? "/topics" : "/my-news"} className="news-text-link metro-target">
          {known ? "Topics" : "My News"}
        </RouterLink>
      }
    >
      <Ready>
        {articles.length > 0 ? (
          <ArticleCollection label={`Articles about ${topic.name}`} articles={articles} />
        ) : (
          <p className="news-empty">There are no new articles about {topic.name} right now.</p>
        )}
      </Ready>
      <PageBar
        create={
          followed ? undefined : (
            <AppBarButton
              icon="add"
              label="Add to My News"
              onClick={() => {
                addMyTopic(topic.name);
                void navigate({ to: "/my-news" });
              }}
            />
          )
        }
      >
        {followed && <AppBarButton icon="remove" label="Remove from My News" onClick={() => removeMyTopic(topic.id)} />}
        <RefreshCommand />
      </PageBar>
    </NewsPage>
  );
}
