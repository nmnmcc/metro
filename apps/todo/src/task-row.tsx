import { Button, Checkbox } from "@nmnmcc/metro-controls";
import { ContextMenu, MenuItem } from "@nmnmcc/metro-overlays";
import type { ContextMenuAnchor } from "@nmnmcc/metro-overlays";
import { useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { TaskForm } from "./task-form.js";
import { readDraft, writeDraft } from "./tasks.js";
import type { Task } from "./tasks.js";

interface TaskRowProps {
  task: Task;
  onChange: (change: Partial<Pick<Task, "title" | "completed">>) => void;
  onDelete: () => void;
}

export function TaskRow({ task, onChange, onDelete }: TaskRowProps): ReactElement {
  const draftKey = `task:${task.id}`;
  const [editing, setEditing] = useState<"restore" | "focus" | null>(() =>
    readDraft(draftKey) === null ? null : "restore",
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [anchor, setAnchor] = useState<ContextMenuAnchor>();
  const input = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const actionButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  useLayoutEffect(() => {
    if (returnFocus.current && !editing) {
      returnFocus.current = false;
      actionButton.current?.focus();
    }
  }, [editing]);

  function closeEditor(): void {
    writeDraft(draftKey, null);
    returnFocus.current = true;
    setEditing(null);
  }

  return (
    <li className="todo-row" data-metro-motion-item={task.id}>
      {editing ? (
        <TaskForm
          draftKey={draftKey}
          input={input}
          title={task.title}
          moveFocus={editing === "focus"}
          onSave={(title) => {
            onChange({ title });
            closeEditor();
          }}
          onCancel={closeEditor}
        />
      ) : (
        <ContextMenu
          className="todo-row-content"
          label={`Actions for ${task.title}`}
          open={menuOpen}
          anchor={anchor}
          onOpenChange={(open) => {
            setMenuOpen(open);
            if (!open) setAnchor(undefined);
          }}
          items={[
            <MenuItem key="edit" onClick={() => setEditing("focus")}>
              Edit
            </MenuItem>,
            <MenuItem key="delete" onClick={onDelete}>
              Delete
            </MenuItem>,
          ]}
        >
          <Checkbox
            label={<span className="todo-task-title">{task.title}</span>}
            className="todo-checkbox"
            checked={task.completed}
            onCheckedChange={({ checked }) => onChange({ completed: checked === true })}
          />
          <Button
            ref={actionButton}
            data-todo-row-actions=""
            className="todo-row-action"
            aria-label={`Actions for ${task.title}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={(event) => {
              const button = event.currentTarget;
              button.focus({ preventScroll: true });
              setAnchor(menuOpen ? undefined : button.getBoundingClientRect());
              setMenuOpen(!menuOpen);
            }}
          >
            Actions
          </Button>
        </ContextMenu>
      )}
    </li>
  );
}
