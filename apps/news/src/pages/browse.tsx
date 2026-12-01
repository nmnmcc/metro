import { photo } from "@metro-demo/photos";
import { Hub, HubSection, PanRegion, RouterLink, SemanticZoom, useTilt } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import { sourceArticles } from "../content/articles.js";
import { sourceGroups, sources, topicGroups, topics } from "../content/catalog.js";
import type { PhotoName, Source, Topic } from "../content/catalog.js";
import { useMyTopics } from "../state.js";
import { NewsPage, PageBar, useWide } from "../ui/chrome.js";
import { Ready } from "../ui/ready.js";
import { Wordmark } from "../ui/wordmark.js";

interface OverviewGroup {
  readonly id: string;
  readonly label: string;
  readonly summary: string;
}

function slug(text: string): string {
  return text.toLocaleLowerCase("en").replaceAll(/[^a-z0-9]+/gu, "-");
}

/** Zoomed-out view: one accent tile per group, in the same pan direction as the items. */
function GroupOverview({
  label,
  groups,
  wide,
}: {
  label: string;
  groups: readonly OverviewGroup[];
  wide: boolean;
}): ReactElement {
  return (
    <PanRegion label={label} orientation={wide ? "horizontal" : "vertical"} className="news-pan news-zoom">
      <ul className="news-zoom-grid news-zoom-grid--groups">
        {groups.map((group) => (
          <li key={group.id}>
            <button type="button" className="news-zoom-tile news-zoom-tile--group" data-metro-anchor={group.id}>
              <span className="news-zoom-tile-label">{group.label}</span>
              <span className="news-zoom-tile-summary">{group.summary}</span>
            </button>
          </li>
        ))}
      </ul>
    </PanRegion>
  );
}

function SourceTile({ source }: { source: Source }): ReactElement {
  const tilt = useTilt<HTMLAnchorElement>();
  const count = sourceArticles(source.id).length;
  return (
    <RouterLink
      ref={tilt}
      to="/sources/$sourceId"
      params={{ sourceId: source.id }}
      className="news-source-tile"
      data-tile={source.wordmark.tile}
      data-metro-focus={`source-${source.id}`}
      aria-label={`${source.name}, ${count === 1 ? "1 article" : `${count} articles`}`}
    >
      <Wordmark source={source} />
    </RouterLink>
  );
}

/** Sources: publishers' text logos grouped by category, with Semantic Zoom over the categories. */
export function SourcesPage(): ReactElement {
  const wide = useWide();
  const groups = sourceGroups.map((group) => {
    const members = sources.filter((source) => source.group === group);
    return { id: slug(group), label: group, summary: `${members.length} sources`, members };
  });
  return (
    <NewsPage title="Sources" root axis="responsive" className="news-browse-page">
      <Ready>
        <SemanticZoom
          label="Source categories"
          axis={wide ? "responsive" : "vertical"}
          overview={<GroupOverview label="Source categories" groups={groups} wide={wide} />}
          zoomOutLabel="Show categories"
        >
          <Hub label="Sources" orientation={wide ? "horizontal" : "vertical"} className="news-pan news-browse">
            {groups.map((group) => (
              <HubSection key={group.id} value={group.id} header={group.label} className="news-browse-section">
                <ul className="news-source-grid">
                  {group.members.map((source) => (
                    <li key={source.id}>
                      <SourceTile source={source} />
                    </li>
                  ))}
                </ul>
              </HubSection>
            ))}
          </Hub>
        </SemanticZoom>
      </Ready>
      <PageBar />
    </NewsPage>
  );
}

const topicPhotos: Readonly<Record<string, PhotoName>> = {
  storms: "storm",
  transit: "night",
  space: "mountain",
  markets: "city",
  elections: "architecture",
  housing: "interior",
  schools: "sunrise",
  oceans: "ocean",
  jobs: "city",
  energy: "desert",
  startups: "studio",
  travel: "coast",
  climate: "desert",
  wildlife: "flowers",
  forests: "forest",
  music: "concert",
  film: "night",
  running: "sunrise",
  food: "interior",
  gardening: "flowers",
};

function TopicTile({ topic, followed }: { topic: Topic; followed: boolean }): ReactElement {
  const tilt = useTilt<HTMLAnchorElement>();
  return (
    <RouterLink
      ref={tilt}
      to="/topics/$topicId"
      params={{ topicId: topic.id }}
      className="news-topic-tile"
      data-metro-focus={`topic-${topic.id}`}
    >
      <img className="news-topic-tile-photo" src={photo(topicPhotos[topic.id] ?? "city")} alt="" loading="lazy" />
      <span className="news-topic-tile-label news-on-photo">
        {topic.name}
        {followed && <span className="news-topic-tile-note">In My News</span>}
      </span>
    </RouterLink>
  );
}

/** Topics: subjects to browse or add to My News, grouped, with Semantic Zoom over the groups. */
export function TopicsPage(): ReactElement {
  const wide = useWide();
  const mine = useMyTopics();
  const groups = topicGroups.map((group) => {
    const members = topics.filter((topic) => topic.group === group);
    return { id: slug(group), label: group, summary: `${members.length} topics`, members };
  });
  return (
    <NewsPage title="Topics" root axis="responsive" className="news-browse-page">
      <Ready>
        <SemanticZoom
          label="Topic groups"
          axis={wide ? "responsive" : "vertical"}
          overview={<GroupOverview label="Topic groups" groups={groups} wide={wide} />}
          zoomOutLabel="Show topic groups"
        >
          <Hub label="Topics" orientation={wide ? "horizontal" : "vertical"} className="news-pan news-browse">
            {groups.map((group) => (
              <HubSection key={group.id} value={group.id} header={group.label} className="news-browse-section">
                <ul className="news-topic-grid">
                  {group.members.map((topic) => (
                    <li key={topic.id}>
                      <TopicTile topic={topic} followed={mine.some((item) => item.id === topic.id)} />
                    </li>
                  ))}
                </ul>
              </HubSection>
            ))}
          </Hub>
        </SemanticZoom>
      </Ready>
      <PageBar />
    </NewsPage>
  );
}
