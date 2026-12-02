import { GroupedList, ListView } from "@nmnmcc/metro-collections";
import { Button, Notice, SearchField } from "@nmnmcc/metro-controls";
import { useMetroPlatform, useSize } from "@nmnmcc/metro-core";
import { Page, SemanticZoom } from "@nmnmcc/metro-navigation";
import { useRef } from "react";
import type { KeyboardEvent, ReactElement, ReactNode, RefObject } from "react";

import { CategoryMenu, EmptyState, Overview, countLabel } from "./browse-parts.js";
import { CategoriesPane } from "./categories.js";
import { ItemRow } from "./item-row.js";
import { allItems, keepDeletedDays, recentlyDeleted } from "./model.js";
import type { Category, CategoryCounts, DateGroup, SavedItem } from "./model.js";

export interface UndoState {
  readonly ids: readonly string[];
  readonly message: string;
}

export interface BrowseProps {
  readonly title: string;
  readonly view: string;
  readonly category: Category | null;
  readonly categories: readonly Category[];
  readonly counts: CategoryCounts;
  readonly groups: readonly DateGroup<SavedItem>[];
  readonly now: number;
  readonly showThumbnails: boolean;
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly selected: readonly string[];
  readonly onSelectionChange: (keys: readonly string[]) => void;
  readonly openId: string | null;
  readonly onOpen: (item: SavedItem) => void;
  readonly onSelectView: (view: string) => void;
  readonly onDelete: () => void;
  readonly onShare: () => void;
  readonly undo: UndoState | null;
  readonly onUndo: () => void;
  readonly onDismissUndo: () => void;
  readonly zoomedOut: boolean;
  readonly onZoomedOutChange: (zoomedOut: boolean) => void;
  readonly canvasRef: RefObject<HTMLElement | null>;
}

/** Reading List itself: title, search, categories and the items grouped by the day they were saved. */
export function Browse({
  title,
  view,
  category,
  categories,
  counts,
  groups,
  now,
  showThumbnails,
  query,
  onQueryChange,
  selected,
  onSelectionChange,
  openId,
  onOpen,
  onSelectView,
  onDelete,
  onShare,
  undo,
  onUndo,
  onDismissUndo,
  zoomedOut,
  onZoomedOutChange,
  canvasRef,
}: BrowseProps): ReactElement {
  const platform = useMetroPlatform();
  const phone = platform === "phone";
  const area = useRef<HTMLElement>(null);
  const { width: measured } = useSize(area);
  const width = measured || window.innerWidth;
  const showCategories = !phone && width >= 900;
  const compact = phone || width < 600;
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  const viewTitle =
    view === recentlyDeleted ? "Recently deleted" : category ? category.name : view === allItems ? "All items" : title;

  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.key === "Delete" && selected.length > 0 && view !== recentlyDeleted) {
      event.preventDefault();
      onDelete();
    } else if (event.key === "Escape" && selected.length > 0) {
      event.preventDefault();
      onSelectionChange([]);
    }
  };

  const renderItem = (item: SavedItem): ReactNode => (
    <div className="rl-item-frame" data-open={item.id === openId || undefined}>
      <ItemRow item={item} now={now} showThumbnails={showThumbnails} />
    </div>
  );
  const shared = {
    groups,
    getKey: (item: SavedItem) => item.id,
    getLabel: (item: SavedItem) => item.title,
    renderItem,
    selectionMode: "multiple" as const,
    selectedKeys: selected,
    onSelectionChange,
    onItemClick: (item: SavedItem) => onOpen(item),
    "aria-label": `${viewTitle}, ${countLabel(total)}`,
    onKeyDown,
  };

  const list =
    total === 0 ? (
      <EmptyState view={view} query={query} categoryName={category?.name ?? null} onShare={onShare} />
    ) : compact ? (
      <GroupedList
        {...shared}
        className="rl-list rl-list--compact"
        jumpListLayout="list"
        groupMessages={{ jumpList: "Jump to a date", header: (label) => `${label}, show all dates` }}
      />
    ) : (
      <SemanticZoom
        className="rl-zoom"
        label="Dates"
        axis="vertical"
        zoomOutLabel="Show dates"
        zoomedOut={zoomedOut}
        onZoomedOutChange={onZoomedOutChange}
        overview={<Overview groups={groups} />}
        groups={groups.map((group) => ({ id: group.key, label: group.label, summary: countLabel(group.items.length) }))}
      >
        <ListView {...shared} className="rl-list" estimatedItemSize={120} />
      </SemanticZoom>
    );

  return (
    <Page
      ref={area}
      className="rl-page"
      title={phone ? viewTitle.toLocaleLowerCase("en") : "Reading List"}
      appTitle="Reading List"
      utilities={
        <search className="rl-search">
          <SearchField
            label="Search Reading List"
            placeholder="Search"
            value={query}
            onValueChange={onQueryChange}
            onQuerySubmit={() =>
              area.current?.querySelector<HTMLElement>("[role='option'][tabindex='0'], [role='option']")?.focus()
            }
          />
        </search>
      }
    >
      <div className="rl-browse" data-categories={showCategories || undefined}>
        {showCategories && (
          <CategoriesPane categories={categories} counts={counts} view={view} onSelect={onSelectView} />
        )}
        <section ref={canvasRef} className="rl-list-area" aria-label={viewTitle}>
          {!showCategories && (
            <CategoryMenu
              categories={categories}
              counts={counts}
              view={view}
              viewTitle={viewTitle}
              onSelect={onSelectView}
            />
          )}
          {undo && (
            <Notice
              className="rl-undo"
              kind="info"
              action={<Button onClick={onUndo}>Undo</Button>}
              close={{ label: "Dismiss", onClose: onDismissUndo }}
            >
              {undo.message}
            </Notice>
          )}
          {view === recentlyDeleted && total > 0 && (
            <p className="rl-deleted-note">
              Items are removed for good {keepDeletedDays} days after you delete them. Select items to restore them.
            </p>
          )}
          {list}
        </section>
      </div>
    </Page>
  );
}
