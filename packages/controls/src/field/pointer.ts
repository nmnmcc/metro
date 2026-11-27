/** Captures a pointer so its moves and release keep coming to `element`; ignores pointers that are already gone. */
export function capturePointer(element: Element, pointerId: number): void {
  try {
    element.setPointerCapture(pointerId);
  } catch {
    // The pointer was released before capture (or was never active, as with synthetic events).
  }
}
