import type { ReactElement, ReactNode } from "react";

/** Line glyphs for notebook commands the shared icon set does not cover. */
export type GlyphName = "todo" | "row" | "column" | "weight" | "size" | "insert" | "type" | "notebook";

const paths: Record<GlyphName, ReactNode> = {
  todo: (
    <>
      <rect x="4" y="4" width="16" height="16" />
      <path d="m8 12 3 3 5.5-6" />
    </>
  ),
  row: (
    <>
      <rect x="3.5" y="4" width="17" height="10" />
      <path d="M3.5 9h17M12 4v10" />
      <path d="M12 16.5v5M9.5 19h5" />
    </>
  ),
  column: (
    <>
      <rect x="3.5" y="3.5" width="10" height="17" />
      <path d="M8.5 3.5v17M3.5 12h10" />
      <path d="M16.5 12h5M19 9.5v5" />
    </>
  ),
  weight: (
    <>
      <path d="M4 6h16" strokeWidth={1} />
      <path d="M4 11h16" strokeWidth={2} />
      <path d="M4 17.5h16" strokeWidth={4} />
    </>
  ),
  size: (
    <>
      <path d="M3 19 8 6l5 13M4.8 14.5h6.4" />
      <path d="m14 19 3.5-9 3.5 9M15.3 16h4.4" />
    </>
  ),
  insert: (
    <>
      <rect x="4" y="4" width="16" height="16" />
      <path d="M12 8v8M8 12h8" />
    </>
  ),
  type: <path d="M5 6.5V4.5h14v2M12 4.5v15M9 19.5h6" />,
  notebook: (
    <>
      <rect x="5.5" y="3.5" width="14" height="17" />
      <path d="M9 3.5v17M3.5 7.5h4M3.5 12h4M3.5 16.5h4" />
    </>
  ),
};

export interface GlyphProps {
  readonly name: GlyphName;
  readonly className?: string;
}

export function Glyph({ name, className }: GlyphProps): ReactElement {
  return (
    <svg
      className={className ? `metro-icon ${className}` : "metro-icon"}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}
