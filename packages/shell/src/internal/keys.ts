/** Apple platforms use ⌘ (Meta) for clipboard and undo, so Windows-key shortcuts must not be read there. */
export function isApplePlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  const data: unknown = Reflect.get(navigator, "userAgentData");
  const platform =
    typeof data === "object" && data !== null && "platform" in data && typeof data.platform === "string"
      ? data.platform
      : navigator.platform;
  return /mac|iphone|ipad|ipod/iu.test(platform);
}

/** The letter of a shell shortcut: C (charms), Q (Search), H (Share), K (Devices), I (Settings), Z (app bars). */
export type ShellShortcutKey = "c" | "q" | "h" | "k" | "i" | "z";

/** How to show and announce a shell shortcut on the current platform. */
export interface ShellShortcut {
  /** Text for help and tooltips: `Win+I`, or `⌃⇧I` on Apple platforms. */
  label: string;
  /** Value for `aria-keyshortcuts`: `Meta+I`, or `Control+Shift+I` on Apple platforms. */
  ariaKeyShortcuts: string;
}

/**
 * The shell shortcut for `key` on this platform. Elsewhere it is the Windows logo key with the letter (Win+I). On
 * Apple platforms, where ⌘ belongs to editing and the browser, it is Control+Shift with the letter (⌃⇧I): text fields
 * and browsers there leave these combinations free, and they avoid the Control+Option keys of the screen reader.
 */
export function shellShortcut(key: ShellShortcutKey, apple: boolean = isApplePlatform()): ShellShortcut {
  const letter = key.toUpperCase();
  return apple
    ? { label: `⌃⇧${letter}`, ariaKeyShortcuts: `Control+Shift+${letter}` }
    : { label: `Win+${letter}`, ariaKeyShortcuts: `Meta+${letter}` };
}

type ShortcutEvent = Pick<KeyboardEvent, "key" | "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey">;

/** The key matches the letter by its value, or by its position when the layout has no Latin letters. */
function isLetter(event: ShortcutEvent, key: string): boolean {
  const value = event.key.toLowerCase();
  return value === key || (!/^[a-z]$/u.test(value) && event.code === `Key${key.toUpperCase()}`);
}

/**
 * Matches a shell shortcut. Elsewhere it is the Windows logo key (Win+Z, Win+C, …): browsers expose it as `Meta`;
 * Windows itself reserves most Win shortcuts, so they reach the page only where the host passes them through (Linux
 * desktops, remote sessions, kiosk shells). On Apple platforms, where ⌘ is Meta, it is Control+Shift with the letter.
 */
export function isShellShortcut(event: ShortcutEvent, key: string, apple: boolean = isApplePlatform()): boolean {
  if (event.altKey || !isLetter(event, key)) return false;
  return apple ? event.ctrlKey && event.shiftKey && !event.metaKey : event.metaKey && !event.ctrlKey && !event.shiftKey;
}
