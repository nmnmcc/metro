import type { ComponentPropsWithRef, ReactElement } from "react";

import type { Source } from "../content/catalog.js";

interface WordmarkProps extends ComponentPropsWithRef<"span"> {
  source: Source;
}

/** A publisher's name set as its text logo. */
export function Wordmark({ source, className, ...props }: WordmarkProps): ReactElement {
  const { face, upper, italic, weight, tracking } = source.wordmark;
  return (
    <span
      {...props}
      className={className ? `news-wordmark ${className}` : "news-wordmark"}
      data-face={face}
      data-upper={upper ? "" : undefined}
      data-italic={italic ? "" : undefined}
      data-tracking={tracking}
      style={{ fontWeight: weight ?? 400 }}
    >
      {source.name}
    </span>
  );
}
