import { classes } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import type { ReactElement, ReactNode } from "react";

import { imageCollectionCaption, layoutText, textLimits } from "../content/tile-content.js";
import type { FormFactor, TileImage, TileLayout, TileSize, TileText } from "../content/tile-content.js";

type Limits = Readonly<Record<TileText["kind"], number>>;

/** Decorative image: tile content is hidden from assistive technology; its alt text joins the tile's name. */
export function TileImg({
  image,
  className,
}: {
  image: TileImage | undefined;
  className?: string;
}): ReactElement | null {
  if (!image) return null;
  return (
    <img className={classes("metro-tile-image", className)} src={image.src} alt="" decoding="async" draggable={false} />
  );
}

const clamp = (lines: number): MetroStyle => ({ "--metro-tile-lines": lines });

/**
 * Pairs each entry with a key for its place. A layout's lines, image slots, mosaic cells and list rows are fields
 * filled in order: they have no identity apart from their position, and repeats (two equal lines) are allowed.
 */
export function slots<T>(
  entries: readonly T[],
): readonly { readonly key: string; readonly entry: T; readonly position: number }[] {
  return entries.map((entry, position) => ({ key: `slot-${position}`, entry, position }));
}

function Lines({ lines, className = "metro-tile-line" }: { lines: readonly string[]; className?: string }): ReactNode {
  return slots(lines).map(({ key, entry }) => (
    <span key={key} className={className}>
      {entry}
    </span>
  ));
}

/** Renders a text group with the line limits of its place. */
export function TileTextGroup({ text, limits }: { text: TileText; limits: Limits }): ReactElement {
  switch (text.kind) {
    case "heading-lines":
      return (
        <span className="metro-tile-text">
          <span className="metro-tile-heading">{text.heading}</span>
          <Lines lines={text.lines} />
        </span>
      );
    case "heading-body":
      return (
        <span className="metro-tile-text">
          <span className="metro-tile-heading">{text.heading}</span>
          <span className="metro-tile-body" style={clamp(limits["heading-body"])}>
            {text.body}
          </span>
        </span>
      );
    case "lines":
      return (
        <span className="metro-tile-text">
          <Lines lines={text.lines} />
        </span>
      );
    case "body":
      return (
        <span className="metro-tile-text">
          <span className="metro-tile-body" style={clamp(limits.body)}>
            {text.body}
          </span>
        </span>
      );
    case "large-body":
      return (
        <span className="metro-tile-text">
          <span className="metro-tile-body metro-tile-body--large" style={clamp(limits["large-body"])}>
            {text.body}
          </span>
        </span>
      );
  }
}

/** One large image and up to four small ones (desktop), or a mosaic of flipping blocks (phone). */
function Collection({
  images,
  size,
  formFactor,
  mosaic,
}: {
  images: readonly TileImage[];
  size: TileSize;
  formFactor: FormFactor;
  mosaic?: readonly number[];
}): ReactElement {
  if (formFactor === "phone") {
    const cells = mosaic ?? Array.from({ length: size === "medium" ? 9 : 18 }, (_, index) => index);
    return (
      <span className="metro-tile-mosaic">
        {slots(cells).map(({ key, entry: imageIndex, position }) => (
          <span key={key} className="metro-tile-mosaic-cell" data-cell={position}>
            <TileImg image={images[imageIndex % images.length]} />
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className={classes("metro-tile-collection", size === "large" && "metro-tile-collection--large")}>
      {slots(images.slice(0, 5)).map(({ key, entry: image, position }) => (
        <span key={key} className="metro-tile-collection-item" data-slot={position}>
          <TileImg image={image} />
        </span>
      ))}
    </span>
  );
}

const peekLimits = (size: TileSize): Limits => (size === "medium" ? textLimits.medium : textLimits.wide);

/** Props for `TileFace`. */
export interface TileFaceProps {
  layout: TileLayout;
  size: TileSize;
  formFactor: FormFactor;
  /** Badge text or icon drawn beside a phone icon layout. */
  iconBadge?: ReactNode;
  /** Image index per phone mosaic cell. */
  mosaic?: readonly number[];
}

/**
 * Draws one tile layout. Peek layouts render both faces stacked (front, then back) inside `.metro-tile-peek`, and
 * the tile moves between them.
 */
export function TileFace({ layout, size, formFactor, iconBadge, mosaic }: TileFaceProps): ReactElement {
  const limits: Limits = size === "large" ? textLimits.large : size === "medium" ? textLimits.medium : textLimits.wide;
  const face = (children: ReactNode, extra?: string): ReactElement => (
    <span className={classes("metro-tile-face", extra)} data-layout={layout.layout}>
      {children}
    </span>
  );
  switch (layout.layout) {
    case "heading-lines":
    case "heading-body":
    case "lines":
    case "body":
    case "large-body":
      return face(<TileTextGroup text={layoutText(layout)} limits={limits} />, "metro-tile-face--text");
    case "columns": {
      const template = { even: "1fr 1fr", "wide-label": "3fr 2fr", "narrow-label": "1fr 2fr" }[layout.split];
      return face(
        <span className="metro-tile-text">
          {layout.heading !== undefined && <span className="metro-tile-heading">{layout.heading}</span>}
          <span className="metro-tile-columns" style={{ gridTemplateColumns: template }}>
            {slots(layout.rows).flatMap(({ key, entry: [label, value] }) => [
              <span key={`${key}-label`} className="metro-tile-line" data-column="label">
                {label}
              </span>,
              <span key={`${key}-value`} className="metro-tile-line">
                {value}
              </span>,
            ])}
          </span>
        </span>,
        "metro-tile-face--text",
      );
    }
    case "block":
      return face(
        <>
          <span className="metro-tile-block">{layout.block}</span>
          <span className="metro-tile-line metro-tile-block-label">{layout.label}</span>
        </>,
      );
    case "block-lines":
    case "block-body":
      return face(
        <>
          <span className="metro-tile-text">
            {layout.layout === "block-lines" ? (
              <Lines lines={layout.lines} />
            ) : (
              <span className="metro-tile-body" style={clamp(4)}>
                {layout.body}
              </span>
            )}
          </span>
          <span className="metro-tile-block-group">
            <span className="metro-tile-block">{layout.block}</span>
            <span className="metro-tile-line metro-tile-block-label">{layout.label}</span>
          </span>
        </>,
      );
    case "image":
      return face(<TileImg image={layout.image} className="metro-tile-image--fill" />);
    case "icon":
      return face(
        <span className="metro-tile-icon-group">
          <TileImg image={layout.icon} className="metro-tile-icon" />
          {iconBadge}
        </span>,
      );
    case "icon-text":
      return face(
        <>
          <span className="metro-tile-text">
            {layout.heading !== undefined && <span className="metro-tile-heading">{layout.heading}</span>}
            <Lines lines={layout.lines ?? []} />
          </span>
          <span className="metro-tile-icon-group metro-tile-icon-group--corner">
            <TileImg image={layout.icon} className="metro-tile-icon" />
            {iconBadge}
          </span>
        </>,
      );
    case "image-collection": {
      const caption = imageCollectionCaption(layout);
      return face(
        <>
          <Collection images={layout.images} size={size} formFactor={formFactor} {...(mosaic ? { mosaic } : {})} />
          {caption && (
            <span className="metro-tile-caption">
              <TileTextGroup text={caption} limits={{ ...limits, body: 2, lines: 2 }} />
            </span>
          )}
        </>,
      );
    }
    case "banner":
      return face(
        <>
          <span className="metro-tile-banner">
            <TileImg image={layout.image} className="metro-tile-image--fill" />
          </span>
          <span className="metro-tile-caption">
            <TileTextGroup
              text={layout.caption}
              limits={{ ...limits, body: formFactor === "phone" ? 1 : 2, lines: 2 }}
            />
          </span>
        </>,
      );
    case "thumbnail":
      return face(
        <>
          <TileImg image={layout.image} className="metro-tile-thumbnail" />
          <TileTextGroup text={layout.text} limits={textLimits.wide} />
        </>,
      );
    case "thumbnail-portrait":
      return face(
        <>
          <TileTextGroup
            text={{ kind: "heading-body", heading: layout.heading, body: layout.body }}
            limits={textLimits.wide}
          />
          <TileImg image={layout.image} className="metro-tile-thumbnail metro-tile-thumbnail--portrait" />
        </>,
      );
    case "peek-image":
    case "peek-collection":
    case "peek-banner": {
      const front =
        layout.layout === "peek-collection" ? (
          <Collection images={layout.images} size={size} formFactor={formFactor} {...(mosaic ? { mosaic } : {})} />
        ) : layout.layout === "peek-banner" ? (
          <span className="metro-tile-banner">
            <TileImg image={layout.image} className="metro-tile-image--fill" />
          </span>
        ) : (
          <TileImg image={layout.image} className="metro-tile-image--fill" />
        );
      const thumbnail = "thumbnail" in layout ? layout.thumbnail : undefined;
      return (
        <span className="metro-tile-peek" data-layout={layout.layout}>
          <span className="metro-tile-face metro-tile-face--front" data-layout={layout.layout}>
            {front}
          </span>
          <span
            className="metro-tile-face metro-tile-face--back"
            data-layout={layout.layout}
            data-thumbnail={thumbnail ? "" : undefined}
          >
            {thumbnail && <TileImg image={thumbnail} className="metro-tile-thumbnail" />}
            <TileTextGroup text={layout.back} limits={peekLimits(size)} />
          </span>
        </span>
      );
    }
    case "headline":
      return face(
        <span className="metro-tile-text">
          <span className="metro-tile-body metro-tile-body--large" style={clamp(2)}>
            {layout.heading}
          </span>
          <span className="metro-tile-subheadings">
            <Lines lines={layout.subheadings} className="metro-tile-heading" />
          </span>
          <Lines lines={layout.lines} />
        </span>,
        "metro-tile-face--text",
      );
    case "list":
      return face(
        <span className="metro-tile-list">
          {slots(layout.items).map(({ key, entry }) => (
            <TileTextGroup key={key} text={entry} limits={textLimits.list} />
          ))}
        </span>,
        "metro-tile-face--text",
      );
    case "block-summary":
      return face(
        <>
          <span className="metro-tile-text">
            <span className="metro-tile-body metro-tile-body--large" style={clamp(2)}>
              {layout.heading}
            </span>
            <Lines lines={layout.lines} />
          </span>
          <span className="metro-tile-summary">
            <span className="metro-tile-details">
              <Lines lines={layout.details} />
            </span>
            <span className="metro-tile-block-group">
              <span className="metro-tile-block">{layout.block}</span>
              <span className="metro-tile-line metro-tile-block-label">{layout.label}</span>
            </span>
          </span>
        </>,
      );
    case "block-image":
      return face(
        <>
          <TileImg image={layout.image} className="metro-tile-image--fill" />
          <span className="metro-tile-scrim">
            <span className="metro-tile-block">{layout.block}</span>
            <Lines lines={layout.headings} className="metro-tile-heading" />
            <span className="metro-tile-details">
              <Lines lines={layout.details} />
            </span>
          </span>
        </>,
      );
    case "overlay":
      return face(
        <>
          <TileImg image={layout.image} className="metro-tile-image--fill" />
          {layout.heading !== undefined && (
            <span className="metro-tile-scrim metro-tile-scrim--top">
              <span className="metro-tile-body metro-tile-body--large" style={clamp(2)}>
                {layout.heading}
              </span>
            </span>
          )}
          {layout.text && (
            <span className="metro-tile-scrim metro-tile-scrim--bottom">
              <TileTextGroup text={layout.text} limits={{ ...limits, body: 3, lines: 3 }} />
            </span>
          )}
        </>,
      );
    case "thumbnail-list":
      return face(
        <>
          {layout.heading !== undefined && <span className="metro-tile-heading">{layout.heading}</span>}
          <span className="metro-tile-list" data-placement={layout.placement ?? "start"}>
            {slots(layout.items).map(({ key, entry: item }) => (
              <span key={key} className="metro-tile-list-item">
                <TileImg
                  image={item.image}
                  className={classes(
                    "metro-tile-thumbnail",
                    layout.placement === "end" && "metro-tile-thumbnail--portrait",
                  )}
                />
                <TileTextGroup text={item.text} limits={textLimits["thumbnail-list"]} />
              </span>
            ))}
          </span>
        </>,
        "metro-tile-face--text",
      );
    case "thumbnail-summary":
      return face(
        <>
          <TileImg image={layout.image} className="metro-tile-thumbnail" />
          <span className="metro-tile-text">
            <span className="metro-tile-heading">{layout.heading}</span>
            <span className="metro-tile-body" style={clamp(2)}>
              {layout.body}
            </span>
            {layout.line !== undefined && <span className="metro-tile-line">{layout.line}</span>}
          </span>
        </>,
        "metro-tile-face--text",
      );
  }
}
