import { Icon } from "@nmnmcc/metro-core";
import type { RadialMenuItemData } from "@nmnmcc/metro-overlays";

import type { FormatState } from "./editing.js";
import {
  addTableColumn,
  addTableRow,
  clipboard,
  deleteTableColumn,
  deleteTableRow,
  format,
  insertTable,
  paste,
  setFontColor,
  setFontSize,
  setHighlight,
  toggleTag,
} from "./editing.js";
import { Glyph } from "./glyphs.js";
import { fontColors, fontSizes, highlightColors, penColors, penWidths } from "./model.js";

export interface TextRingActions {
  readonly state: FormatState;
  readonly highlight: string;
  readonly onHighlight: (color: string) => void;
  readonly fontColor: string;
  readonly onFontColor: (color: string) => void;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undo: () => void;
  readonly redo: () => void;
  readonly insertPicture: () => void;
  readonly insertLink: () => void;
}

function swatchName(color: string): string {
  return highlightColors.find((swatch) => swatch.value === color)?.name ?? "Yellow";
}

export function textRing(actions: TextRingActions): (RadialMenuItemData | null)[] {
  const { state } = actions;
  return [
    {
      id: "undo",
      label: "Undo",
      icon: <Icon name="undo" />,
      onSelect: actions.undo,
      disabled: !actions.canUndo,
      items: [
        {
          id: "undo-step",
          label: "Undo",
          icon: <Icon name="undo" />,
          onSelect: actions.undo,
          disabled: !actions.canUndo,
        },
        {
          id: "redo-step",
          label: "Redo",
          icon: <Icon name="redo" />,
          onSelect: actions.redo,
          disabled: !actions.canRedo,
        },
        null,
        null,
        null,
        null,
        null,
        null,
      ],
    },
    {
      id: "bold",
      label: "Bold",
      icon: <Icon name="bold" />,
      checked: state.bold,
      onSelect: () => format("bold"),
      items: [
        {
          id: "style-bold",
          label: "Bold",
          icon: <Icon name="bold" />,
          checked: state.bold,
          onSelect: () => format("bold"),
        },
        {
          id: "style-italic",
          label: "Italic",
          icon: <Icon name="italic" />,
          checked: state.italic,
          onSelect: () => format("italic"),
        },
        {
          id: "style-underline",
          label: "Underline",
          icon: <Icon name="underline" />,
          checked: state.underline,
          onSelect: () => format("underline"),
        },
        {
          id: "style-strike",
          label: "Strikethrough",
          icon: <Icon name="strikethrough" />,
          checked: state.strikethrough,
          onSelect: () => format("strikethrough"),
        },
        null,
        null,
        null,
        {
          id: "style-clear",
          label: "Clear formatting",
          icon: <Icon name="clear-formatting" />,
          onSelect: () => format("clear"),
        },
      ],
    },
    {
      id: "font",
      label: "Font",
      icon: <Icon name="font" />,
      items: [
        {
          id: "font-size",
          label: "Font size",
          icon: <Glyph name="size" />,
          dial: true,
          items: fontSizes.map((size) => ({
            id: `size-${size}`,
            label: `${size} point`,
            text: String(size),
            checked: state.fontSize === size,
            onSelect: () => setFontSize(size),
          })),
        },
        {
          id: "font-color",
          label: "Font color",
          icon: <Icon name="font-color" />,
          onSelect: () => setFontColor(actions.fontColor),
          dial: true,
          items: fontColors.map((swatch) => ({
            id: `color-${swatch.name}`,
            label: swatch.name,
            swatch: swatch.value,
            checked: actions.fontColor === swatch.value,
            onSelect: () => {
              actions.onFontColor(swatch.value);
              setFontColor(swatch.value);
            },
          })),
        },
        {
          id: "font-bigger",
          label: "Larger text",
          icon: <Glyph name="size" />,
          onSelect: () => setFontSize(fontSizes.find((size) => size > state.fontSize) ?? 36),
        },
        {
          id: "font-smaller",
          label: "Smaller text",
          icon: <Glyph name="type" />,
          onSelect: () => setFontSize(fontSizes.findLast((size) => size < state.fontSize) ?? 8),
        },
        null,
        null,
        null,
        null,
      ],
    },
    {
      id: "list",
      label: "List",
      icon: <Icon name="bulleted-list" />,
      checked: state.bullets,
      onSelect: () => format("bullets"),
      items: [
        {
          id: "list-bullets",
          label: "Bullets",
          icon: <Icon name="bulleted-list" />,
          checked: state.bullets,
          onSelect: () => format("bullets"),
        },
        {
          id: "list-numbering",
          label: "Numbering",
          icon: <Icon name="numbered-list" />,
          checked: state.numbering,
          onSelect: () => format("numbering"),
        },
        { id: "list-indent", label: "Indent", icon: <Icon name="indent" />, onSelect: () => format("indent") },
        { id: "list-outdent", label: "Outdent", icon: <Icon name="outdent" />, onSelect: () => format("outdent") },
        null,
        null,
        null,
        null,
      ],
    },
    {
      id: "tag",
      label: "To Do",
      icon: <Glyph name="todo" />,
      checked: state.tag === "todo",
      onSelect: () => toggleTag("todo"),
      items: [
        {
          id: "tag-todo",
          label: "To Do",
          icon: <Glyph name="todo" />,
          checked: state.tag === "todo",
          onSelect: () => toggleTag("todo"),
        },
        {
          id: "tag-important",
          label: "Important",
          icon: <Icon name="star" />,
          checked: state.tag === "important",
          onSelect: () => toggleTag("important"),
        },
        {
          id: "tag-question",
          label: "Question",
          icon: <Icon name="help" />,
          checked: state.tag === "question",
          onSelect: () => toggleTag("question"),
        },
        null,
        null,
        null,
        null,
        {
          id: "tag-remove",
          label: "Remove tag",
          icon: <Icon name="close" />,
          onSelect: () => toggleTag(null),
          disabled: state.tag === null,
        },
      ],
    },
    {
      id: "insert",
      label: "Insert",
      icon: <Glyph name="insert" />,
      items: [
        { id: "insert-picture", label: "Picture", icon: <Icon name="image" />, onSelect: actions.insertPicture },
        { id: "insert-table", label: "Table", icon: <Icon name="table" />, onSelect: () => insertTable() },
        {
          id: "insert-row",
          label: "Add row",
          icon: <Glyph name="row" />,
          onSelect: addTableRow,
          disabled: !state.inTable,
        },
        {
          id: "insert-column",
          label: "Add column",
          icon: <Glyph name="column" />,
          onSelect: addTableColumn,
          disabled: !state.inTable,
        },
        {
          id: "delete-row",
          label: "Delete row",
          icon: <Icon name="remove" />,
          onSelect: deleteTableRow,
          disabled: !state.inTable,
        },
        {
          id: "delete-column",
          label: "Delete column",
          icon: <Icon name="remove" />,
          onSelect: deleteTableColumn,
          disabled: !state.inTable,
        },
        null,
        { id: "insert-link", label: "Link", icon: <Icon name="link" />, onSelect: actions.insertLink },
      ],
    },
    {
      id: "copy",
      label: "Copy",
      icon: <Icon name="copy" />,
      onSelect: () => void clipboard("copy"),
      items: [
        { id: "clip-cut", label: "Cut", icon: <Icon name="cut" />, onSelect: () => void clipboard("cut") },
        { id: "clip-copy", label: "Copy", icon: <Icon name="copy" />, onSelect: () => void clipboard("copy") },
        { id: "clip-paste", label: "Paste", icon: <Icon name="paste" />, onSelect: () => void paste() },
        null,
        null,
        null,
        null,
        null,
      ],
    },
    {
      id: "highlight",
      label: `Highlight (${swatchName(actions.highlight)})`,
      icon: <Icon name="highlight" />,
      onSelect: () => setHighlight(actions.highlight),
      dial: true,
      items: highlightColors.map((swatch) => ({
        id: `highlight-${swatch.name}`,
        label: swatch.name,
        swatch: swatch.value,
        checked: actions.highlight === swatch.value,
        onSelect: () => {
          if (swatch.value !== "transparent") actions.onHighlight(swatch.value);
          setHighlight(swatch.value);
        },
      })),
    },
  ];
}

export type InkTool = "type" | "pen" | "highlighter" | "eraser";

export interface InkRingActions {
  readonly tool: InkTool;
  readonly onTool: (tool: InkTool) => void;
  readonly penColor: string;
  readonly onPenColor: (color: string) => void;
  readonly highlighterColor: string;
  readonly onHighlighterColor: (color: string) => void;
  readonly width: number;
  readonly onWidth: (width: number) => void;
  readonly canUndo: boolean;
  readonly undo: () => void;
}

export function inkRing(actions: InkRingActions): (RadialMenuItemData | null)[] {
  return [
    { id: "ink-undo", label: "Undo", icon: <Icon name="undo" />, onSelect: actions.undo, disabled: !actions.canUndo },
    {
      id: "ink-pen",
      label: "Pen",
      icon: <Icon name="pen" />,
      checked: actions.tool === "pen",
      onSelect: () => actions.onTool("pen"),
      dial: true,
      items: penColors.map((swatch) => ({
        id: `pen-${swatch.name}`,
        label: swatch.name,
        swatch: swatch.value,
        checked: actions.penColor === swatch.value,
        onSelect: () => {
          actions.onPenColor(swatch.value);
          actions.onTool("pen");
        },
      })),
    },
    {
      id: "ink-width",
      label: "Thickness",
      icon: <Glyph name="weight" />,
      dial: true,
      items: penWidths.map((width) => ({
        id: `width-${width}`,
        label: `${width} pixel`,
        text: String(width),
        checked: actions.width === width,
        onSelect: () => actions.onWidth(width),
      })),
    },
    {
      id: "ink-highlighter",
      label: "Highlighter",
      icon: <Icon name="highlighter" />,
      checked: actions.tool === "highlighter",
      onSelect: () => actions.onTool("highlighter"),
      dial: true,
      items: highlightColors
        .filter((swatch) => swatch.value !== "transparent")
        .map((swatch) => ({
          id: `marker-${swatch.name}`,
          label: swatch.name,
          swatch: swatch.value,
          checked: actions.highlighterColor === swatch.value,
          onSelect: () => {
            actions.onHighlighterColor(swatch.value);
            actions.onTool("highlighter");
          },
        })),
    },
    {
      id: "ink-eraser",
      label: "Eraser",
      icon: <Icon name="eraser" />,
      checked: actions.tool === "eraser",
      onSelect: () => actions.onTool("eraser"),
    },
    null,
    null,
    { id: "ink-type", label: "Type", icon: <Glyph name="type" />, onSelect: () => actions.onTool("type") },
  ];
}
