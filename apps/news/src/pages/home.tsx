import { photo } from "@metro-demo/photos";
import {
  Hub,
  HubHero,
  HubSection,
  Panorama,
  PanoramaSection,
  PanRegion,
  RouterLink,
  SemanticZoom,
  enterContent,
  useMetroPlatform,
  usePrefersReducedMotion,
} from "@nmnmcc/metro";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { hubSections, leadStories, sectionList } from "../content/articles.js";
import { sections } from "../content/catalog.js";
import { PageBar, RefreshCommand, appName, useWide } from "../ui/chrome.js";
import { Ready } from "../ui/ready.js";
import { Byline, Headline, Mosaic, StoryLink, StoryTile } from "../ui/story.js";

const rotation = 8000;

/** The full-height lead photo with the top story over it; the four lead stories take turns. */
function Hero(): ReactElement {
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const reduced = usePrefersReducedMotion();
  const story = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const article = leadStories[index] ?? leadStories[0];

  useEffect(() => {
    if (held || reduced) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % leadStories.length), rotation);
    return () => clearInterval(timer);
  }, [held, reduced]);

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const element = story.current;
    if (!element || element.dataset["index"] === String(index)) return;
    element.dataset["index"] = String(index);
    const controller = new AbortController();
    void enterContent([element], { signal: controller.signal });
    return () => controller.abort();
  }, [index]);

  if (!article) return <HubHero label="Lead stories" value="lead" />;
  return (
    <HubHero
      value="lead"
      aria-roledescription="carousel"
      label="Lead stories"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false);
      }}
    >
      {leadStories.map((lead, position) => (
        <img
          key={lead.id}
          className="news-hero-photo"
          src={lead.photo ? photo(lead.photo) : undefined}
          alt=""
          data-current={position === index || undefined}
          fetchPriority={position === 0 ? "high" : "low"}
        />
      ))}
      <div className="news-hero-scrim news-on-photo">
        <div className="news-hero-head">
          <h1 className="news-hero-title" tabIndex={-1} data-metro-page-heading="">
            {appName}
          </h1>
        </div>
        <div ref={story} key={article.id} className="news-hero-story" aria-live={held ? "polite" : "off"}>
          <StoryLink article={article} className="news-hero-link">
            <span className="news-hero-headline">{article.title}</span>
            <span className="news-hero-deck">{article.deck}</span>
          </StoryLink>
          <Byline article={article} />
        </div>
        <fieldset className="news-hero-picker">
          <legend className="metro-visually-hidden">Choose a lead story</legend>
          {leadStories.map((lead, position) => (
            <button
              key={lead.id}
              type="button"
              className="news-hero-pick metro-target"
              aria-label={lead.title}
              aria-current={position === index || undefined}
              onClick={() => setIndex(position)}
            >
              <span className="news-hero-pick-mark" />
            </button>
          ))}
        </fieldset>
      </div>
    </HubHero>
  );
}

/** The zoomed-out view: one tile per section. */
function Overview({ wide }: { wide: boolean }): ReactElement {
  return (
    <PanRegion label="Sections" orientation={wide ? "horizontal" : "vertical"} className="news-pan news-zoom">
      <ul className="news-zoom-grid">
        <li>
          <button type="button" className="news-zoom-tile news-zoom-tile--lead" data-metro-anchor="lead">
            <span className="news-zoom-tile-label">Lead stories</span>
          </button>
        </li>
        {sections.map((section) => (
          <li key={section.id}>
            <button type="button" className="news-zoom-tile" data-metro-anchor={section.id}>
              <img className="news-zoom-tile-photo" src={photo(section.photo)} alt="" loading="lazy" />
              <span className="news-zoom-tile-label news-on-photo">{section.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </PanRegion>
  );
}

function DesktopHome(): ReactElement {
  const wide = useWide();
  return (
    <SemanticZoom
      label="Sections"
      axis={wide ? "responsive" : "vertical"}
      overview={<Overview wide={wide} />}
      zoomOutLabel="Show all sections"
      className="news-home-zoom"
    >
      <Hub label="Daily" orientation={wide ? "horizontal" : "vertical"} className="news-pan news-hub">
        <Hero />
        {hubSections.map(({ section, articles }) => (
          <HubSection
            key={section.id}
            value={section.id}
            header={section.name}
            className="news-hub-section"
            headerLink={<RouterLink to="/section/$sectionId" params={{ sectionId: section.id }} />}
          >
            <Ready>
              <Mosaic articles={articles} mediums={section.id === "top" ? 4 : 2} />
            </Ready>
          </HubSection>
        ))}
      </Hub>
    </SemanticZoom>
  );
}

/** Phone: a panorama of the lead stories, the latest headlines and the sections. */
function PhoneHome(): ReactElement {
  const [lead, ...rest] = sectionList("top");
  const latest = sections
    .filter((section) => section.id !== "top")
    .flatMap((section) => sectionList(section.id).slice(1, 2))
    .toSorted((a, b) => a.minutes - b.minutes);
  return (
    <Panorama title="news" className="news-panorama">
      <PanoramaSection value="top" header="top stories">
        <Ready>
          {lead && <StoryTile article={lead} size="large" />}
          <ul className="news-list">
            {rest.slice(0, 6).map((article) => (
              <li key={article.id}>
                <Headline article={article} thumbnail />
              </li>
            ))}
          </ul>
        </Ready>
      </PanoramaSection>
      <PanoramaSection value="latest" header="latest">
        <Ready>
          <ul className="news-list">
            {latest.map((article) => (
              <li key={article.id}>
                <Headline article={article} thumbnail />
              </li>
            ))}
          </ul>
        </Ready>
      </PanoramaSection>
      <PanoramaSection value="sections" header="sections">
        <ul className="news-phone-sections">
          {sections.map((section) => (
            <li key={section.id}>
              <RouterLink to="/section/$sectionId" params={{ sectionId: section.id }} className="news-phone-section">
                {section.name.toLocaleLowerCase("en")}
              </RouterLink>
            </li>
          ))}
        </ul>
      </PanoramaSection>
    </Panorama>
  );
}

/** Daily: the hub of today's edition. */
export function HomePage(): ReactElement {
  const phone = useMetroPlatform() === "phone";
  const wide = useWide();
  return (
    <main className="metro-page metro-page--responsive news-home" data-wide={wide || undefined}>
      <title>{appName}</title>
      {phone ? <PhoneHome /> : <DesktopHome />}
      <PageBar>
        <RefreshCommand />
      </PageBar>
    </main>
  );
}
