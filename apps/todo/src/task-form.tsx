import { Button, TextField } from "@nmnmcc/metro-controls";
import { useId, useLayoutEffect, useState } from "react";
import type { ReactElement, RefObject } from "react";
import { readDraft, writeDraft } from "./tasks.js";

interface TaskFormProps {
  draftKey: string;
  title?: string;
  input: RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  moveFocus?: boolean;
  onSave: (title: string) => void;
  onCancel?: () => void;
}

export function TaskForm({ draftKey, title = "", input, moveFocus, onSave, onCancel }: TaskFormProps): ReactElement {
  const id = useId();
  const [draft, setDraft] = useState(() => readDraft(draftKey) ?? title);
  const [invalid, setInvalid] = useState(false);
  const editing = onCancel !== undefined;

  useLayoutEffect(() => {
    if (moveFocus) input.current?.focus();
  }, [input, moveFocus]);

  return (
    <form
      className="todo-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const name = draft.trim();
        if (name === "") {
          setInvalid(true);
          input.current?.focus();
          return;
        }
        writeDraft(draftKey, null);
        onSave(name);
        if (!editing) {
          setDraft("");
          input.current?.focus();
        }
      }}
      onKeyDown={(event) => {
        if (onCancel && event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          onCancel();
        }
      }}
    >
      <label htmlFor={id} className="todo-form-label metro-type--subtitle">
        {editing ? "Task name" : "New task"}
      </label>
      <TextField
        ref={input}
        id={id}
        required
        maxLength={240}
        autoComplete="off"
        clearButton={false}
        value={draft}
        onValueChange={(next) => {
          setDraft(next);
          writeDraft(draftKey, next);
          if (next.trim() !== "") setInvalid(false);
        }}
        error={invalid ? "Enter a task name." : undefined}
      />
      <div className="todo-actions">
        <Button type="submit" variant="accent">
          {editing ? "Save" : "Add task"}
        </Button>
        {onCancel && <Button onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  );
}
