import type { ReactElement } from "react";
import type { Post } from "./posts.js";

const dates = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });

/** Shows an article's topic and publication date. */
export function PostDetails({ post }: { post: Post }): ReactElement {
  return (
    <p className="blog-meta metro-type--caption">
      <span className="blog-topic-name">{post.topic}</span>
      <time dateTime={post.date}>{dates.format(new Date(post.date))}</time>
    </p>
  );
}
