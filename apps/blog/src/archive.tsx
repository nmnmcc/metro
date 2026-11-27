import { Button, Link, Radio, RadioGroup, SearchField } from "@nmnmcc/metro-controls";
import type { SearchSuggestion } from "@nmnmcc/metro-controls";
import { animateCollectionChange, cancelCollectionMotion } from "@nmnmcc/metro-motion";
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { ReactElement } from "react";
import { PostDetails } from "./post-details.js";
import { posts } from "./posts.js";
import type { Post } from "./posts.js";
import { postUrl, rememberReadingLink, saveReadingFocus } from "./reading-history.js";

interface ArchiveFilters {
  topic: string;
  query: string;
}

const topics = ["All", "Walks", "Architecture", "Fieldwork"];
const archiveFilterChange = "archivefilterchange";
const searchId = "archive-query";
const defaultFilters: ArchiveFilters = { topic: "All", query: "" };
const searchablePosts = posts.map((post) => ({
  post,
  text: [
    post.title,
    post.description,
    post.topic,
    ...post.sections.flatMap(({ heading, paragraphs }) => [heading ?? "", ...paragraphs]),
  ]
    .join(" ")
    .toLocaleLowerCase("en"),
}));

function readArchiveFilters(search: string): ArchiveFilters {
  const params = new URLSearchParams(search);
  const topic = topics.find((item) => item.toLowerCase() === params.get("topic")) ?? defaultFilters.topic;
  return { topic, query: params.get("q") ?? defaultFilters.query };
}

function setFilterParameter(params: URLSearchParams, key: string, value: string): void {
  if (value === "") params.delete(key);
  else params.set(key, value);
}

function matchingPosts({ topic, query }: ArchiveFilters): readonly Post[] {
  const words = query.trim().toLocaleLowerCase("en").split(/\s+/u);
  return searchablePosts
    .filter(({ post, text }) => (topic === "All" || post.topic === topic) && words.every((word) => text.includes(word)))
    .map(({ post }) => post);
}

function subscribeToArchiveFilters(onChange: () => void): () => void {
  const controller = new AbortController();
  window.addEventListener("popstate", onChange, { signal: controller.signal });
  window.addEventListener(archiveFilterChange, onChange, { signal: controller.signal });
  return () => controller.abort();
}

function updateFilters(next: ArchiveFilters): void {
  const url = new URL(window.location.href);
  setFilterParameter(url.searchParams, "q", next.query);
  setFilterParameter(url.searchParams, "topic", next.topic === "All" ? "" : next.topic.toLowerCase());
  if (url.search === window.location.search) return;
  window.history.replaceState(window.history.state, "", url);
  window.dispatchEvent(new Event(archiveFilterChange));
}

function archiveLinkId(slug: string): string {
  return `archive-${slug}`;
}

/** The article archive keeps topic and full-text search filters in the URL. */
export function Archive({ pathPrefix }: { pathPrefix: string }): ReactElement {
  const list = useRef<HTMLUListElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const search = useSyncExternalStore(
    subscribeToArchiveFilters,
    () => window.location.search,
    () => "",
  );
  const filters = readArchiveFilters(search);
  const visible = matchingPosts(filters);
  const count = visible.length;
  const suggestions: readonly SearchSuggestion[] =
    filters.query.trim() === ""
      ? []
      : visible.map((post) => ({
          kind: "result",
          id: post.slug,
          text: post.title,
          detail: post.topic,
        }));
  const change = (next: ArchiveFilters): void => animateCollectionChange(list.current, () => updateFilters(next));
  useEffect(() => {
    const element = list.current;
    return () => {
      if (element) cancelCollectionMotion(element);
    };
  }, []);
  return (
    <section className="blog-archive" aria-labelledby="archive">
      <h2 id="archive" className="metro-type--title" tabIndex={-1}>
        Archive
      </h2>
      <search className="blog-archive-controls" aria-label="Article archive">
        <SearchField
          id={searchId}
          ref={searchInput}
          label="Search articles"
          value={filters.query}
          suggestions={suggestions}
          suggestionsLabel="Matching articles"
          onValueChange={(query) => change({ ...filters, query })}
          onQuerySubmit={() => list.current?.querySelector("a")?.focus()}
          onResultSelect={({ id }) => {
            const post = visible.find(({ slug }) => slug === id);
            if (!post) return;
            saveReadingFocus(searchId);
            window.location.assign(postUrl(pathPrefix, post));
          }}
        />
        <RadioGroup
          className="blog-topics"
          label="Topic"
          orientation="horizontal"
          value={filters.topic}
          onValueChange={(topic) => change({ ...filters, topic })}
        >
          {topics.map((topic) => (
            <Radio key={topic} value={topic}>
              {topic}
            </Radio>
          ))}
        </RadioGroup>
      </search>
      <div className="blog-archive-feedback">
        <output className="metro-type--caption">
          {count === 0 ? "No articles match your search." : `${count} ${count === 1 ? "article" : "articles"}`}
        </output>
        {(filters.query !== "" || filters.topic !== "All") && (
          <Button
            onClick={() => {
              searchInput.current?.focus();
              change(defaultFilters);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>
      <ul ref={list} className="blog-archive-list" aria-label="Articles" hidden={count === 0}>
        {visible.map((post) => (
          <li className="blog-archive-entry" key={post.slug} data-metro-motion-item={post.slug}>
            <h3 className="metro-type--subtitle">
              <Link href={postUrl(pathPrefix, post)} id={archiveLinkId(post.slug)} onClick={rememberReadingLink}>
                {post.title}
              </Link>
            </h3>
            <PostDetails post={post} />
            <p className="blog-archive-summary">{post.description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
