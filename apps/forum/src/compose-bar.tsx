import { Button, Select, TextField } from "@nmnmcc/metro-controls";
import type { RichTextEditorCommands, RichTextFormatState } from "@nmnmcc/metro-controls";
import { Flyout } from "@nmnmcc/metro-overlays";
import { AppBar, AppBarButton, AppBarMenuItem, AppBarToggleButton } from "@nmnmcc/metro-shell";
import { useRef, useState } from "react";
import type { ReactElement, RefObject } from "react";

import { attachmentKind } from "./draft.js";
import type { Attachment, Look, Priority, TextColor } from "./model.js";
import { RoundButton } from "./parts.js";

const fonts = [
  { value: "default", label: "Default" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "Verdana, sans-serif", label: "Verdana" },
  { value: "'Trebuchet MS', sans-serif", label: "Trebuchet" },
  { value: "'Courier New', monospace", label: "Courier New" },
] as const;

const sizes = [10, 11, 12, 14, 16, 18, 20, 24, 28, 36] as const;

const colors: readonly { value: TextColor; label: string }[] = [
  { value: "text", label: "Automatic" },
  { value: "accent", label: "Accent" },
  { value: "muted", label: "Gray" },
  { value: "error", label: "Red" },
  { value: "success", label: "Green" },
  { value: "warning", label: "Brown" },
];

const emoji = {
  Smileys: ["😀", "😄", "😊", "😉", "😍", "😘", "😎", "🤔", "😮", "😢", "😂", "😴"],
  People: ["👍", "👎", "👏", "🙌", "🙏", "👋", "💪", "🤝", "✌️", "👌", "🎉", "❤️"],
  Nature: ["🌲", "🌸", "🌻", "🍁", "❄️", "☀️", "🌧️", "🌈", "🌊", "⛰️", "🐾", "🐦"],
  Things: ["☕", "🍋", "🍰", "🎁", "📷", "🎵", "📚", "✉️", "🚲", "🚆", "🏕️", "⏰"],
} as const;

/** Send and Delete draft at the top end of the message. */
export function ComposeCommands({ onDelete }: { onDelete: () => void }): ReactElement {
  return (
    <div className="mail-compose-commands">
      <RoundButton icon="send" label="Send" type="submit" aria-keyshortcuts="Control+Enter Meta+Enter" />
      <RoundButton icon="close" label="Delete draft" onClick={onDelete} />
    </div>
  );
}

export interface ComposeBarProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly canvasRef: RefObject<HTMLElement | null>;
  readonly editorRef: RefObject<HTMLDivElement | null>;
  readonly commandsRef: RefObject<RichTextEditorCommands | null>;
  /** The formats at the editor's selection, for the pressed states of Bold, Italic and Underline. */
  readonly formats: RichTextFormatState | null;
  readonly look: Look;
  readonly onLookChange: (look: Look) => void;
  readonly priority: Priority;
  readonly onPriorityChange: (priority: Priority) => void;
  readonly onAttach: (attachments: Attachment[]) => void;
  readonly onSave: () => void;
  readonly onDelete: () => void;
}

/** The formatting app bar: Font, Bold, Italic, Underline, Text color and Emoji at the start; Hyperlink, Attachments, Undo and Redo at the end. */
export function ComposeBar({
  open,
  onOpenChange,
  canvasRef,
  editorRef,
  commandsRef,
  formats,
  look,
  onLookChange,
  priority,
  onPriorityChange,
  onAttach,
  onSave,
  onDelete,
}: ComposeBarProps): ReactElement {
  const [link, setLink] = useState({ text: "", address: "" });
  const files = useRef<HTMLInputElement>(null);
  /** Runs a command on the message, then returns the caret to it. */
  const command = (run: (commands: RichTextEditorCommands) => void): void => {
    const commands = commandsRef.current;
    if (!commands) return;
    run(commands);
    commands.focus();
  };

  return (
    <>
      <input
        ref={files}
        type="file"
        multiple
        hidden
        aria-label="Attach files"
        onChange={(event) => {
          const picked = Array.from(event.target.files ?? [], (file) => ({
            id: `att-${crypto.randomUUID().slice(0, 8)}`,
            name: file.name,
            size: file.size,
            kind: attachmentKind(file),
          }));
          onAttach(picked);
          event.target.value = "";
        }}
      />
      <AppBar
        label="Formatting"
        triggerLabel="Show formatting commands"
        triggerPlacement="corner"
        moreLabel="More"
        open={open}
        onOpenChange={onOpenChange}
        canvasRef={canvasRef}
        restoreFocusTo={() => editorRef.current}
        start={
          <>
            <Flyout title="Font" trigger={<AppBarButton keepOpen label="Font" icon="font-family" />}>
              <div className="mail-font">
                <Select
                  label="Font"
                  options={fonts}
                  value={look.font}
                  onValueChange={(value) => onLookChange({ ...look, font: value ?? "default" })}
                />
                <Select
                  label="Size"
                  options={sizes.map((size) => ({ value: String(size), label: String(size) }))}
                  value={String(look.size)}
                  onValueChange={(value) => onLookChange({ ...look, size: Number(value ?? 14) })}
                />
              </div>
            </Flyout>
            <AppBarToggleButton
              label="Bold"
              icon="bold"
              keepOpen
              checked={formats?.bold ?? false}
              onCheckedChange={() => command((commands) => commands.toggleFormat("bold"))}
            />
            <AppBarToggleButton
              label="Italic"
              icon="italic"
              keepOpen
              checked={formats?.italic ?? false}
              onCheckedChange={() => command((commands) => commands.toggleFormat("italic"))}
            />
            <AppBarToggleButton
              label="Underline"
              icon="underline"
              keepOpen
              checked={formats?.underline ?? false}
              onCheckedChange={() => command((commands) => commands.toggleFormat("underline"))}
            />
            <Flyout title="Text color" trigger={<AppBarButton keepOpen label="Text color" icon="font-color" />}>
              {(close) => (
                <ul className="mail-swatches">
                  {colors.map((color) => (
                    <li key={color.value}>
                      <button
                        type="button"
                        className="mail-swatch metro-target"
                        aria-pressed={look.color === color.value}
                        onClick={() => {
                          onLookChange({ ...look, color: color.value });
                          close();
                        }}
                      >
                        <span className="mail-swatch-chip" data-color={color.value} aria-hidden="true" />
                        {color.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Flyout>
            <Flyout aria-label="Emoji" trigger={<AppBarButton keepOpen label="Emoji" icon="emoji" />}>
              <div className="mail-emoji">
                {Object.entries(emoji).map(([group, items]) => (
                  <section key={group} aria-label={group}>
                    <h3 className="mail-emoji-group">{group}</h3>
                    <div className="mail-emoji-grid">
                      {items.map((item) => (
                        <button
                          key={item}
                          type="button"
                          className="mail-emoji-button"
                          aria-label={item}
                          onClick={() => command((commands) => commands.insertText(item))}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </Flyout>
          </>
        }
      >
        <Flyout title="Hyperlink" trigger={<AppBarButton keepOpen label="Hyperlink" icon="link" />}>
          {(close) => (
            <div className="mail-link-form">
              <TextField label="Text to show" value={link.text} onValueChange={(text) => setLink({ ...link, text })} />
              <TextField
                label="Address"
                type="url"
                placeholder="https://"
                value={link.address}
                onValueChange={(address) => setLink({ ...link, address })}
              />
              <Button
                variant="accent"
                disabled={!/^https?:\/\/\S+$/u.test(link.address.trim()) || !URL.canParse(link.address.trim())}
                onClick={() => {
                  const address = link.address.trim();
                  const text = link.text.trim();
                  command((commands) => commands.insertLink(address, text || undefined));
                  setLink({ text: "", address: "" });
                  close();
                }}
              >
                Insert
              </Button>
            </div>
          )}
        </Flyout>
        <AppBarButton label="Attachments" icon="attach" onClick={() => files.current?.click()} />
        <AppBarButton
          label="Undo"
          icon="undo"
          keepOpen
          disabled={!formats?.canUndo}
          onClick={() => command((commands) => commands.undo())}
        />
        <AppBarButton
          label="Redo"
          icon="redo"
          keepOpen
          disabled={!formats?.canRedo}
          onClick={() => command((commands) => commands.redo())}
        />
        <AppBarMenuItem label="Save draft" onClick={onSave} />
        <AppBarMenuItem
          label={priority === "high" ? "Normal priority" : "High priority"}
          onClick={() => onPriorityChange(priority === "high" ? "normal" : "high")}
        />
        <AppBarMenuItem label="Delete draft" onClick={onDelete} />
      </AppBar>
    </>
  );
}
