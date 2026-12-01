import { Notice, RichTextEditor } from "@nmnmcc/metro-controls";
import type { RichTextEditorCommands, RichTextFormatState, RichTextValue } from "@nmnmcc/metro-controls";
import { Dialog } from "@nmnmcc/metro-overlays";
import { useActionState, useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { ComposeBar, ComposeCommands } from "./compose-bar.js";
import { ComposeFields } from "./compose-fields.js";
import { discardDraft, documentOf, initialDraft, isDraftEmpty, keepDraft, lookStyle, sendDraft } from "./draft.js";
import { useLayout } from "./layout.js";
import { MessageBody } from "./message-body.js";
import type { ComposeSearch, Draft } from "./model.js";
import { useMailNavigation } from "./navigation.js";

interface SendState {
  readonly error: string | null;
}

/** The full-screen message editor with its fields on the start side and formatting in the app bar. */
export function Compose({ search }: { search: ComposeSearch }): ReactElement {
  const nav = useMailNavigation();
  const { layout, platform } = useLayout();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(search));
  const [document, setDocument] = useState<RichTextValue>(() => documentOf(draft));
  const [barOpen, setBarOpen] = useState(false);
  const [confirmSubject, setConfirmSubject] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const editor = useRef<HTMLDivElement>(null);
  const commands = useRef<RichTextEditorCommands>(null);
  const [formats, setFormats] = useState<RichTextFormatState | null>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const left = useRef(false);
  const empty = isDraftEmpty(draft, document);

  // Save the draft a moment after each change, once it has something worth keeping.
  useEffect(() => {
    if (empty || left.current) return;
    const timer = setTimeout(() => {
      if (!left.current) keepDraft(draft, document);
    }, 500);
    return () => clearTimeout(timer);
  }, [draft, document, empty]);

  const change = (next: Partial<Draft>): void => setDraft((current) => ({ ...current, ...next }));

  const leave = (): void => {
    left.current = true;
    nav.back({ account: draft.account });
  };

  const sendNow = (): void => {
    sendDraft(draft, document);
    leave();
  };

  const [state, submit, pending] = useActionState<SendState, FormData>(
    () => {
      if (draft.to.length === 0 && draft.cc.length === 0 && draft.bcc.length === 0) {
        return { error: "Add at least one recipient in the To, Cc or Bcc box." };
      }
      if (draft.subject.trim() === "") {
        setConfirmSubject(true);
        return { error: null };
      }
      sendNow();
      return { error: null };
    },
    { error: null },
  );

  const discard = (): void => {
    left.current = true;
    discardDraft(draft.id);
    leave();
  };
  const askDiscard = (): void => {
    if (empty) discard();
    else setConfirmDiscard(true);
  };

  const narrow = layout === "narrow";
  const title = draft.subject.trim() || "New message";
  const recipients = [...draft.to, ...draft.cc].map(({ name }) => name).join("; ");

  return (
    <div className="mail-compose" data-layout={layout} data-platform={platform}>
      <title>{`${title} - Mail`}</title>
      <main className="mail-compose-main">
        <h1 className="mail-visually-hidden">{title}</h1>
        <form
          className="mail-compose-form"
          action={submit}
          aria-label="New message"
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.requestSubmit();
            }
          }}
        >
          <ComposeFields
            draft={draft}
            change={change}
            error={state.error ?? undefined}
            focusTo={search.mode !== "reply" && search.mode !== "replyAll" && draft.to.length === 0}
          />
          <div className="mail-compose-message" ref={canvas}>
            <ComposeCommands pending={pending} onDelete={askDiscard} />
            {state.error && (
              <Notice className="mail-compose-error" kind="error">
                {state.error}
              </Notice>
            )}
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
        onSave={() => keepDraft(draft, document)}
        onDelete={askDiscard}
      />
      <Dialog
        title="Send this message without a subject?"
        open={confirmSubject}
        onOpenChange={setConfirmSubject}
        actions={[{ label: "Send", onAction: sendNow }, { label: "Don't send" }]}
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
