import { Hub, HubHero, HubSection, Icon, Link, RouterLink, usePrefersReducedMotion } from "@nmnmcc/metro";
import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import { PageBar } from "../bars.js";
import { DestinationTile, Photo, TileLabel } from "../components/tiles.js";
import { articles, panoramas, webLinks } from "../data/content.js";
import { destinationById, featuredIds, findDestination, heroIds } from "../data/destinations.js";
import type { Destination } from "../data/destinations.js";
import { useFavorites } from "../favorites.js";
import { TravelPage } from "./common.js";

const heroes = heroIds.map((id) => destinationById.get(id)).filter((item): item is Destination => item !== undefined);
const heroInterval = 8000;

function Hero(): ReactElement {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const reduced = usePrefersReducedMotion();
  const playing = !paused && !reduced && !hovered;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % heroes.length), heroInterval);
    return () => window.clearInterval(timer);
  }, [playing]);
  const current = heroes[index] ?? heroes[0];
  const rotationLabel = paused ? "Play featured destinations" : "Pause featured destinations";
  if (!current) throw new Error("Travel needs at least one hero destination.");
  return (
    <div
      className="metro-on-media travel-hero-cycle"
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => {
        if (!event.target.closest(".travel-hero-rotation")) setPaused(true);
      }}
    >
      {heroes.map((destination, position) => (
        <Photo
          key={destination.id}
          picture={destination.picture}
          eager={position === 0}
          className="travel-hero-photo"
          active={position === index}
        />
      ))}
      <div className="travel-hero-caption">
        <div aria-live={playing ? "off" : "polite"} aria-atomic="true">
          <p className="travel-hero-kicker">Featured destination</p>
          <RouterLink
            to="/destination/$id"
            params={{ id: current.id }}
            className="travel-hero-link"
            data-metro-focus="hero"
          >
            <span className="travel-hero-name">{current.name}</span>
            <span className="travel-hero-country">{current.country}</span>
            <span className="travel-hero-tagline">{current.tagline}</span>
            <span className="travel-hero-more">
              Learn more
              <Icon name="next" />
            </span>
          </RouterLink>
        </div>
        {!reduced && (
          <button
            type="button"
            className="metro-target travel-hero-rotation"
            aria-label={rotationLabel}
            title={rotationLabel}
            onClick={() => setPaused((previous) => !previous)}
          >
            <Icon name={paused ? "play" : "pause"} />
          </button>
        )}
        <fieldset className="travel-hero-dots">
          <legend className="metro-visually-hidden">Featured destinations</legend>
          {heroes.map((destination, position) => (
            <button
              key={destination.id}
              type="button"
              className="metro-target travel-hero-dot"
              aria-label={destination.name}
              aria-pressed={position === index}
              onClick={() => {
                setPaused(true);
                setIndex(position);
              }}
            />
          ))}
        </fieldset>
      </div>
    </div>
  );
}

export function HomePage(): ReactElement {
  const favorites = useFavorites()
    .map((id) => findDestination(id))
    .filter((item): item is Destination => item !== undefined);
  const featured = featuredIds
    .map((id) => destinationById.get(id))
    .filter((item): item is Destination => item !== undefined);
  const [lead, ...moreArticles] = articles;
  return (
    <TravelPage title="Travel" documentTitle="Travel" axis="responsive" className="travel-home">
      <Hub label="Travel home" className="travel-hero-hub">
        <HubHero label="Featured destination" value="hero" className="travel-hero">
          <Hero />
        </HubHero>
        {favorites.length > 0 && (
          <HubSection header="Favorites" value="favorites" className="travel-section">
            <div className="travel-tile-grid travel-tile-grid--small">
              {favorites.map((destination) => (
                <DestinationTile
                  key={destination.id}
                  destination={destination}
                  focusKey={`favorite-${destination.id}`}
                />
              ))}
            </div>
          </HubSection>
        )}
        <HubSection
          header="Featured destinations"
          value="featured"
          className="travel-section"
          headerLink={<RouterLink to="/destinations" data-metro-focus="featured-header" />}
        >
          <div className="travel-tile-grid travel-featured-grid">
            {featured.map((destination, index) => (
              <DestinationTile key={destination.id} destination={destination} size={index === 0 ? "large" : "normal"} />
            ))}
          </div>
        </HubSection>
        <HubSection
          header="Panoramas"
          value="panoramas"
          className="travel-section"
          headerLink={<RouterLink to="/panoramas" data-metro-focus="panoramas-header" />}
        >
          <div className="travel-tile-grid travel-panorama-grid">
            {panoramas.slice(0, 6).map((shot) => (
              <RouterLink
                key={shot.id}
                to="/panorama/$id"
                params={{ id: shot.id }}
                className="travel-tile travel-panorama-tile"
                tilt
                data-metro-focus={`panorama-${shot.id}`}
              >
                <Photo picture={shot.picture} />
                <span className="travel-panorama-badge" aria-hidden="true">
                  360°
                </span>
                <TileLabel title={findDestination(shot.destinationId)?.name ?? shot.title} subtitle={shot.title} />
              </RouterLink>
            ))}
          </div>
        </HubSection>
        {lead && (
          <HubSection header="Magazine" value="magazine" className="travel-section">
            <div className="travel-magazine">
              <RouterLink
                to="/article/$id"
                params={{ id: lead.id }}
                className="travel-tile travel-magazine-lead"
                tilt
                data-metro-focus={`article-${lead.id}`}
              >
                <Photo picture={lead.picture} />
                <TileLabel title={lead.title} subtitle={lead.author} />
              </RouterLink>
              <ul className="travel-magazine-list">
                {moreArticles.slice(0, 5).map((article) => (
                  <li key={article.id}>
                    <RouterLink
                      to="/article/$id"
                      params={{ id: article.id }}
                      className="travel-tile travel-magazine-item"
                      tilt
                      data-metro-focus={`article-${article.id}`}
                    >
                      <Photo picture={article.picture} />
                      <span className="travel-magazine-item-text">
                        <span className="travel-magazine-item-title">{article.title}</span>
                        <span className="travel-magazine-item-deck">{article.deck}</span>
                      </span>
                    </RouterLink>
                  </li>
                ))}
              </ul>
            </div>
          </HubSection>
        )}
        <HubSection header="Best of the web" value="web" className="travel-section">
          <ul className="travel-web-list">
            {webLinks.map((link) => (
              <li key={link.id}>
                <Link href={link.href} target="_blank" rel="noreferrer" externalLabel="(opens another site)">
                  {link.title}
                </Link>
                <span className="travel-web-source">{link.source}</span>
                <span className="travel-web-summary">{link.summary}</span>
              </li>
            ))}
          </ul>
        </HubSection>
      </Hub>
      <PageBar />
    </TravelPage>
  );
}
