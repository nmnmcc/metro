import { PanRegion, RouterLink } from "@nmnmcc/metro";
import { useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { PageBar } from "../bars.js";
import { Photo } from "../components/tiles.js";
import { findArticle } from "../data/content.js";
import { findDestination } from "../data/destinations.js";
import { NotFoundPage, TravelPage } from "./common.js";

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });

export function ArticlePage(): ReactElement {
  const { id } = useParams({ from: "/article/$id" });
  const article = findArticle(id);
  if (!article) return <NotFoundPage />;
  const destination = findDestination(article.destinationId);
  return (
    <TravelPage title="Magazine" documentTitle={article.title} axis="responsive">
      <PanRegion label={article.title} className="travel-article-pan">
        <article className="travel-article" aria-labelledby="article-title">
          <div className="travel-article-lead" data-metro-anchor="lead">
            <Photo picture={article.picture} eager className="travel-article-photo" />
            <h2 id="article-title" className="travel-article-title">
              {article.title}
            </h2>
            <p className="travel-article-deck">{article.deck}</p>
            <p className="travel-article-byline">
              {`By ${article.author} · `}
              <time dateTime={article.published}>{dateFormat.format(new Date(`${article.published}T12:00:00`))}</time>
            </p>
          </div>
          <div className="travel-article-body">
            {article.body.map((paragraph) => (
              <p key={paragraph.slice(0, 32)}>{paragraph}</p>
            ))}
            {destination && (
              <p>
                <RouterLink to="/destination/$id" params={{ id: destination.id }}>
                  {`Explore ${destination.name}`}
                </RouterLink>
              </p>
            )}
          </div>
        </article>
      </PanRegion>
      <PageBar />
    </TravelPage>
  );
}
