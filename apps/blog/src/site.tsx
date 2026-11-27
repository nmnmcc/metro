import { Link } from "@nmnmcc/metro-controls";
import { MetroProvider } from "@nmnmcc/metro-core";
import { Page } from "@nmnmcc/metro-navigation";
import type { ReactElement } from "react";
import { Archive } from "./archive.js";
import { PostDetails } from "./post-details.js";
import { posts } from "./posts.js";
import type { Post } from "./posts.js";
import { postUrl, rememberReadingLink, useReadingHistory, useRestoreReadingLink } from "./reading-history.js";

interface SiteProps {
  post?: Post | null | undefined;
  pathPrefix: string;
}

const featured = posts[0];

function FeatureImage({ pathPrefix }: { pathPrefix: string }): ReactElement {
  return (
    <img
      className="blog-feature-image"
      src={`${pathPrefix}images/city-passage.jpg`}
      alt="Sunlight and tree shadows fall across a concrete passage beside a rust-red wall."
      width={1560}
      height={1040}
      fetchPriority="high"
    />
  );
}

function FeaturedPost({ post, pathPrefix }: { post: Post; pathPrefix: string }): ReactElement {
  return (
    <section className="blog-feature" aria-label="Featured article">
      <div className="blog-feature-copy">
        <p className="blog-feature-label metro-type--caption">Featured article</p>
        <h2 className="metro-type--title">
          <Link
            href={postUrl(pathPrefix, post)}
            className="blog-feature-title"
            id="featured-article"
            onClick={rememberReadingLink}
          >
            {post.title}
          </Link>
        </h2>
        <p className="blog-feature-summary metro-type--subtitle">{post.description}</p>
        <PostDetails post={post} />
      </div>
      <FeatureImage pathPrefix={pathPrefix} />
    </section>
  );
}

function SiteNavigation({ home, pathPrefix }: { home: boolean; pathPrefix: string }): ReactElement {
  return (
    <nav className="blog-navigation metro-type--caption" aria-label="Site">
      {!home && <Link href={pathPrefix}>Field Notes</Link>}
      <Link href={home ? "#archive" : `${pathPrefix}#archive`}>Archive</Link>
    </nav>
  );
}

function JournalHome({ pathPrefix }: { pathPrefix: string }): ReactElement {
  return (
    <Page title="Field Notes" className="blog-page" utilities={<SiteNavigation home pathPrefix={pathPrefix} />}>
      <div className="blog-canvas">
        <p className="blog-strapline metro-type--subtitle">
          A journal of city walks, architecture, and ordinary places.
        </p>
        {featured && <FeaturedPost post={featured} pathPrefix={pathPrefix} />}
        <Archive pathPrefix={pathPrefix} />
      </div>
    </Page>
  );
}

function ArticlePage({ post, pathPrefix }: { post: Post; pathPrefix: string }): ReactElement {
  const canGoBack = useReadingHistory(pathPrefix);
  const postIndex = posts.indexOf(post);
  const previousArticle = posts[postIndex - 1];
  const nextArticle = posts[postIndex + 1];
  const sections = post.sections.map((section, index) => ({ ...section, id: `section-${index + 1}` }));
  const outline = sections.filter(({ heading }) => heading !== undefined);
  const hasPhoto = post.slug === featured?.slug;
  return (
    <Page
      title={post.title}
      appTitle="Field Notes"
      back={canGoBack ? { label: "Go back", onBack: () => window.history.back() } : undefined}
      className="blog-page blog-reading-page"
      utilities={<SiteNavigation home={false} pathPrefix={pathPrefix} />}
    >
      <article className="blog-canvas blog-article">
        <div className="blog-article-lead">
          <PostDetails post={post} />
          <p className="metro-type--title">{post.description}</p>
        </div>
        <aside className="blog-article-aside" aria-label="Article guide">
          {hasPhoto && <FeatureImage pathPrefix={pathPrefix} />}
          {outline.length > 0 && (
            <details className="blog-article-index">
              <summary className="metro-target metro-type--subtitle">On this page</summary>
              <nav aria-label="Article sections">
                <ul>
                  {outline.map(({ id, heading }) => (
                    <li key={id}>
                      <Link href={`#${id}`}>{heading}</Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </details>
          )}
        </aside>
        <div className="blog-article-body">
          {sections.map(({ id, heading, paragraphs }) => (
            <div className="blog-article-section" key={id}>
              {heading && (
                <h2 id={id} className="metro-type--title" tabIndex={-1}>
                  {heading}
                </h2>
              )}
              {paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          ))}
          <nav className="blog-reading-nav" aria-label="Read more">
            {[previousArticle, nextArticle].map(
              (article, index) =>
                article && (
                  <div key={article.slug}>
                    <p className="metro-type--caption">{index === 0 ? "Previous article" : "Next article"}</p>
                    <Link
                      href={postUrl(pathPrefix, article)}
                      className="metro-type--subtitle"
                      id={`read-${article.slug}`}
                      onClick={rememberReadingLink}
                    >
                      {article.title}
                    </Link>
                  </div>
                ),
            )}
            <Link href={`${pathPrefix}#archive`}>Browse the archive</Link>
          </nav>
        </div>
      </article>
    </Page>
  );
}

function MissingArticle({ pathPrefix }: { pathPrefix: string }): ReactElement {
  return (
    <Page
      title="Article not found"
      className="blog-page"
      utilities={<SiteNavigation home={false} pathPrefix={pathPrefix} />}
    >
      <Link href={`${pathPrefix}#archive`}>Browse the archive</Link>
    </Page>
  );
}

/** Show the archive, an article, or a message for a missing article. */
export function Site({ post, pathPrefix }: SiteProps): ReactElement {
  useRestoreReadingLink();
  return (
    <MetroProvider accent="cobalt" theme="system" platform="auto">
      {post === undefined ? (
        <JournalHome pathPrefix={pathPrefix} />
      ) : post === null ? (
        <MissingArticle pathPrefix={pathPrefix} />
      ) : (
        <ArticlePage post={post} pathPrefix={pathPrefix} />
      )}
    </MetroProvider>
  );
}
