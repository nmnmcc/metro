import {
  Button,
  Checkbox,
  ContextMenu,
  Flyout,
  IconButton,
  MessageDialog,
  Notice,
  Progress,
  RadioGroup,
  Select,
  Slider,
  SortableList,
  Switch,
  Tabs,
  Text,
  TextField,
  Tooltip,
  useTask,
} from "@nmnmcc/metro";
import type { FormEvent, ReactElement } from "react";
import { useRef, useState } from "react";

function Forms(): ReactElement {
  const [formError, setFormError] = useState(false);
  const [saved, setSaved] = useState(false);
  const [draft, setDraft] = useState("");
  const field = useRef<HTMLInputElement>(null);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (draft.trim().length < 3) {
      setFormError(true);
      field.current?.focus();
    } else {
      setSaved(true);
    }
  }

  return (
    <form className="specimen-grid" onSubmit={submit} noValidate>
      <section className="specimen-block">
        <Text as="h2" roleStyle="section-title">
          Input & feedback
        </Text>
        <TextField
          ref={field}
          label="Collection name"
          hint="Use at least three characters."
          value={draft}
          name="collection"
          error={formError ? "Enter a name with at least three characters." : undefined}
          onChange={(event) => {
            setDraft(event.currentTarget.value);
            setSaved(false);
            if (event.currentTarget.value.trim().length >= 3) setFormError(false);
          }}
        />
        <div className="specimen-actions">
          <Button type="submit" variant="primary">
            Save collection
          </Button>
          <Button disabled>Archive</Button>
        </div>
        {saved && <Notice kind="success">Collection saved.</Notice>}
      </section>
      <section className="specimen-block">
        <Text as="h2" roleStyle="section-title">
          Selection
        </Text>
        <Checkbox label="Include location" name="location" defaultChecked />
        <Checkbox label="Use mixed selection" name="mixed" defaultChecked="indeterminate" />
        <Switch label="Show captions" name="captions" defaultChecked onLabel="On" offLabel="Off" />
        <RadioGroup
          label="Layout"
          name="layout"
          orientation="horizontal"
          defaultValue="grid"
          options={[
            { value: "grid", label: "Grid" },
            { value: "list", label: "List" },
          ]}
        />
      </section>
      <section className="specimen-block">
        <Text as="h2" roleStyle="section-title">
          Values
        </Text>
        <Slider
          label="Exposure"
          name="exposure"
          min={-4}
          max={4}
          defaultValue={0}
          step={1}
          stepLabel="Step 1 EV"
          formatValue={(value) => `${value} EV`}
        />
        <Select
          label="File format"
          name="format"
          placeholder="Choose a format"
          defaultValue={["jpeg"]}
          options={[
            { value: "jpeg", label: "JPEG" },
            { value: "png", label: "PNG" },
            { value: "webp", label: "WebP" },
          ]}
        />
      </section>
    </form>
  );
}

function Commands(): ReactElement {
  const [message, setMessage] = useState("");
  const [warning, setWarning] = useState(true);
  const [items, setItems] = useState(["Coast", "Mountains", "Riverside"]);

  return (
    <>
      <Notice open={warning} kind="warning" close={{ label: "Dismiss warning", onClose: () => setWarning(false) }}>
        The collection has changes waiting to be synced.
      </Notice>
      <div className="specimen-grid">
        <section className="specimen-block">
          <Text as="h2" roleStyle="section-title">
            Anchored commands
          </Text>
          <Flyout
            title="Export options"
            closeLabel="Close export options"
            trigger={(props) => <Button {...props}>Export options</Button>}
          >
            {(close) => (
              <>
                <Switch label="Include captions" onLabel="On" offLabel="Off" />
                <Button
                  variant="primary"
                  onClick={() => {
                    setMessage("Export ready.");
                    close();
                  }}
                >
                  Prepare export
                </Button>
              </>
            )}
          </Flyout>
          <ContextMenu
            label="Photo actions"
            commands={[
              {
                id: "details",
                label: "Show details",
                icon: "info",
                onSelect: () => setMessage("Photo details requested."),
              },
              { id: "select", label: "Select photo", icon: "select", onSelect: () => setMessage("Photo selected.") },
            ]}
          >
            <div className="context-sample">Coast photo</div>
          </ContextMenu>
          <Tooltip
            label="View photo information"
            trigger={(props) => (
              <IconButton
                {...props}
                icon="info"
                label="View photo information"
                onClick={(event) => {
                  props.onClick?.(event);
                  setMessage("Photo information requested.");
                }}
              />
            )}
          />
          <Text as="p" role="status">
            {message}
          </Text>
        </section>
        <section className="specimen-block">
          <Text as="h2" roleStyle="section-title">
            Blocking message
          </Text>
          <MessageDialog
            title="The collection needs a location"
            role="alertdialog"
            closeLabel="Cancel"
            description="Choose a location before you continue."
            trigger={(props) => <Button {...props}>Open message</Button>}
          >
            {(close) => (
              <>
                <Select
                  label="Location"
                  placeholder="Choose a place"
                  defaultValue={["coast"]}
                  options={[
                    { value: "coast", label: "Coast" },
                    { value: "mountains", label: "Mountains" },
                  ]}
                />
                <Button
                  variant="primary"
                  onClick={() => {
                    close();
                    setMessage("Location chosen.");
                  }}
                >
                  Choose location
                </Button>
              </>
            )}
          </MessageDialog>
        </section>
        <section className="specimen-block">
          <Text as="h2" roleStyle="section-title">
            Reorder places
          </Text>
          <SortableList
            items={items}
            getId={(item) => item}
            renderItem={(item) => <Text>{item}</Text>}
            dragLabel={(item) => `Move ${item} with arrow keys or drag`}
            moveUpLabel="Move up"
            moveDownLabel="Move down"
            announceMove={(item, position, count) => `${item} moved to position ${position} of ${count}.`}
            onReorder={setItems}
          />
        </section>
      </div>
    </>
  );
}

function Tasks(): ReactElement {
  const task = useTask<string>();
  const start = useRef<HTMLButtonElement>(null);
  const [blocking, setBlocking] = useState(false);

  function run(fail: boolean): void {
    void task.run(async ({ signal, report }) => {
      for (let progress = 0; progress < 100; progress += 20) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 650);
          signal.addEventListener(
            "abort",
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true },
          );
        });
        if (signal.aborted) return "";
        if (!blocking || progress >= 40) report(progress + 20);
      }
      if (fail) throw new Error("Sync failed. Check the connection and try again.");
      return "Collection synced.";
    });
  }

  const state = task.state;
  const active = state.status === "running";
  return (
    <section className="specimen-block task-demo">
      <Text as="h2" roleStyle="section-title">
        Collection sync
      </Text>
      <Switch
        label="Block input during sync"
        checked={blocking}
        disabled={active}
        onLabel="On"
        offLabel="Off"
        onCheckedChange={({ checked }) => setBlocking(checked)}
      />
      <div className="specimen-actions">
        <Button ref={start} variant="primary" disabled={active} onClick={() => run(false)}>
          Sync collection
        </Button>
        <Button disabled={active} onClick={() => run(true)}>
          Simulate sync failure
        </Button>
      </div>
      {active && <Text role="status">Sync accepted.</Text>}
      {active && state.visible && !blocking && (
        <Progress
          label="Syncing collection"
          value={state.value}
          cancel={{ label: "Cancel sync", onCancel: task.cancel }}
        />
      )}
      <MessageDialog
        title="Syncing collection"
        closeLabel="Cancel sync"
        open={active && state.visible && blocking}
        finalFocusEl={() => start.current}
        onOpenChange={({ open }) => {
          if (!open) task.cancel();
        }}
      >
        {active && <Progress label="Sync progress" value={state.value} blocking />}
      </MessageDialog>
      {state.status === "success" && <Notice kind="success">{state.result}</Notice>}
      {state.status === "canceled" && <Notice>Sync canceled.</Notice>}
      {state.status === "failure" && (
        <Notice kind="error" action={<Button onClick={() => run(false)}>Retry sync</Button>}>
          {state.error instanceof Error ? state.error.message : "Sync failed."}
        </Notice>
      )}
    </section>
  );
}

export function Controls(): ReactElement {
  return (
    <div lang="en" className="component-gallery">
      <Tabs
        label="Component categories"
        items={[
          { value: "forms", label: "Controls", content: <Forms /> },
          { value: "commands", label: "Commands", content: <Commands /> },
          { value: "progress", label: "Progress", content: <Tasks /> },
        ]}
      />
    </div>
  );
}
