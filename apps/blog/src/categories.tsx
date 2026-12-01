import { Button, TextField } from "@nmnmcc/metro-controls";
import { Icon } from "@nmnmcc/metro-core";
import { ContextMenu, MenuItem } from "@nmnmcc/metro-overlays";
import { useState } from "react";
import type { SubmitEvent, ReactElement } from "react";

import type { Category } from "./library.js";
import { allItems, recentlyDeleted } from "./location.js";
import { createCategory, deleteCategory, renameCategory } from "./store.js";
import type { CategoryCounts } from "./store.js";

/** The name and form used to add or rename a category, shared by the pane, the header menu and the flyout. */
export function CategoryForm({
  label,
  initial = "",
  submitLabel,
  onDone,
  focusOnMount = true,
}: {
  label: string;
  initial?: string;
  submitLabel: string;
  onDone: (name: string | null) => void;
  focusOnMount?: boolean;
}): ReactElement {
  const [name, setName] = useState(initial);
  const trimmed = name.trim();
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (trimmed) onDone(trimmed);
  };
  return (
    <form
      className="rl-category-form"
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onDone(null);
      }}
    >
      <TextField
        label={label}
        value={name}
        onValueChange={setName}
        maxLength={40}
        autoComplete="off"
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- the field appears because the user asked to type a name
        autoFocus={focusOnMount}
      />
      <Button type="submit" disabled={!trimmed}>
        {submitLabel}
      </Button>
    </form>
  );
}

function CategoryLink({
  label,
  count,
  current,
  onSelect,
  icon,
}: {
  label: string;
  count: number;
  current: boolean;
  onSelect: () => void;
  icon?: "delete" | undefined;
}): ReactElement {
  return (
    <button
      type="button"
      className="rl-category metro-target"
      aria-current={current ? "page" : undefined}
      onClick={onSelect}
    >
      {icon && <Icon name={icon} />}
      <span className="rl-category-name">{label}</span>
      <span className="rl-category-count" aria-label={`${count} ${count === 1 ? "item" : "items"}`}>
        {count}
      </span>
    </button>
  );
}

/** Categories at the start edge: All items, the user's categories, a way to add one, and Recently deleted. */
export function CategoriesPane({
  categories,
  counts,
  view,
  onSelect,
}: {
  categories: readonly Category[];
  counts: CategoryCounts;
  view: string;
  onSelect: (view: string) => void;
}): ReactElement {
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  return (
    <nav className="rl-categories" aria-label="Categories">
      <ul className="rl-category-list">
        <li>
          <CategoryLink
            label="All items"
            count={counts.all}
            current={view === allItems}
            onSelect={() => onSelect(allItems)}
          />
        </li>
        {categories.map((category) => (
          <li key={category.id}>
            {renaming === category.id ? (
              <CategoryForm
                label="Category name"
                initial={category.name}
                submitLabel="Rename"
                onDone={(name) => {
                  if (name) renameCategory(category.id, name);
                  setRenaming(null);
                }}
              />
            ) : (
              <ContextMenu
                label={`${category.name} options`}
                items={
                  <>
                    <MenuItem onClick={() => setRenaming(category.id)}>Rename</MenuItem>
                    <MenuItem
                      onClick={() => {
                        if (view === category.id) onSelect(allItems);
                        deleteCategory(category.id);
                      }}
                    >
                      Delete category
                    </MenuItem>
                  </>
                }
              >
                <CategoryLink
                  label={category.name}
                  count={counts.byCategory.get(category.id) ?? 0}
                  current={view === category.id}
                  onSelect={() => onSelect(category.id)}
                />
              </ContextMenu>
            )}
          </li>
        ))}
        <li>
          {adding ? (
            <CategoryForm
              label="New category"
              submitLabel="Add"
              onDone={(name) => {
                if (name) createCategory(name);
                setAdding(false);
              }}
            />
          ) : (
            <button type="button" className="rl-category rl-category--add metro-target" onClick={() => setAdding(true)}>
              <Icon name="add" />
              <span className="rl-category-name">new category</span>
            </button>
          )}
        </li>
      </ul>
      <CategoryLink
        label="Recently deleted"
        count={counts.deleted}
        current={view === recentlyDeleted}
        onSelect={() => onSelect(recentlyDeleted)}
      />
    </nav>
  );
}
