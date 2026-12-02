import { TextField } from "@nmnmcc/metro-controls";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { Dialog } from "@nmnmcc/metro-overlays";
import { useEffect, useRef, useState } from "react";
import type { ReactElement, RefObject } from "react";

import { insertLink } from "./editing.js";
import type { PhotoName, Swatch } from "./model.js";
import { photoLabels, photoNames, photoUrl } from "./model.js";

function useFocusOnOpen(open: boolean): RefObject<HTMLInputElement | HTMLTextAreaElement | null> {
  const ref = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);
  return ref;
}

export interface NameDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly label: string;
  readonly initial: string;
  readonly action: string;
  readonly onSubmit: (name: string) => void;
  readonly onOpenChange: (open: boolean) => void;
}

export function NameDialog({
  open,
  title,
  label,
  initial,
  action,
  onSubmit,
  onOpenChange,
}: NameDialogProps): ReactElement {
  const [value, setValue] = useState(initial);
  const [shown, setShown] = useState(initial);
  if (shown !== initial) {
    setShown(initial);
    setValue(initial);
  }
  const input = useFocusOnOpen(open);
  return (
    <Dialog
      title={title}
      open={open}
      onOpenChange={onOpenChange}
      defaultAction={0}
      cancelAction={1}
      actions={[
        { label: action, disabled: !value.trim(), onAction: () => onSubmit(value.trim()) },
        { label: "Cancel" },
      ]}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!value.trim()) return;
          onSubmit(value.trim());
          onOpenChange(false);
        }}
      >
        <TextField ref={input} label={label} value={value} onValueChange={setValue} />
      </form>
    </Dialog>
  );
}

export interface LinkDialogProps {
  readonly open: boolean;
  readonly initialText: string;
  readonly onOpenChange: (open: boolean) => void;
}

function linkUrl(address: string): string | null {
  if (address === "" || /\s/u.test(address)) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:/iu.test(address) ? address : `https://${address}`;
  try {
    const url = new URL(candidate);
    return ["https:", "http:", "mailto:", "tel:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** Asks for an address and inserts a link at the caret in the current note. */
export function LinkDialog({ open, initialText, onOpenChange }: LinkDialogProps): ReactElement {
  const [address, setAddress] = useState("");
  const [text, setText] = useState(initialText);
  const [shown, setShown] = useState(open);
  if (shown !== open) {
    setShown(open);
    if (open) {
      setAddress("");
      setText(initialText);
    }
  }
  const input = useFocusOnOpen(open);
  const trimmed = address.trim();
  const url = linkUrl(trimmed);
  function submit(): void {
    if (url) insertLink(url, text, trimmed);
  }
  return (
    <Dialog
      title="Link"
      open={open}
      onOpenChange={onOpenChange}
      defaultAction={0}
      cancelAction={1}
      actions={[{ label: "Insert", disabled: url === null, onAction: submit }, { label: "Cancel" }]}
    >
      <form
        className="dialog-fields"
        onSubmit={(event) => {
          event.preventDefault();
          if (!url) return;
          submit();
          onOpenChange(false);
        }}
      >
        <TextField
          ref={input}
          inputMode="url"
          label="Address"
          placeholder="example.com"
          value={address}
          error={trimmed && !url ? "Enter a valid link address." : undefined}
          onValueChange={setAddress}
        />
        <TextField label="Text to display" value={text} onValueChange={setText} />
        <button type="submit" hidden>
          Insert
        </button>
      </form>
    </Dialog>
  );
}

export interface PictureDialogProps {
  readonly open: boolean;
  readonly onPick: (photo: PhotoName) => void;
  readonly onOpenChange: (open: boolean) => void;
}

export function PictureDialog({ open, onPick, onOpenChange }: PictureDialogProps): ReactElement {
  return (
    <Dialog
      title="Insert a picture"
      open={open}
      onOpenChange={onOpenChange}
      actions={[{ label: "Cancel" }]}
      cancelAction={0}
    >
      <p className="dialog-note">Pictures library</p>
      <ul className="picture-grid">
        {photoNames.map((name) => (
          <li key={name}>
            <button
              type="button"
              className="picture-choice"
              onClick={() => {
                onPick(name);
                onOpenChange(false);
              }}
            >
              <img src={photoUrl(name)} alt={photoLabels[name]} />
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

function swatchStyle(color: string): MetroStyle {
  return { "--swatch": color };
}

export interface ColorDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly colors: readonly Swatch[];
  readonly value: string;
  readonly onPick: (color: string) => void;
  readonly onOpenChange: (open: boolean) => void;
}

export function ColorDialog({ open, title, colors, value, onPick, onOpenChange }: ColorDialogProps): ReactElement {
  return (
    <Dialog title={title} open={open} onOpenChange={onOpenChange} actions={[{ label: "Cancel" }]} cancelAction={0}>
      <ul className="color-grid">
        {colors.map((swatch) => (
          <li key={swatch.value}>
            <button
              type="button"
              className="color-choice"
              aria-pressed={swatch.value === value}
              style={swatchStyle(swatch.value)}
              onClick={() => {
                onPick(swatch.value);
                onOpenChange(false);
              }}
            >
              <span className="color-chip" aria-hidden="true" />
              {swatch.name}
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

export interface DeleteDialogProps {
  readonly request: { readonly kind: "page" | "section" | "notebook"; readonly name: string } | null;
  readonly onConfirm: () => void;
  readonly onOpenChange: (open: boolean) => void;
}

export function DeleteDialog({ request, onConfirm, onOpenChange }: DeleteDialogProps): ReactElement {
  return (
    <Dialog
      title={request ? `Delete ${request.kind}?` : ""}
      role="alertdialog"
      open={request !== null}
      onOpenChange={onOpenChange}
      cancelAction={1}
      actions={[{ label: "Delete", onAction: onConfirm }, { label: "Cancel" }]}
    >
      {request && (
        <p>
          {request.kind === "page"
            ? `“${request.name}” will be deleted from this notebook.`
            : `“${request.name}” and all of its pages will be deleted.`}
        </p>
      )}
    </Dialog>
  );
}
