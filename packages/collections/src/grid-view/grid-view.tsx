import { useControllableState, useMetroPlatform } from "@nmnmcc/metro-core";
import { useRef } from "react";
import type { ReactElement } from "react";

import type { GridPositionRef } from "../shared/hooks.js";
import { DesktopGridView } from "./desktop-grid-view.js";
import type { GridViewProps } from "./layout.js";
import { PhoneGridView } from "./phone-grid-view.js";

export type { GridViewProps } from "./layout.js";

/**
 * The grid pans sideways. Fill columns from top to bottom, then move to the next column. Groups sit side by side
 * under headers that can open their sections. The mouse wheel pans sideways. Selection and item click work as in
 * ListView. A vertical Cross-slide selects across the pan axis. Drag or use Alt+arrow keys to move items. Arrow
 * keys move in two directions. Items and group headers have `data-metro-anchor` so this can be either view in
 * Semantic Zoom. Render only columns near the view.
 */
export function GridView<T>({
  selectedKeys: selection,
  defaultSelectedKeys,
  onSelectionChange,
  ...props
}: GridViewProps<T>): ReactElement {
  const platform = useMetroPlatform();
  const gridPosition: GridPositionRef = useRef(null);
  const [selectedKeys, setSelectedKeys] = useControllableState<readonly string[]>({
    value: selection,
    defaultValue: defaultSelectedKeys ?? [],
    onChange: onSelectionChange,
  });
  const View = platform === "phone" ? PhoneGridView : DesktopGridView;
  return (
    <View {...props} selectedKeys={selectedKeys} onSelectionChange={setSelectedKeys} gridPosition={gridPosition} />
  );
}
