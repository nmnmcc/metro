import type { ComponentPropsWithRef, ReactElement } from "react";
import { useEffect, useState } from "react";
import { classes } from "../../internal/classes.js";
import { Environment } from "../../internal/environment.js";
import type { Direction } from "../../types.js";

export interface MetroProviderProps extends Omit<ComponentPropsWithRef<"div">, "dir"> {
  dir?: Direction;
}

export function MetroProvider({ dir = "ltr", className, children, ...props }: MetroProviderProps): ReactElement {
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = portal?.parentElement;
    const viewport = window.visualViewport;
    if (!root || !viewport) return;
    let frame = 0;
    const update = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const focused = document.activeElement;
        const editing =
          focused instanceof HTMLElement &&
          root.contains(focused) &&
          focused.matches(
            "textarea, input:not([type='checkbox'],[type='radio'],[type='button'],[type='submit'],[type='file']), [contenteditable]:not([contenteditable='false'])",
          );
        const inset =
          editing && viewport.scale === 1 ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
        root.style.setProperty("--metro-keyboard-offset", `${inset}px`);
        if (inset && editing && focused.getBoundingClientRect().bottom > viewport.height + viewport.offsetTop - 10) {
          focused.scrollIntoView({ block: "center", inline: "nearest" });
        }
      });
    };

    viewport.addEventListener("resize", update);
    root.addEventListener("focusin", update);
    root.addEventListener("focusout", update);
    return () => {
      viewport.removeEventListener("resize", update);
      root.removeEventListener("focusin", update);
      root.removeEventListener("focusout", update);
      cancelAnimationFrame(frame);
      root.style.removeProperty("--metro-keyboard-offset");
    };
  }, [portal]);

  return (
    <Environment value={{ dir, portal }}>
      <div {...props} dir={dir} className={classes("metro-provider", className)}>
        {children}
        <div ref={setPortal} className="metro-portal-host" />
      </div>
    </Environment>
  );
}
