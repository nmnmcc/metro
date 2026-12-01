import { describe, expect, it } from "vitest";

import { isShellShortcut, shellShortcut } from "./keys.js";

const press = (key: string, modifiers: Partial<Record<"metaKey" | "ctrlKey" | "altKey" | "shiftKey", boolean>>) => ({
  key,
  code: `Key${key.toUpperCase()}`,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  ...modifiers,
});

describe("shell shortcuts", () => {
  it("uses the Windows logo key outside Apple platforms", () => {
    expect(isShellShortcut(press("i", { metaKey: true }), "i", false)).toBe(true);
    expect(isShellShortcut(press("i", { ctrlKey: true, shiftKey: true }), "i", false)).toBe(false);
    expect(isShellShortcut(press("z", { metaKey: true, shiftKey: true }), "z", false)).toBe(false);
  });

  it("uses Control+Shift on Apple platforms and leaves ⌘ alone", () => {
    expect(isShellShortcut(press("I", { ctrlKey: true, shiftKey: true }), "i", true)).toBe(true);
    expect(isShellShortcut(press("z", { metaKey: true }), "z", true)).toBe(false);
    expect(isShellShortcut(press("z", { metaKey: true, shiftKey: true }), "z", true)).toBe(false);
    expect(isShellShortcut(press("z", { ctrlKey: true }), "z", true)).toBe(false);
    expect(isShellShortcut(press("c", { ctrlKey: true, shiftKey: true, altKey: true }), "c", true)).toBe(false);
  });

  it("matches by position when the layout has no Latin letters", () => {
    expect(isShellShortcut({ ...press("ш", { metaKey: true }), code: "KeyI" }, "i", false)).toBe(true);
    expect(isShellShortcut({ ...press("e", { metaKey: true }), code: "KeyI" }, "i", false)).toBe(false);
  });

  it("names the shortcut for each platform", () => {
    expect(shellShortcut("i", false)).toEqual({ label: "Win+I", ariaKeyShortcuts: "Meta+I" });
    expect(shellShortcut("z", true)).toEqual({ label: "⌃⇧Z", ariaKeyShortcuts: "Control+Shift+Z" });
  });
});
