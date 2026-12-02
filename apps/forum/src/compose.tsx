import { RichTextEditor } from "@nmnmcc/metro-controls";
import type { RichTextEditorCommands, RichTextFormatState, RichTextValue } from "@nmnmcc/metro-controls";
import { Dialog } from "@nmnmcc/metro-overlays";
import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { ComposeBar, ComposeCommands } from "./compose-bar.js";
import { ComposeFields } from "./compose-fields.js";
import {
  discardDraft,
  documentOf,
  initialDraft,
  isDraftEmpty,
  lookStyle,
  resolveRecipients,
  sendDraft,
  useDraftAutosave,
} from "./draft.js";
import type { RecipientError } from "./draft.js";
import { useLayout } from "./layout.js";
import { MessageBody } from "./message-body.js";
import type { ComposeSearch, Draft, Person, RecipientFieldName } from "./model.js";
import { useMailNavigation } from "./navigation.js";

/** The full-screen message editor with its fields on the start side and formatting in the app bar. */
export function Compose({ search }: { search: ComposeSearch }): ReactElement {
  const nav = useMailNavigation();
  const { layout, platform } = useLayout();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(search));
  const [document, setDocument] = useState<RichTextValue>(() => documentOf(draft));
  const [barOpen, setBarOpen] = useState(false);
  const [confirmSubject, setConfirmSubject] = useState<Draft | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState<RecipientError | null>(null);
  const [showMore, setShowMore] = useState(
    draft.bcc.length > 0 || Boolean(draft.recipientQueries?.bcc) || draft.priority !== "normal",
  );
  const form = useRef<HTMLFormElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const commands = useRef<RichTextEditorCommands>(null);
  const [formats, setFormats] = useState<RichTextFormatState | null>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const left = useRef(false);
  const persist = useDraftAutosave(draft, document, left);

  useEffect(() => {
    if (error) form.current?.querySelector<HTMLInputElement>(`[data-recipient-field="${error.field}"]`)?.focus();
  }, [error]);

  const change = (next: Partial<Draft>): void => setDraft((current) => ({ ...current, ...next }));
  const changeRecipient = (field: RecipientFieldName, value: string | Person[]): void => {
    if (typeof value === "string") {
      setDraft((current) => ({ ...current, recipientQueries: { ...current.recipientQueries, [field]: value } }));
    } else {
      change({ [field]: value });
    }
    setError(null);
  };

  const leave = (): void => {
    left.current = true;
    nav.back({ account: draft.account });
  };

  const sendNow = (resolved: Draft): void => {
    if (left.current) return;
    sendDraft(resolved, document);
    leave();
  };

  const submit = (): void => {
    const resolved = resolveRecipients(draft);
    if ("field" in resolved) {
      if (resolved.field === "bcc") setShowMore(true);
      setError(resolved);
      return;
    }
    setError(null);
    if (draft.subject.trim() === "") setConfirmSubject(resolved);
    else sendNow(resolved);
  };

  const discard = (): void => {
    left.current = true;
    discardDraft(draft.id);
    leave();
  };
  const askDiscard = (): void => {
    if (isDraftEmpty(draft, document)) discard();
    else setConfirmDiscard(true);
  };

  const narrow = layout === "narrow";
  const title = draft.subject.trim() || "New message";
  const recipients = confirmSubject
    ? [...confirmSubject.to, ...confirmSubject.cc, ...confirmSubject.bcc].map(({ name }) => name).join("; ")
    : "";

  return (
    <div className="mail-compose" data-layout={layout} data-platform={platform}>
      <title>{`${title} - Mail`}</title>
      <main className="mail-compose-main">
        <h1 className="mail-visually-hidden">{title}</h1>
        <form
          className="mail-compose-form"
          aria-label={title}
          ref={form}
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          onKeyDownCapture={(event) => {
            if (
              (event.ctrlKey || event.metaKey) &&
              event.key === "Enter" &&
              !event.nativeEvent.isComposing &&
              !event.repeat &&
              event.target instanceof Node &&
              event.currentTarget.contains(event.target)
            ) {
              event.preventDefault();
              event.stopPropagation();
              event.currentTarget.requestSubmit();
            }
          }}
        >
          <ComposeFields
            draft={draft}
            change={change}
            changeRecipient={changeRecipient}
            error={error}
            showMore={showMore}
            onShowMoreChange={setShowMore}
            focusTo={search.mode !== "reply" && search.mode !== "replyAll" && draft.to.length === 0}
          />
          <div className="mail-compose-message" ref={canvas}>
            <ComposeCommands onDelete={askDiscard} />
            <input
              className="mail-compose-subject"
              name="subject"
              aria-label="Subject"
              placeholder="Add a subject"
              autoComplete="off"
              value={draft.subject}
              onChange={(event) => change({ subject: event.target.value })}
            />
            <div className="mail-compose-body" style={lookStyle(draft.look)}>
              <RichTextEditor
                ref={editor}
                aria-label="Message"
                placeholder="Add a message"
                defaultValue={document}
                onValueChange={setDocument}
                commandsRef={commands}
                onFormatsChange={setFormats}
                rows={narrow ? 8 : 12}
                fieldClassName="mail-compose-editor"
              />
            </div>
            {draft.quote && (
              <div className="mail-compose-quote">
                <MessageBody blocks={[draft.quote]} imagesShown={false} />
              </div>
            )}
          </div>
        </form>
      </main>
      <ComposeBar
        open={barOpen}
        onOpenChange={setBarOpen}
        canvasRef={canvas}
        editorRef={editor}
        commandsRef={commands}
        formats={formats}
        look={draft.look}
        onLookChange={(look) => change({ look })}
        priority={draft.priority}
        onPriorityChange={(priority) => change({ priority })}
        onAttach={(attachments) => change({ attachments: [...draft.attachments, ...attachments] })}
        onSave={() => persist(true)}
        onDelete={askDiscard}
      />
      <Dialog
        title="Send this message without a subject?"
        open={confirmSubject !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmSubject(null);
        }}
        actions={[
          {
            label: "Send",
            onAction: () => {
              if (confirmSubject) sendNow(confirmSubject);
            },
          },
          { label: "Don't send" },
        ]}
        defaultAction={0}
        cancelAction={1}
      >
        {recipients ? `The message to ${recipients} doesn't have a subject.` : "The message doesn't have a subject."}
      </Dialog>
      <Dialog
        title="Delete this draft?"
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        actions={[{ label: "Delete", onAction: discard }, { label: "Cancel" }]}
        defaultAction={0}
        cancelAction={1}
      >
        The message will be deleted and won&apos;t be saved in Drafts.
      </Dialog>
    </div>
  );
}
