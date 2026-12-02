/**
 * Tables for the rich text editor: a grid of cells that each hold paragraphs, lists and the other blocks. Tab and
 * Shift+Tab move between cells, a drag selects a range of cells, and commands add and remove rows and columns.
 */

import {
  $computeTableMapSkipCellCheck,
  $createTableCellNode,
  $createTableNode,
  $createTableNodeWithDimensions,
  $createTableRowNode,
  $deleteTableColumnAtSelection,
  $deleteTableRowAtSelection,
  $findCellNode,
  $findTableNode,
  $insertTableColumnAtSelection,
  $insertTableRowAtSelection,
  $isTableSelection,
  TableCellHeaderStates,
  TableCellNode,
  TableExtension,
  TableNode,
  TableRowNode,
} from "@lexical/table";
import { $insertNodeToNearestRoot } from "@lexical/utils";
import { $createParagraphNode, $isElementNode, $isRangeSelection, configExtension } from "lexical";
import type { BaseSelection, LexicalNode } from "lexical";

import { defineRichTextExtension } from "./extension.js";
import type { RichTextExtension } from "./extension.js";

/** Where the selection is in a table. */
export interface RichTextTableState {
  /** Row of the cell the selection starts in, from 0. */
  readonly row: number;
  /** Column of the cell the selection starts in, from 0. */
  readonly column: number;
  readonly rows: number;
  readonly columns: number;
}

/** Table commands, from `commands.extension(richTextTables)`. */
export interface RichTextTableCommands {
  /** Insert an empty table at the caret (2 × 2 by default) and put the caret in its first cell. */
  insertTable: (rows?: number, columns?: number) => void;
  /** Add a row after (or before) the selected rows. */
  insertRow: (placement?: "before" | "after") => void;
  /** Add a column after (or before) the selected columns. */
  insertColumn: (placement?: "before" | "after") => void;
  /** Remove the selected rows; removing the last one removes the table. */
  deleteRow: () => void;
  /** Remove the selected columns; removing the last one removes the table. */
  deleteColumn: () => void;
  /** Remove the table the selection is in. */
  deleteTable: () => void;
}

function $tableAt(selection: BaseSelection): TableNode | null {
  if ($isTableSelection(selection)) return $findTableNode(selection.anchor.getNode());
  if (!$isRangeSelection(selection)) return null;
  const anchor = $findTableNode(selection.anchor.getNode());
  return anchor && anchor === $findTableNode(selection.focus.getNode()) ? anchor : null;
}

function $readTable(selection: BaseSelection): RichTextTableState | null {
  const table = $tableAt(selection);
  const cell = table ? $findCellNode(selection.getStartEndPoints()?.[0].getNode() ?? table) : null;
  if (!table || !cell) return null;
  const [map] = $computeTableMapSkipCellCheck(table, null, null);
  for (const [row, cells] of map.entries()) {
    const column = cells.findIndex((entry) => entry.cell === cell);
    if (column >= 0) return { row, column, rows: map.length, columns: map[0]?.length ?? 0 };
  }
  return null;
}

/** Puts a paragraph after a table that ends its container, so the caret can always get below it. */
function $keepParagraphAfter(table: TableNode): void {
  if (table.getNextSibling() === null) table.insertAfter($createParagraphNode());
}

/** HTML tables become editor tables; header cells (`th`) stay headers. */
function $importTable(element: HTMLElement, $importBlocks: (element: Element) => LexicalNode[]): TableNode | null {
  if (!(element instanceof HTMLTableElement)) return null;
  const table = $createTableNode();
  let columns = 0;
  for (const source of element.rows) {
    const row = $createTableRowNode();
    for (const sourceCell of source.cells) {
      const cell = $createTableCellNode(
        sourceCell.tagName === "TH" ? TableCellHeaderStates.ROW : TableCellHeaderStates.NO_STATUS,
      );
      const blocks = $importBlocks(sourceCell).filter((block) => $isElementNode(block) || !block.isInline());
      cell.append(...(blocks.length > 0 ? blocks : [$createParagraphNode()]));
      row.append(cell);
    }
    columns = Math.max(columns, row.getChildrenSize());
    if (row.getChildrenSize() > 0) table.append(row);
  }
  if (table.getChildrenSize() === 0) return null;
  for (const row of table.getChildren()) {
    if (!(row instanceof TableRowNode)) continue;
    for (let index = row.getChildrenSize(); index < columns; index += 1)
      row.append($createTableCellNode().append($createParagraphNode()));
  }
  return table;
}

/**
 * Tables: pass it in `extensions`. Cells hold blocks; Tab and Shift+Tab move between them, and a drag across cells
 * selects them. Commands insert a table and add or remove rows and columns; the state tells where the selection
 * is in a table.
 */
export const richTextTables: RichTextExtension<RichTextTableCommands, RichTextTableState> = defineRichTextExtension<
  RichTextTableCommands,
  RichTextTableState
>({
  name: "table",
  nodes: [TableNode, TableRowNode, TableCellNode],
  theme: {
    table: "metro-rich-text-editor-table",
    tableRow: "metro-rich-text-editor-table-row",
    tableCell: "metro-rich-text-editor-table-cell",
    tableCellHeader: "metro-rich-text-editor-table-header",
    tableCellSelected: "metro-rich-text-editor-table-cell-selected",
    tableSelection: "metro-rich-text-editor-table-selection",
    tableScrollableWrapper: "metro-rich-text-editor-table-scroll",
  },
  dependencies: [
    configExtension(TableExtension, {
      hasCellMerge: false,
      hasCellBackgroundColor: false,
      hasTabHandler: true,
      hasHorizontalScroll: true,
    }),
  ],
  $importHtml: (element, context) => {
    if (element.tagName !== "TABLE") return false;
    const table = $importTable(element, context.$importBlocks);
    if (table) context.$appendBlock(table);
    return true;
  },
  commands: ({ update }) => {
    const inTable = (change: (table: TableNode) => void): void =>
      update((selection) => {
        const table = $tableAt(selection);
        if (table) change(table);
      });
    return {
      insertTable: (rows = 2, columns = 2) => {
        if (!Number.isFinite(rows) || !Number.isFinite(columns)) return;
        update((selection) => {
          if ($tableAt(selection)) return;
          const table = $createTableNodeWithDimensions(
            Math.max(1, Math.trunc(rows)),
            Math.max(1, Math.trunc(columns)),
            false,
          );
          $insertNodeToNearestRoot(table);
          $keepParagraphAfter(table);
          table.getFirstDescendant()?.selectStart();
        });
      },
      insertRow: (placement = "after") =>
        inTable(() => {
          $insertTableRowAtSelection(placement === "after");
        }),
      insertColumn: (placement = "after") =>
        inTable(() => {
          $insertTableColumnAtSelection(placement === "after");
        }),
      deleteRow: () => inTable(() => $deleteTableRowAtSelection()),
      deleteColumn: () => inTable(() => $deleteTableColumnAtSelection()),
      deleteTable: () =>
        inTable((table) => {
          const paragraph = $createParagraphNode();
          table.replace(paragraph);
          paragraph.selectStart();
        }),
    };
  },
  $readSelectionState: $readTable,
});
