import { PanRegion } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import type { Article } from "../content/articles.js";
import { useWide } from "./chrome.js";
import { Mosaic } from "./story.js";

/** All of a collection's articles: a mosaic that pans sideways when wide and stacks when narrow. */
export function ArticleCollection({
  label,
  articles,
  vertical = false,
}: {
  label: string;
  articles: readonly Article[];
  vertical?: boolean;
}): ReactElement {
  const wide = useWide();
  return (
    <PanRegion
      label={label}
      orientation={wide && !vertical ? "horizontal" : "vertical"}
      className="news-pan news-collection"
    >
      <Mosaic articles={articles} mediums={4} />
    </PanRegion>
  );
}
