import {
  AppBarButton,
  AppBarToggleButton,
  BackButton,
  Flyout,
  Icon,
  PanRegion,
  Radio,
  RadioGroup,
  RouterLink,
  useCharms,
  useMetroPlatform,
} from "@nmnmcc/metro";
import { useNavigate, useParams } from "@tanstack/react-router";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";

import { findArticle, readingOrder, relatedArticles } from "../content/articles.js";
import type { Article } from "../content/articles.js";
import { isTextSize, setTextSize, textSizes, toggleReadingList, usePreferences, useReadingList } from "../state.js";
import { ArticleLead, sectionName } from "../ui/article-lead.js";
import { NewsPage, PageBar, RefreshCommand, appName, useWide } from "../ui/chrome.js";
import { usePin } from "../ui/pin.js";
import { Ready } from "../ui/ready.js";
import { Headline, StoryLink } from "../ui/story.js";

const textSizeFlyout = "news-text-size";
/** The flip arrows hide this long after the mouse last moved. */
const arrowTimeout = 3000;

function ArticleText({ article }: { article: Article }): ReactElement {
  return (
    <>
      {article.body.map((paragraph, index) => (
        <Fragment key={paragraph}>
          <p className={index === 0 ? "news-article-first" : undefined}>{paragraph}</p>
          {index === article.quoteAfter && (
            <blockquote className="news-pullquote">
              <p>{article.quote}</p>
            </blockquote>
          )}
        </Fragment>
      ))}
    </>
  );
}

/** The article: title, deck, byline, lead photo and body text, then related reading. */
function ArticleContent({ article, next }: { article: Article; next: Article | undefined }): ReactElement {
  const wide = useWide();
  const { textSize, showImages } = usePreferences();
  const body = useRef<HTMLDivElement>(null);
  const pan = useRef<HTMLDivElement>(null);
  const related = relatedArticles(article);

  // A multi-column body with a fixed height overflows sideways; size its box to the columns so the related
  // reading follows the last column.
  useLayoutEffect(() => {
    const element = body.current;
    if (!element) return;
    element.dataset["layout"] = `${article.id} ${textSize} ${showImages ? "images" : "text"}`;
    if (!wide) {
      element.style.removeProperty("inline-size");
      return;
    }
    let frame = 0;
    const measure = (): void => {
      element.style.removeProperty("inline-size");
      element.style.inlineSize = `${element.scrollWidth}px`;
    };
    const schedule = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    const observer = new ResizeObserver(schedule);
    if (pan.current) observer.observe(pan.current);
    document.fonts.addEventListener("loadingdone", schedule);
    return () => {
      document.fonts.removeEventListener("loadingdone", schedule);
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [wide, textSize, showImages, article.id]);

  const content = (
    <article className="news-article" aria-labelledby={`title-${article.id}`}>
      <ArticleLead article={article} showImages={showImages} />
      <div ref={body} className="news-article-body">
        <ArticleText article={article} />
      </div>
      <aside className="news-article-related" aria-labelledby="news-related-title">
        <h2 id="news-related-title" className="news-article-related-title">
          More in {sectionName(article)}
        </h2>
        <ul className="news-list">
          {related.map((item) => (
            <li key={item.id}>
              <Headline article={item} thumbnail />
            </li>
          ))}
        </ul>
        {next && (
          <StoryLink article={next} className="news-next-article">
            <span className="news-next-article-label">
              Next article
              <Icon name="next" />
            </span>
            <span className="news-next-article-title">{next.title}</span>
          </StoryLink>
        )}
      </aside>
    </article>
  );

  return wide ? (
    <PanRegion ref={pan} label="Article" orientation="horizontal" className="news-reader-pan">
      {content}
    </PanRegion>
  ) : (
    <div ref={pan} className="news-reader-column">
      {content}
    </div>
  );
}

/** Previous and next arrows at the side edges, shown while the mouse moves, as in a flip view. */
function FlipArrows({
  previous,
  next,
  onFlip,
}: {
  previous: Article | undefined;
  next: Article | undefined;
  onFlip: (target: Article) => void;
}): ReactElement {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const move = (event: PointerEvent): void => {
      if (event.pointerType === "touch") {
        setShown(false);
        return;
      }
      setShown(true);
      clearTimeout(timer);
      timer = setTimeout(() => setShown(false), arrowTimeout);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", move);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
    };
  }, []);
  return (
    <>
      {previous && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          className="news-flip news-flip--previous"
          data-shown={shown || undefined}
          title={`Previous article: ${previous.title}`}
          onClick={() => onFlip(previous)}
        >
          <span className="news-flip-glyph">
            <Icon name="previous" />
          </span>
        </button>
      )}
      {next && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          className="news-flip news-flip--next"
          data-shown={shown || undefined}
          title={`Next article: ${next.title}`}
          onClick={() => onFlip(next)}
        >
          <span className="news-flip-glyph">
            <Icon name="next" />
          </span>
        </button>
      )}
    </>
  );
}

function isEditable(target: EventTarget): boolean {
  return target instanceof Element && target.closest("input, textarea, select, [contenteditable]") !== null;
}

/** The reader: one article, paged sideways in columns on a wide screen, or one column on a narrow one. */
export function ArticlePage(): ReactElement {
  const { articleId } = useParams({ from: "/article/$articleId" });
  const article = findArticle(articleId);
  const navigate = useNavigate();
  const wide = useWide();
  const phone = useMetroPlatform() === "phone";
  const { textSize } = usePreferences();
  const saved = useReadingList().includes(articleId);
  const [textOpen, setTextOpen] = useState(false);
  const textSizeButton = useRef<HTMLButtonElement>(null);
  const pin = usePin({
    id: `article-${articleId}`.slice(0, 64),
    name: article?.title ?? appName,
    path: `/article/${articleId}`,
  });
  useCharms({
    share: {
      data: () => (article ? { title: article.title, text: article.deck, url: location.href } : undefined),
    },
  });

  if (!article) {
    return (
      <NewsPage title="Article not found">
        <p className="news-empty">This article is no longer available.</p>
        <RouterLink to="/" className="news-text-link metro-target">
          Go to Daily
        </RouterLink>
      </NewsPage>
    );
  }

  const order = readingOrder(article);
  const index = order.findIndex((item) => item.id === article.id);
  const previous = order[index - 1];
  const next = index >= 0 ? order[index + 1] : undefined;
  const flip = (target: Article): void => {
    void navigate({ to: "/article/$articleId", params: { articleId: target.id }, replace: true });
  };

  const keyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.defaultPrevented || event.altKey || event.metaKey || isEditable(event.target)) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const forward = (event.key === "ArrowRight") !== rtl;
    const pan = event.currentTarget.querySelector<HTMLElement>(".news-reader-pan");
    const atEdge = (): boolean => {
      if (!pan) return true;
      const position = Math.abs(pan.scrollLeft);
      return forward ? position + pan.clientWidth >= pan.scrollWidth - 2 : position <= 1;
    };
    if (!event.ctrlKey && !atEdge()) return;
    const target = forward ? next : previous;
    if (!target) return;
    event.preventDefault();
    flip(target);
  };

  return (
    <main
      className="metro-page news-reader"
      data-wide={wide || undefined}
      data-text-size={textSize}
      onKeyDown={keyDown}
      aria-keyshortcuts="Control+ArrowLeft Control+ArrowRight"
    >
      <title>{`${article.title} - ${appName}`}</title>
      {!phone && (
        <div className="news-reader-back">
          <BackButton />
        </div>
      )}
      <Ready>
        <ArticleContent article={article} next={next} />
      </Ready>
      {!phone && <FlipArrows previous={previous} next={next} onFlip={flip} />}
      <PageBar
        sticky={textOpen || pin.open}
        start={[
          <AppBarButton
            key="previous"
            icon="previous"
            label="Previous article"
            disabled={!previous}
            onClick={() => previous && flip(previous)}
          />,
          <AppBarButton
            key="next"
            icon="next"
            label="Next article"
            disabled={!next}
            onClick={() => next && flip(next)}
          />,
        ]}
      >
        <AppBarButton
          key="text-size"
          icon="font"
          label="Text size"
          keepOpen
          popoverTarget={textSizeFlyout}
          ref={textSizeButton}
        />
        <AppBarToggleButton
          key="save"
          icon={saved ? "star-fill" : "star"}
          label="Reading list"
          checked={saved}
          onCheckedChange={() => {
            toggleReadingList(article.id);
          }}
        />
        {pin.command}
        <RefreshCommand key="refresh" />
      </PageBar>
      {pin.flyout}
      <Flyout
        id={textSizeFlyout}
        aria-label="Text size"
        onOpenChange={setTextOpen}
        anchor={textSizeButton}
        className="news-text-size-flyout"
      >
        <RadioGroup
          label="Text size"
          className="news-text-size-options"
          value={textSize}
          onValueChange={(value) => {
            if (isTextSize(value)) setTextSize(value);
          }}
        >
          {textSizes.map((size) => (
            <Radio key={size.value} value={size.value}>
              {size.label}
            </Radio>
          ))}
        </RadioGroup>
      </Flyout>
    </main>
  );
}
