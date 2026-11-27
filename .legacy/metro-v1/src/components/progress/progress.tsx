import * as progress from "@zag-js/progress";
import { normalizeProps, useMachine } from "@zag-js/react";
import type { ReactElement } from "react";
import { useId } from "react";
import { useMetroDirection } from "../../internal/environment.js";
import { Button } from "../button/button.js";

export interface ProgressProps {
  label: string;
  value: number | null;
  max?: number;
  locale?: string;
  blocking?: boolean;
  cancel?: { label: string; onCancel: () => void };
}

export function Progress({ label, value, max = 100, locale, blocking = false, cancel }: ProgressProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const service = useMachine(progress.machine, { id, dir, value, max, locale });
  const api = progress.connect(service, normalizeProps);
  const labelProps = api.getLabelProps();

  return (
    <div {...api.getRootProps()} className="metro-progress">
      <div role="status" {...labelProps}>
        {label}
      </div>
      {blocking && api.indeterminate ? (
        <svg
          {...api.getCircleProps()}
          aria-label={label}
          aria-labelledby={labelProps.id}
          className="metro-progress-ring"
        >
          <circle {...api.getCircleTrackProps()} />
          <circle {...api.getCircleRangeProps()} />
        </svg>
      ) : (
        <div
          {...api.getTrackProps()}
          aria-label={label}
          aria-labelledby={labelProps.id}
          className="metro-progress-track"
        >
          <div {...api.getRangeProps()} className="metro-progress-range" />
        </div>
      )}
      {cancel && <Button onClick={cancel.onCancel}>{cancel.label}</Button>}
    </div>
  );
}
