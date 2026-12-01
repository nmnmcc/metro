import {
  RiFileMusicLine,
  RiFilePdf2Line,
  RiFileTextLine,
  RiFileZipLine,
  RiSlideshowLine,
  RiTableLine,
} from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";
import type { ReactElement } from "react";

import type { Attachment } from "./model.js";

/** File-type glyphs for attachments. The shared icon set has commands, not file types. */
const fileGlyphs: Readonly<Record<Attachment["kind"], RemixiconComponentType>> = {
  image: RiFileTextLine,
  document: RiFileTextLine,
  sheet: RiTableLine,
  slides: RiSlideshowLine,
  archive: RiFileZipLine,
  audio: RiFileMusicLine,
  pdf: RiFilePdf2Line,
};

export function FileIcon({ kind }: { kind: Attachment["kind"] }): ReactElement {
  const Glyph = fileGlyphs[kind];
  return <Glyph aria-hidden="true" focusable="false" className="metro-icon" />;
}
