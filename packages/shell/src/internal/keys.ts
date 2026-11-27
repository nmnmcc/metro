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

/**
 * Matches a Windows-logo-key shortcut (Win+Z, Win+C, …). Browsers expose the Windows key as `Meta`; Windows
 * itself reserves most Win shortcuts, so they reach the page only where the host passes them through
 * (Linux desktops, remote sessions, kiosk shells). Never matches on Apple platforms, where ⌘ is Meta.
 */
export function isWindowsShortcut(event: KeyboardEvent, key: string): boolean {
  return (
    event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === key &&
    !isApplePlatform()
  );
}

/** Whether keyboard input currently targets an editable field. */
export function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])") !== null
  );
}
