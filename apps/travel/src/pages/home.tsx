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
  const reduced = usePrefersReducedMotion();
  useEffect(() => {
    if (paused || reduced) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % heroes.length), heroInterval);
    return () => window.clearInterval(timer);
  }, [paused, reduced]);
  const current = heroes[index] ?? heroes[0];
  if (!current) throw new Error("Travel needs at least one hero destination.");
  return (
    <div
      className="metro-on-media travel-hero-cycle"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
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
      <div className="travel-hero-caption" aria-live="polite">
        <p className="travel-hero-kicker">Featured destination</p>
        <RouterLink
          to="/destination/$id"
          params={{ id: current.id }}
          className="travel-hero-link"
          data-metro-focus="hero"
        >
          <span className="travel-hero-name">{current.name}</span>
          <span className="travel-hero-country">{current.country}</span>
        </RouterLink>
        <p className="travel-hero-tagline">{current.tagline}</p>
        <RouterLink to="/destination/$id" params={{ id: current.id }} className="travel-hero-more" tabIndex={-1}>
          Learn more
          <Icon name="next" />
        </RouterLink>
      </div>
      <fieldset className="travel-hero-dots">
        <legend className="metro-visually-hidden">Featured destinations</legend>
        {heroes.map((destination, position) => (
          <button
            key={destination.id}
            type="button"
            className="travel-hero-dot"
            aria-label={destination.name}
            aria-pressed={position === index}
            onClick={() => setIndex(position)}
          />
        ))}
      </fieldset>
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
                <DestinationTile key={destination.id} destination={destination} />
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
