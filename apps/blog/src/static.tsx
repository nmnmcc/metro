import { renderToString } from "react-dom/server";
import type { Post } from "./posts.js";
import { Site } from "./site.js";

export { posts } from "./posts.js";

export function renderPage(post: Post | undefined, pathPrefix: string): string {
  return renderToString(<Site post={post} pathPrefix={pathPrefix} />);
}
