import type { ReactElement } from "react";

import { ListCollection } from "./list-collection.js";
import type { ListCollectionProps } from "./list-collection.js";

export type { SelectionEntry } from "./list-collection.js";

export interface ListViewProps<T> extends ListCollectionProps<T> {}

/**
 * A list that scrolls down and renders only rows near the view. It supports `none`, `single`, `multiple`, and
 * `extended` selection. Clicking can open a row while separate actions select it. Desktop uses an accent fill and
 * border with a corner check mark. Phone uses checkboxes. On desktop touch, use Cross-slide to select. On phone,
 * tap the edge to start selecting. Drag or use Alt+arrow keys to move an item, with a drop preview and a move
 * announcement. Group headings stay in view as the list scrolls. It loads more rows as needed, tilts on press, and
 * supports listbox keys.
 */
export function ListView<T>(props: ListViewProps<T>): ReactElement {
  return <ListCollection {...props} rootClassName="metro-list-view" layout="list" />;
}
