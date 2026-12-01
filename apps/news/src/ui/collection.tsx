import { PanRegion, RouterLink } from "@nmnmcc/metro";
import type { ReactElement, ReactNode } from "react";

import type { Article } from "../content/articles.js";
import { NewsPage, useWide } from "./chrome.js";
import { Mosaic } from "./story.js";

/** All of a collection's articles: a mosaic that pans sideways when wide and stacks when narrow. */
export function ArticleCollection({ label, articles }: { label: string; articles: readonly Article[] }): ReactElement {
  const wide = useWide();
  return (
    <PanRegion label={label} orientation={wide ? "horizontal" : "vertical"} className="news-pan news-collection">
      <Mosaic articles={articles} mediums={4} perColumn={4} />
    </PanRegion>
  );
}

/** A page for a section, source, topic or article that is not in the edition. */
export function MissingPage({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return (
    <NewsPage title={title}>
      <p className="news-empty">{children}</p>
      <RouterLink to="/" className="news-text-link metro-target">
        Go to Daily
      </RouterLink>
    </NewsPage>
  );
}
