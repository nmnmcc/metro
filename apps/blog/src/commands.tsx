import { Button } from "@nmnmcc/metro-controls";
import { Flyout } from "@nmnmcc/metro-overlays";
import { AppBarButton } from "@nmnmcc/metro-shell";
import { useState } from "react";
import type { ReactElement } from "react";

import { CategoryForm } from "./categories.js";
import type { Category } from "./library.js";
import { addToCategory, createCategory, purgeItems } from "./store.js";

export function plural(count: number, word: string): string {
  return `${count} ${count === 1 ? word : `${word}s`}`;
}

/** Add to category: the categories, or a new one, in a flyout above the app bar command. */
export function CategoryFlyout({
  categories,
  selected,
  onDone,
}: {
  categories: readonly Category[];
  selected: readonly string[];
  onDone: (message: string) => void;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const finish = (category: Category): void => {
    addToCategory(selected, category.id);
    setOpen(false);
    onDone(`Added ${plural(selected.length, "item")} to ${category.name}`);
  };
  return (
    <Flyout
      title="Add to category"
      placement="top"
      className="rl-category-flyout"
      open={open}
      onOpenChange={setOpen}
      trigger={<AppBarButton icon="folder" label="Add to category" keepOpen />}
    >
      <div className="rl-flyout-body">
        {categories.length > 0 && (
          <ul className="rl-flyout-list">
            {categories.map((category) => (
              <li key={category.id}>
                <button type="button" className="rl-flyout-choice metro-target" onClick={() => finish(category)}>
                  {category.name}
                </button>
              </li>
            ))}
          </ul>
        )}
        {open && (
          <CategoryForm
            label="New category"
            submitLabel="Add"
            focusOnMount={categories.length === 0}
            onDone={(name) => {
              if (name) finish(createCategory(name));
              else setOpen(false);
            }}
          />
        )}
      </div>
    </Flyout>
  );
}

/** Delete permanently asks once in a flyout, because it can't be undone. */
export function PurgeFlyout({ selected, onDone }: { selected: readonly string[]; onDone: () => void }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <Flyout
      placement="top"
      aria-label="Delete permanently"
      open={open}
      onOpenChange={setOpen}
      trigger={<AppBarButton icon="delete" label="Delete permanently" keepOpen />}
    >
      <div className="rl-flyout-body">
        <p>
          {selected.length === 1 ? "This item" : `These ${selected.length} items`} will be deleted permanently. You
          can’t undo this.
        </p>
        <Button
          variant="accent"
          onClick={() => {
            purgeItems(selected);
            setOpen(false);
            onDone();
          }}
        >
          Delete
        </Button>
      </div>
    </Flyout>
  );
}
