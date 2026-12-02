import { Select } from "@nmnmcc/metro-controls";
import { Icon } from "@nmnmcc/metro-core";
import type { ReactElement } from "react";

import type { RecipientError } from "./draft.js";
import { fileSize } from "./format.js";
import { FileIcon } from "./icons.js";
import type { Draft, Person, RecipientFieldName } from "./model.js";
import { RecipientField } from "./recipient-field.js";
import { accounts } from "./seed.js";

/** The fields beside the message: From, To, Cc, and behind Show more, Bcc and Priority; then attachments. */
export function ComposeFields({
  draft,
  change,
  changeRecipient,
  error,
  focusTo,
  showMore,
  onShowMoreChange,
}: {
  draft: Draft;
  change: (next: Partial<Draft>) => void;
  changeRecipient: (field: RecipientFieldName, value: string | Person[]) => void;
  error: RecipientError | null;
  focusTo: boolean;
  showMore: boolean;
  onShowMoreChange: (showMore: boolean) => void;
}): ReactElement {
  const recipient = (field: RecipientFieldName, label: string, initialFocus = false): ReactElement => (
    <RecipientField
      field={field}
      label={label}
      value={draft[field]}
      query={draft.recipientQueries?.[field] ?? ""}
      onQueryChange={(query) => changeRecipient(field, query)}
      onChange={(value) => changeRecipient(field, value)}
      error={error?.field === field ? error.message : undefined}
      initialFocus={initialFocus}
    />
  );
  return (
    <div className="mail-compose-fields">
      <Select
        label="From"
        options={accounts.map((account) => ({ value: account.id, label: account.owner.address }))}
        value={draft.account}
        onValueChange={(value) => {
          const next = accounts.find((account) => account.id === value);
          if (next) change({ account: next.id });
        }}
      />
      {recipient("to", "To", focusTo)}
      {recipient("cc", "Cc")}
      {showMore && (
        <>
          {recipient("bcc", "Bcc")}
          <Select
            label="Priority"
            options={[
              { value: "high", label: "High priority" },
              { value: "normal", label: "Normal priority" },
              { value: "low", label: "Low priority" },
            ]}
            value={draft.priority}
            onValueChange={(value) => {
              if (value === "high" || value === "normal" || value === "low") change({ priority: value });
            }}
          />
        </>
      )}
      <button
        type="button"
        className="mail-show-more"
        aria-expanded={showMore}
        onClick={() => onShowMoreChange(!showMore)}
      >
        {showMore ? "Show less" : "Show more"}
      </button>
      {draft.attachments.length > 0 && (
        <section className="mail-compose-attachments" aria-label="Attachments">
          <p className="mail-field-label">
            {draft.attachments.length === 1 ? "1 attachment" : `${draft.attachments.length} attachments`}
          </p>
          <ul>
            {draft.attachments.map((attachment) => (
              <li key={attachment.id} className="mail-compose-attachment">
                <FileIcon kind={attachment.kind} />
                <span className="mail-attachment-text">
                  <span className="mail-attachment-name">{attachment.name}</span>
                  <span className="mail-attachment-size">{fileSize(attachment.size)}</span>
                </span>
                <button
                  type="button"
                  className="mail-attachment-remove metro-target"
                  aria-label={`Remove ${attachment.name}`}
                  onClick={() => change({ attachments: draft.attachments.filter((item) => item !== attachment) })}
                >
                  <Icon name="close" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
