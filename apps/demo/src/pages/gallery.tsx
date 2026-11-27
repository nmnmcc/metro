import type { MetroHistory, MetroStyle } from "@nmnmcc/metro";
import {
  animateCollectionChange,
  Button,
  Checkbox,
  ContentTile,
  HubSection,
  Icon,
  Link,
  PanRegion,
  Select,
  SemanticZoom,
  Text,
  TextField,
  useCrossSlide,
} from "@nmnmcc/metro";
import type { ReactElement } from "react";
import { useId, useMemo, useRef } from "react";
import type { Language, Photo, Translate } from "../data.js";
import { albumPreviews, imageSheet, photoCount, placeNames } from "../data.js";
import type { Route, SectionRoute } from "../routes.js";

export type Sort = "newest" | "name";

interface GalleryProps {
  photos: readonly Photo[];
  locale: Language;
  t: Translate;
  history: MetroHistory<Route>;
}

export function formatDate(date: string, locale: Language): string {
  return new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(
    new Date(date),
  );
}

export function PhotoCover({
  photo,
  locale,
  decorative = false,
}: {
  photo: Photo;
  locale: Language;
  decorative?: boolean;
}): ReactElement {
  const col = (photo.cell ?? 0) % 3;
  const row = Math.floor((photo.cell ?? 0) / 3);
  const style: MetroStyle = {
    "--photo-sheet": `url("${imageSheet}")`,
    "--crop-x": `${col * 50}%`,
    "--crop-y": `${row * 100}%`,
  };
  return photo.source ? (
    <img src={photo.source} alt={decorative ? "" : photo.alt[locale]} className="photo-cover photo-cover--native" />
  ) : (
    <div
      className="photo-cover"
      style={style}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : photo.alt[locale]}
    />
  );
}

export function Hub({ photos, locale, t, history }: GalleryProps): ReactElement {
  const recentHeading = useId();
  const albumsHeading = useId();
  const placesHeading = useId();
  const places = (["riverside", "mountains", "coast", "imports"] as const).flatMap((place) => {
    const photo = photos.find((item) => item.place === place);
    return photo ? [{ place, photo }] : [];
  });

  function allLink(route: SectionRoute, name: "albums" | "places"): ReactElement {
    return (
      <Link {...history.link(route)} data-metro-focus={`all-${name}`} aria-label={`${t("viewAll")} · ${t(name)}`}>
        {t("viewAll")}
      </Link>
    );
  }

  return (
    <PanRegion label={t("browse")} className="gallery-hub">
      <HubSection label={t("recent")} className="hub-recent" id={recentHeading} aria-label={t("recent")}>
        <div className="recent-list">
          {photos.slice(0, 6).map((photo) => (
            <ContentTile
              key={photo.id}
              {...history.link(`/photo/${photo.id}`)}
              data-metro-anchor={`recent-${photo.id}`}
              data-metro-focus={`recent-${photo.id}`}
              className="recent-photo"
              title={photo.name[locale]}
              description={formatDate(photo.date, locale)}
              media={<PhotoCover photo={photo} locale={locale} decorative />}
            />
          ))}
        </div>
      </HubSection>
      <HubSection
        label={t("albums")}
        className="hub-albums"
        id={albumsHeading}
        aria-label={t("albums")}
        headingAction={
          <Link {...history.link("/albums")} data-metro-focus="albums-heading">
            {t("albums")}
            <Icon name="next" />
          </Link>
        }
        viewAll={allLink("/albums", "albums")}
      >
        <div className="album-tiles">
          {albumPreviews.map(({ id, label }) => {
            const photo = photos.find((item) => item.id === id);
            return (
              photo && (
                <ContentTile
                  key={id}
                  {...history.link(`/photo/${id}`)}
                  title={label[locale]}
                  data-metro-anchor={`album-${id}`}
                  data-metro-focus={`album-${id}`}
                  className="album-tile"
                  media={<PhotoCover photo={photo} locale={locale} decorative />}
                />
              )
            );
          })}
        </div>
      </HubSection>
      <HubSection
        label={t("places")}
        className="hub-places"
        id={placesHeading}
        aria-label={t("places")}
        headingAction={
          <Link {...history.link("/places")} data-metro-focus="places-heading">
            {t("places")}
            <Icon name="next" />
          </Link>
        }
        viewAll={allLink("/places", "places")}
      >
        <div className="place-tiles">
          {places.map(({ photo, place }) => (
            <ContentTile
              key={place}
              {...history.link(`/photo/${photo.id}`)}
              title={placeNames[place][locale]}
              className="place-tile"
              description={photoCount(photos.filter((item) => item.place === place).length, locale)}
              data-metro-anchor={`place-${place}`}
              data-metro-focus={`place-${place}`}
              media={<PhotoCover photo={photo} locale={locale} decorative />}
            />
          ))}
        </div>
      </HubSection>
    </PanRegion>
  );
}

interface GalleryItemProps {
  photo: Photo;
  locale: Language;
  history: MetroHistory<Route>;
  selected: boolean;
  toggle: (id: string) => void;
  t: Translate;
}

function GalleryItem({ photo, locale, history, selected, toggle, t }: GalleryItemProps): ReactElement {
  const labelId = useId();
  const gesture = useCrossSlide({ axis: "vertical", onSelect: () => toggle(photo.id) });

  return (
    <article
      {...gesture.handlers}
      style={{ touchAction: gesture.touchAction }}
      data-cross-preview={gesture.preview || undefined}
      data-metro-motion-item={photo.id}
      data-metro-anchor={photo.id}
      className="gallery-item"
    >
      <ContentTile
        {...history.link(`/photo/${photo.id}`)}
        title={<span id={labelId}>{photo.name[locale]}</span>}
        description={formatDate(photo.date, locale)}
        data-metro-focus={`photo-${photo.id}`}
        data-selected={selected}
        media={<PhotoCover photo={photo} locale={locale} decorative />}
      />
      <Checkbox
        checked={selected}
        onCheckedChange={() => toggle(photo.id)}
        label={
          <>
            <span>{t("select")}</span>
            <span className="metro-visually-hidden"> {photo.name[locale]}</span>
          </>
        }
      />
    </article>
  );
}

export function filterPhotos(photos: readonly Photo[], locale: Language, query: string): Photo[] {
  const needle = query.trim().toLocaleLowerCase(locale);
  return photos.filter((photo) => photo.name[locale].toLocaleLowerCase(locale).includes(needle));
}

export interface GalleryView {
  search: string;
  sort: Sort;
}

interface CollectionProps extends GalleryProps {
  route: SectionRoute;
  view: GalleryView;
  setView: (view: GalleryView) => void;
  selected: ReadonlySet<string>;
  toggle: (id: string) => void;
  selectVisible: (ids: readonly string[]) => void;
}

export function Collection({
  route,
  photos,
  locale,
  t,
  history,
  view,
  setView,
  selected,
  toggle,
  selectVisible,
}: CollectionProps): ReactElement {
  const items = useRef<HTMLDivElement>(null);
  const selectLabel = `sort-${route.slice(1)}`;
  const collator = useMemo(() => new Intl.Collator(locale, { sensitivity: "base" }), [locale]);
  const visible = filterPhotos(photos, locale, view.search).toSorted((a, b) =>
    view.sort === "name" ? collator.compare(a.name[locale], b.name[locale]) : b.date.localeCompare(a.date),
  );
  const grouped = new Map<string, Photo[]>();
  for (const photo of visible) {
    const id = route === "/albums" ? photo.date.slice(0, 7) : photo.place;
    const group = grouped.get(id);
    if (group) group.push(photo);
    else grouped.set(id, [photo]);
  }
  const groups = Array.from(grouped, ([id, list]) => ({
    id,
    list,
    label:
      id in placeNames
        ? placeNames[id as keyof typeof placeNames][locale]
        : new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(
            new Date(`${id}-01`),
          ),
    summary: photoCount(list.length, locale),
  }));
  const visibleSelected = visible.filter((photo) => selected.has(photo.id)).length;
  const checked = visibleSelected === 0 ? false : visibleSelected === visible.length ? true : "indeterminate";

  return (
    <div className="collection-body">
      <div className="collection-tools">
        <TextField
          id={`search-${route.slice(1)}`}
          type="search"
          label={t("search")}
          value={view.search}
          onChange={(event) => {
            const search = event.currentTarget.value;
            animateCollectionChange(items.current, () => setView({ ...view, search }));
          }}
        />
        <Select
          id={selectLabel}
          label={t("sort")}
          placeholder={t("newest")}
          options={[
            { value: "newest", label: t("newest") },
            { value: "name", label: t("name") },
          ]}
          value={[view.sort]}
          onValueChange={({ value }) => {
            const sort = value[0];
            if (sort === "newest" || sort === "name")
              animateCollectionChange(items.current, () => setView({ ...view, sort }));
          }}
        />
        <Checkbox
          label={t("selectAll")}
          checked={checked}
          disabled={!visible.length}
          onCheckedChange={() => selectVisible(visible.map((photo) => photo.id))}
        />
      </div>
      {!groups.length && (
        <Text as="p" roleStyle="body" className="metro-muted">
          {t("none")}
        </Text>
      )}
      <div ref={items} hidden={!groups.length}>
        <SemanticZoom label={t("grid")} showOverviewLabel={t("overview")} showItemsLabel={t("items")} groups={groups}>
          <div className="collection-groups">
            {groups.map(({ id, label, list }) => (
              <section data-metro-anchor={id} className="collection-group" key={id}>
                <Text roleStyle="section-title" as="h2" tabIndex={-1}>
                  {label}
                </Text>
                <div className="photo-grid">
                  {list.map((photo) => (
                    <GalleryItem
                      key={photo.id}
                      photo={photo}
                      selected={selected.has(photo.id)}
                      toggle={toggle}
                      history={history}
                      locale={locale}
                      t={t}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </SemanticZoom>
      </div>
      {groups.length === 0 && view.search && (
        <Button onClick={() => setView({ ...view, search: "" })}>{t("clearSearch")}</Button>
      )}
    </div>
  );
}
