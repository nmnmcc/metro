import { normalizeProps, useMachine } from "@zag-js/react";
import * as tabs from "@zag-js/tabs";
import type { ReactElement, ReactNode } from "react";
import { useId } from "react";
import { useMetroDirection } from "../../internal/environment.js";
import { Button } from "../button/button.js";

export interface TabItem {
  value: string;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

export interface TabsProps extends Omit<tabs.Props, "id" | "dir"> {
  label: string;
  items: readonly TabItem[];
}

export function Tabs({ label, items, ...props }: TabsProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const service = useMachine(tabs.machine, {
    ...props,
    id,
    dir,
    defaultValue: props.defaultValue ?? items.find((item) => !item.disabled)?.value,
    orientation: props.orientation ?? "horizontal",
    activationMode: props.activationMode ?? "automatic",
    loopFocus: props.loopFocus ?? true,
  });
  const api = tabs.connect(service, normalizeProps);

  return (
    <div {...api.getRootProps()} className="metro-tabs">
      <div {...api.getListProps()} aria-label={label} className="metro-tab-list">
        {items.map(({ value, label: text, disabled }) => (
          <Button {...api.getTriggerProps({ value, disabled })} variant="quiet" key={value} className="metro-tab">
            {text}
          </Button>
        ))}
      </div>
      <div className="metro-tab-panels">
        {items.map(({ value, content }) => (
          <div {...api.getContentProps({ value })} inert={api.value !== value} key={value} className="metro-tab-panel">
            {content}
          </div>
        ))}
      </div>
    </div>
  );
}
