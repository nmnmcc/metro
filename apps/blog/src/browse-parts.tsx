import { Button } from "@nmnmcc/metro-controls";
import { Icon } from "@nmnmcc/metro-core";
import { Menu, MenuItem, MenuSeparator } from "@nmnmcc/metro-overlays";
import { useRef, useState } from "react";
import type { ReactElement } from "react";

import { CategoryForm } from "./categories.js";
import { allItems, createCategory, deleteCategory, keepDeletedDays, recentlyDeleted, renameCategory } from "./model.js";
import type { Category, CategoryCounts, DateGroup, SavedItem } from "./model.js";

export function countLabel(count: number): string {
  return `${count} ${count === 1 ? "item" : "items"}`;
}

export function Overview({ groups }: { groups: readonly DateGroup<SavedItem>[] }): ReactElement {
  return (
    <ul className="rl-overview" aria-label="Dates">
      {groups.map((group) => (
        <li key={group.key}>
          <button type="button" className="rl-overview-group" data-metro-anchor={group.key}>
            <span className="rl-overview-label">{group.label}</span>
            <span className="rl-overview-count">{countLabel(group.items.length)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function CategoryMenu({
  categories,
  counts,
  view,
  viewTitle,
  onSelect,
}: {
  categories: readonly Category[];
  counts: CategoryCounts;
  view: string;
  viewTitle: string;
  onSelect: (view: string) => void;
}): ReactElement {
  const [editing, setEditing] = useState<"new" | "rename" | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const currentCategory = categories.find((category) => category.id === view);
  const entries = [
    { id: allItems, label: "All items", count: counts.all },
    ...categories.map((category) => ({
      id: category.id,
      label: category.name,
      count: counts.byCategory.get(category.id) ?? 0,
    })),
    { id: recentlyDeleted, label: "Recently deleted", count: counts.deleted },
  ];
  return (
    <div className="rl-category-menu">
      <Menu
        placement="bottom"
        trigger={
          <button
            ref={trigger}
            type="button"
            className="rl-header-menu metro-target"
            aria-label={`Category: ${viewTitle}`}
          >
            <span>{viewTitle}</span>
            <Icon name="down" />
          </button>
        }
      >
        {entries.map(({ id, label, count }) => (
          <MenuItem key={id} aria-current={view === id ? "page" : undefined} onClick={() => onSelect(id)}>
            {label} ({count})
          </MenuItem>
        ))}
        <MenuSeparator />
        <MenuItem onClick={() => setEditing("new")}>New category</MenuItem>
        {currentCategory && (
          <>
            <MenuItem onClick={() => setEditing("rename")}>Rename current category</MenuItem>
            <MenuItem
              onClick={() => {
                deleteCategory(currentCategory.id);
                onSelect(allItems);
              }}
            >
              Delete current category
            </MenuItem>
          </>
        )}
      </Menu>
      {editing && (
        <CategoryForm
          key={editing}
          label={editing === "rename" ? "Category name" : "New category"}
          initial={editing === "rename" ? (currentCategory?.name ?? "") : ""}
          submitLabel={editing === "rename" ? "Rename" : "Add"}
          onDone={(name) => {
            if (name && editing === "new") onSelect(createCategory(name).id);
            if (name && editing === "rename" && currentCategory) renameCategory(currentCategory.id, name);
            setEditing(null);
            trigger.current?.focus();
          }}
        />
      )}
    </div>
  );
}

export function EmptyState({
  view,
  query,
  categoryName,
  onShare,
}: {
  view: string;
  query: string;
  categoryName: string | null;
  onShare: () => void;
}): ReactElement {
  if (query.trim()) {
    return (
      <output className="rl-empty">
        <p className="rl-empty-title">No results for “{query.trim()}”</p>
        <p>Check the spelling, or try searching for a different title or source.</p>
      </output>
    );
  }
  if (view === recentlyDeleted) {
    return (
      <div className="rl-empty">
        <p className="rl-empty-title">Nothing has been deleted recently</p>
        <p>Deleted items wait here for {keepDeletedDays} days, so you can restore them if you change your mind.</p>
      </div>
    );
  }
  if (categoryName !== null) {
    return (
      <div className="rl-empty">
        <p className="rl-empty-title">There’s nothing in {categoryName} yet</p>
        <p>
          Go to All items, select the things that belong here, and then choose Add to category in the app bar. You can
          also pick this category when you share a page to Reading List.
        </p>
      </div>
    );
  }
  return (
    <div className="rl-empty">
      <p className="rl-empty-title">Your reading list is empty</p>
      <p>
        When you find something you want to read later, open Share in the app you’re using and choose Reading List. It
        will be waiting here, sorted by the day you saved it.
      </p>
      <Button onClick={onShare}>Share a page</Button>
    </div>
  );
}
