import type { ReactElement, ReactNode } from "react";

import type { ToolId } from "./engine/engine.js";

function Glyph({ children }: { children: ReactNode }): ReactElement {
  return (
    <svg
      className="metro-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function DryerIcon(): ReactElement {
  return (
    <Glyph>
      <circle cx="8.5" cy="9" r="5.5" />
      <circle cx="8.5" cy="9" r="1.6" />
      <path d="M13 6h6.5v6H13" />
      <path d="M7 14.3 6.2 21h3.6l.9-6.4" />
      <path d="M21.5 7.2h1M21.5 10.8h1" />
    </Glyph>
  );
}

export function PaperIcon(): ReactElement {
  return (
    <Glyph>
      <path d="M5 3h10l4 4v14H5z" />
      <path d="M15 3v4h4" />
      <path d="M8 11h8M8 14.5h8M8 18h5" strokeDasharray="1.2 1.8" />
    </Glyph>
  );
}

export function ClearIcon(): ReactElement {
  return (
    <Glyph>
      <path d="M5 3h10l4 4v14H5z" />
      <path d="M15 3v4h4" />
      <path d="m9.5 11.5 5 5m0-5-5 5" />
    </Glyph>
  );
}

/** Tools stand in the tray tip up; the tip shows the paint the tool carries. */
export function ToolArt({ tool, paint }: { tool: ToolId; paint: string }): ReactElement {
  const handle = "paint-tool-handle";
  const metal = "paint-tool-metal";
  let art: ReactElement;
  switch (tool) {
    case "oil": {
      art = (
        <>
          <path className={handle} d="M15 52h10l-1.5 64h-7z" />
          <path className={metal} d="M11 34h18v18H11z" />
          <path d="M12 8h16l1 26H11z" fill={paint} />
          <path className="paint-tool-line" d="M15 10v22M20 9v24M25 10v22" />
        </>
      );
      break;
    }
    case "watercolor": {
      art = (
        <>
          <path className={handle} d="M16 52h8l-1 64h-6z" />
          <path className={metal} d="M14 36h12v16H14z" />
          <path d="M20 4c5 10 8 21 7 32H13c-1-11 2-22 7-32z" fill={paint} />
        </>
      );
      break;
    }
    case "pastel": {
      art = (
        <>
          <path d="M12 22 28 12v66H12z" fill={paint} />
          <path className={handle} d="M11 46h18v34H11z" />
          <path className="paint-tool-line" d="M14 54h12M14 62h12M14 70h12" />
        </>
      );
      break;
    }
    case "pencil": {
      art = (
        <>
          <path className={handle} d="M14 34 20 6l6 28z" />
          <path d="M18.2 14.5 20 6l1.8 8.5z" fill={paint} />
          <path d="M14 34h12v82H14z" fill={paint} />
          <path className="paint-tool-line" d="M20 36v78" />
        </>
      );
      break;
    }
    case "knife": {
      art = (
        <>
          <path className={metal} d="M20 4c6 10 9 22 9 34H11c0-12 3-24 9-34z" />
          <path className={metal} d="M19 38h2v18h-2z" />
          <path className={handle} d="M16 56h8l-1 60h-6z" />
          <path d="M16 30c2-6 6-6 8 0" stroke={paint} strokeWidth="3" fill="none" />
        </>
      );
      break;
    }
    case "eraser": {
      art = (
        <>
          <path className="paint-tool-eraser" d="M10 14h20v40H10z" />
          <path className={handle} d="M10 54h20v40H10z" />
          <path className="paint-tool-line" d="M10 62h20M10 86h20" />
        </>
      );
      break;
    }
  }
  return (
    <svg className="paint-tool-art" viewBox="0 0 40 120" aria-hidden="true" focusable="false">
      {art}
    </svg>
  );
}
