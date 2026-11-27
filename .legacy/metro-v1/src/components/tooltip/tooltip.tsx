import type { PropTypes } from "@zag-js/react";
import { normalizeProps, useMachine } from "@zag-js/react";
import * as tooltip from "@zag-js/tooltip";
import type { ReactElement } from "react";
import { useId } from "react";
import { useMetroDirection } from "../../internal/environment.js";
import { MetroPortal } from "../../internal/portal.js";
import type { Trigger } from "../../internal/trigger.js";

export interface TooltipProps {
  label: string;
  triggerId?: string | undefined;
  trigger: Trigger<ReturnType<tooltip.Api<PropTypes>["getTriggerProps"]>>;
}

export function Tooltip({ label, triggerId, trigger }: TooltipProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const service = useMachine(tooltip.machine, {
    id,
    dir,
    ids: { trigger: triggerId },
    openDelay: 350,
    closeDelay: 100,
  });
  const api = tooltip.connect(service, normalizeProps);

  return (
    <>
      {trigger(api.getTriggerProps())}
      <MetroPortal>
        <div {...api.getPositionerProps()} className="metro-positioner metro-tooltip-positioner">
          <div {...api.getContentProps()} inert={!api.open} className="metro-overlay metro-tooltip">
            {label}
          </div>
        </div>
      </MetroPortal>
    </>
  );
}
