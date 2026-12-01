import { classes } from "@nmnmcc/metro-core";
import type { ReactElement } from "react";

import { ListCollection } from "../list-view/list-collection.js";
import { GroupHeader } from "./group-header.js";
import type { GridLayoutProps } from "./layout.js";

/**
 * Phone GridView: the grid scrolls vertically and fills rows along the inline axis, with groups stacked under
 * sticky headers; selection, reorder and keyboard behave as on desktop.
 */
export function PhoneGridView<T>({
  cellWidth,
  cellHeight,
  maxRows: _maxRows,
  pageInset: _pageInset,
  onGroupHeaderClick,
  renderGroupHeader,
  className,
  ...props
}: GridLayoutProps<T>): ReactElement {
  return (
    <ListCollection<T>
      {...props}
      className={classes("metro-grid-view--phone", className)}
      rootClassName="metro-list-view"
      layout="grid"
      cellSize={{ width: cellWidth, height: cellHeight }}
      cellUnit="css"
      renderHeader={(group, _index, sticky) => (
        <GroupHeader group={group} tabbable={!sticky} sticky={sticky} onClick={onGroupHeaderClick}>
          {renderGroupHeader?.(group) ?? group.label ?? group.key}
        </GroupHeader>
      )}
    />
  );
}
