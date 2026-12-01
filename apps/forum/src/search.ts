import type { ComposeSearch, MailSearch, Source } from "./model.js";
import { isSystemFolder } from "./model.js";

function isSource(value: unknown): value is Source {
  if (typeof value !== "string") return false;
  return (
    isSystemFolder(value) ||
    value.startsWith("folder:") ||
    value === "quick:flagged" ||
    value === "quick:newsletters" ||
    value === "quick:social" ||
    value.startsWith("person:")
  );
}

export function validateMailSearch(search: Record<string, unknown>): MailSearch {
  const account = search["account"];
  const source = search["source"];
  const message = search["message"];
  return {
    ...(account === "lumen" || account === "harbor" ? { account } : {}),
    ...(isSource(source) ? { source } : {}),
    ...(typeof message === "string" && message !== "" ? { message } : {}),
  };
}

export function validateComposeSearch(search: Record<string, unknown>): ComposeSearch {
  const id = search["id"];
  const account = search["account"];
  const reply = search["reply"];
  const mode = search["mode"];
  return {
    id: typeof id === "string" && id !== "" ? id : "new",
    ...(account === "lumen" || account === "harbor" ? { account } : {}),
    ...(typeof reply === "string" ? { reply } : {}),
    ...(mode === "reply" || mode === "replyAll" || mode === "forward" ? { mode } : {}),
  };
}
