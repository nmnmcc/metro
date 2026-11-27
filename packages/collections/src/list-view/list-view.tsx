import type { ReactElement } from "react";
import { ListCollection } from "./list-collection.js";
import type { ListCollectionProps } from "./list-collection.js";

export type { SelectionEntry } from "./list-collection.js";

export interface ListViewProps<T> extends ListCollectionProps<T> {}

/**
 * Metro ListView: a vertically scrolling, virtualized list with the four selection modes (`none`, `single`,
 * `multiple`, `extended`), item click kept distinct from selection, desktop selection visuals (accent fill and
 * border with the corner check mark) and phone check boxes, cross-slide selection on desktop touch, phone
 * edge-tap entry into selection mode, drag and Alt+arrow reorder with a drop preview and announcements, grouped
 * sections with sticky headers, incremental loading, tilt on press and the WAI-ARIA listbox keyboard model.
 */
export function ListView<T>(props: ListViewProps<T>): ReactElement {
  return <ListCollection {...props} rootClassName="metro-list-view" layout="list" />;
}
