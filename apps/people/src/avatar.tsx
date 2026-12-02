import { classes } from "@nmnmcc/metro";
import type { MetroStyle } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import type { AccountId, Contact } from "./data.js";
import { networkName } from "./data.js";

export function Portrait({
  contact,
  size,
  className,
}: {
  contact: Contact;
  size: number;
  className?: string;
}): ReactElement {
  const placeholderSize: MetroStyle = { "--people-portrait-size": `${size}px` };
  return contact.portrait ? (
    <img
      className={classes("people-portrait", className)}
      src={contact.portrait}
      alt=""
      width={size}
      height={size}
      decoding="async"
      draggable={false}
    />
  ) : (
    <span
      className={classes("people-portrait people-portrait--blank", className)}
      style={placeholderSize}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle cx="50" cy="38" r="17" />
        <path d="M18 92c0-19 14-32 32-32s32 13 32 32z" />
      </svg>
    </span>
  );
}

export function NetworkMark({ network, label = false }: { network: AccountId; label?: boolean }): ReactElement {
  const name = networkName(network);
  return (
    <span className="people-network" title={name}>
      <svg viewBox="0 0 16 16" className="people-network-mark" aria-hidden="true" focusable="false">
        {network === "friendly" && (
          <>
            <circle cx="6" cy="8" r="4.5" fill="none" stroke="currentColor" strokeWidth="2" />
            <circle cx="10.5" cy="8" r="4.5" fill="none" stroke="currentColor" strokeWidth="2" />
          </>
        )}
        {network === "chirp" && <path d="M2 3h12v8H8l-4 3v-3H2z" fill="currentColor" />}
        {network === "workline" && (
          <>
            <rect x="2" y="5" width="12" height="9" fill="currentColor" />
            <path d="M6 5V2.5h4V5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </>
        )}
        {network === "mailbox" && (
          <>
            <rect x="2" y="3.5" width="12" height="9" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M2.5 4l5.5 5 5.5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </>
        )}
      </svg>
      {label ? <span>{name}</span> : <span className="people-visually-hidden">{name}</span>}
    </span>
  );
}
