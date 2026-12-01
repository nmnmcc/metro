import { Link, Select } from "@nmnmcc/metro-controls";
import { Icon } from "@nmnmcc/metro-core";
import { useState } from "react";
import type { ReactElement } from "react";

import { fileSize } from "./format.js";
import { FileIcon } from "./icons.js";
import type { Draft } from "./model.js";
import { RecipientField } from "./recipient-field.js";
import { accounts } from "./seed.js";

/** The fields beside the message: From, To, Cc, and behind Show more, Bcc and Priority; then attachments. */
export function ComposeFields({
  draft,
  change,
  error,
  focusTo,
}: {
  draft: Draft;
  change: (next: Partial<Draft>) => void;
  error: string | undefined;
  focusTo: boolean;
}): ReactElement {
  const [showMore, setShowMore] = useState(draft.cc.length > 0 || draft.bcc.length > 0 || draft.priority !== "normal");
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
      <RecipientField
        label="To"
        value={draft.to}
        onChange={(to) => change({ to })}
        error={error}
        initialFocus={focusTo}
      />
      <RecipientField label="Cc" value={draft.cc} onChange={(cc) => change({ cc })} />
      {showMore && (
        <>
          <RecipientField label="Bcc" value={draft.bcc} onChange={(bcc) => change({ bcc })} />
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
      <Link
        href="#"
        className="mail-show-more"
        aria-expanded={showMore}
        onClick={(event) => {
          event.preventDefault();
          setShowMore(!showMore);
        }}
      >
        {showMore ? "Show less" : "Show more"}
      </Link>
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
