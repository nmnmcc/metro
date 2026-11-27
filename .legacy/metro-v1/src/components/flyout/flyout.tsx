import * as popover from "@zag-js/popover";
import type { PropTypes } from "@zag-js/react";
import { normalizeProps, useMachine } from "@zag-js/react";
import type { ReactElement, ReactNode } from "react";
import { useId } from "react";
import { useMetroDirection } from "../../internal/environment.js";
import { MetroPortal } from "../../internal/portal.js";
import type { Trigger } from "../../internal/trigger.js";
import { IconButton } from "../icon-button/icon-button.js";
import { Text } from "../text/text.js";

export interface FlyoutProps extends Omit<popover.Props, "id" | "dir" | "modal" | "portalled"> {
  title: ReactNode;
  description?: ReactNode;
  closeLabel: string;
  trigger: Trigger<ReturnType<popover.Api<PropTypes>["getTriggerProps"]>>;
  children: ReactNode | ((close: () => void) => ReactNode);
}

export function Flyout({ title, description, closeLabel, trigger, children, ...props }: FlyoutProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const service = useMachine(popover.machine, {
    ...props,
    id,
    dir,
    modal: false,
    portalled: true,
    positioning: { placement: "bottom-start", gutter: 5, ...props.positioning },
    closeOnInteractOutside: props.closeOnInteractOutside ?? true,
    closeOnEscape: props.closeOnEscape ?? true,
    autoFocus: props.autoFocus ?? true,
    restoreFocus: props.restoreFocus ?? true,
  });
  const api = popover.connect(service, normalizeProps);

  return (
    <>
      {trigger(api.getTriggerProps())}
      <MetroPortal>
        <div {...api.getPositionerProps()} className="metro-positioner">
          <div {...api.getContentProps()} inert={!api.open} className="metro-overlay metro-popup metro-flyout">
            <header className="metro-flyout-header">
              <Text {...api.getTitleProps()} as="h2" roleStyle="item-title">
                {title}
              </Text>
              <IconButton {...api.getCloseTriggerProps()} icon="close" label={closeLabel} title={closeLabel} />
            </header>
            {description && (
              <Text {...api.getDescriptionProps()} as="p">
                {description}
              </Text>
            )}
            {typeof children === "function" ? children(() => api.setOpen(false)) : children}
          </div>
        </div>
      </MetroPortal>
    </>
  );
}
