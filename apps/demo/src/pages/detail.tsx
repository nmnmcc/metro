import type { MetroHistory, MetroStyle } from "@nmnmcc/metro";
import { Button, browserHost, Flyout, Icon, IconButton, Link, Text, TextField, Tooltip } from "@nmnmcc/metro";
import type { ReactElement } from "react";
import { useRef, useState } from "react";
import type { Language, Photo, Translate } from "../data.js";
import { placeNames } from "../data.js";
import type { Route } from "../routes.js";
import { href } from "../routes.js";
import { saved, stored } from "../storage.js";
import { formatDate, PhotoCover } from "./gallery.js";

const host = browserHost();

interface DetailProps {
  photo: Photo;
  items: readonly Photo[];
  history: MetroHistory<Route>;
  locale: Language;
  t: Translate;
}

export function Detail({ photo, items, history, locale, t }: DetailProps): ReactElement {
  const [note, setNote] = useState(() => {
    const value = stored(`draft:${photo.id}`);
    return typeof value === "string" ? value : "";
  });
  const [zoom, setZoom] = useState(1);
  const [copied, setCopied] = useState(false);
  const link = useRef<HTMLInputElement>(null);
  const index = items.findIndex((item) => item.id === photo.id);
  const prev = items[index - 1];
  const next = items[index + 1];
  const url = new URL(href(`/photo/${photo.id}`), location.href).href;
  const style: MetroStyle = { "--photo-zoom": zoom };

  return (
    <article className="photo-detail">
      <div className="detail-media-column">
        <div
          className="detail-photo-frame"
          tabIndex={zoom > 1 ? 0 : undefined}
          aria-label={photo.name[locale]}
          role="region"
        >
          <figure className="detail-photo" style={style}>
            <PhotoCover photo={photo} locale={locale} />
          </figure>
        </div>
        <div className="detail-actions">
          <div className="detail-actions">
            <Tooltip
              label={t("zoomOut")}
              trigger={(props) => (
                <IconButton
                  {...props}
                  icon="zoom-out"
                  label={t("zoomOut")}
                  aria-disabled={zoom <= 1}
                  onClick={() => setZoom(Math.max(1, zoom - 0.5))}
                />
              )}
            />
            <output>{new Intl.NumberFormat(locale, { style: "percent" }).format(zoom)}</output>
            <Tooltip
              label={t("zoomIn")}
              trigger={(props) => (
                <IconButton
                  {...props}
                  icon="zoom-in"
                  label={t("zoomIn")}
                  aria-disabled={zoom >= 3}
                  onClick={() => setZoom(Math.min(3, zoom + 0.5))}
                />
              )}
            />
          </div>
          <div className="detail-actions">
            {prev && (
              <Link {...history.link(`/photo/${prev.id}`)} data-metro-focus="previous-photo">
                <Icon name="back" />
                {t("previous")}
              </Link>
            )}
            {next && (
              <Link {...history.link(`/photo/${next.id}`)} data-metro-focus="next-photo">
                {t("next")}
                <Icon name="next" />
              </Link>
            )}
          </div>
        </div>
      </div>
      <div className="detail-information">
        {!history.canGoBack && (
          <Link {...history.link(photo.place === "imports" ? "/albums" : "/places")}>
            {photo.place === "imports" ? t("albums") : t("places")}
            <Icon name="next" />
          </Link>
        )}
        <Text as="h2" roleStyle="section-title">
          {placeNames[photo.place][locale]}
        </Text>
        <Text as="p" className="metro-muted">
          {formatDate(photo.date, locale)}
        </Text>
        <TextField
          label={t("notes")}
          value={note}
          hint={t("draft")}
          onChange={(event) => {
            const nextNote = event.currentTarget.value;
            setNote(nextNote);
            try {
              saved(`draft:${photo.id}`, nextNote);
            } catch {
              /* The current draft remains in memory. */
            }
          }}
        />
        <div className="detail-actions">
          {host.share ? (
            <Button
              variant="primary"
              onClick={() => {
                void host.share?.({ title: photo.name[locale], url }).catch(() => {
                  setCopied(false);
                });
              }}
            >
              <Icon name="share" />
              {t("share")}
            </Button>
          ) : (
            <Flyout
              title={t("share")}
              closeLabel={t("close")}
              onOpenChange={() => setCopied(false)}
              trigger={(props) => (
                <Button {...props} variant="primary">
                  <Icon name="share" />
                  {t("share")}
                </Button>
              )}
            >
              <TextField
                ref={link}
                label={t("link")}
                value={url}
                readOnly
                onFocus={(event) => event.currentTarget.select()}
              />
              <Button
                onClick={() => {
                  if (!navigator.clipboard) {
                    link.current?.focus();
                    return;
                  }
                  void navigator.clipboard.writeText(url).then(
                    () => setCopied(true),
                    () => link.current?.focus(),
                  );
                }}
              >
                {t("copy")}
              </Button>
              {copied && <Text role="status">{t("copied")}</Text>}
            </Flyout>
          )}
          {host.print && (
            <Button onClick={host.print}>
              <Icon name="print" />
              {t("print")}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
