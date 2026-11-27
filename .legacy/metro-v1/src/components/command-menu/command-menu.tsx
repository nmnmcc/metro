import * as menu from "@zag-js/menu";
import type { PropTypes } from "@zag-js/react";
import { normalizeProps, useMachine } from "@zag-js/react";
import type { ReactElement } from "react";
import { useId } from "react";
import { useMetroDirection } from "../../internal/environment.js";
import type { Trigger } from "../../internal/trigger.js";
import { Button } from "../button/button.js";
import { Icon } from "../icon/icon.js";
import type { MenuCommand } from "./menu-popup.js";
import { MenuPopup } from "./menu-popup.js";

export type { MenuCommand } from "./menu-popup.js";

export interface CommandMenuProps {
  label: string;
  commands: readonly MenuCommand[];
  trigger?: Trigger<ReturnType<menu.Api<PropTypes>["getTriggerProps"]>>;
}

export function CommandMenu({ label, commands, trigger }: CommandMenuProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const service = useMachine(menu.machine, {
    id,
    dir,
    positioning: { placement: "bottom-start", gutter: 5 },
    onSelect: ({ value }) => commands.find((command) => command.id === value)?.onSelect(),
  });
  const api = menu.connect(service, normalizeProps);

  return (
    <>
      {trigger ? (
        trigger(api.getTriggerProps())
      ) : (
        <Button {...api.getTriggerProps()}>
          {label}
          <Icon name="down" />
        </Button>
      )}
      <MenuPopup api={api} label={label} commands={commands} />
    </>
  );
}
