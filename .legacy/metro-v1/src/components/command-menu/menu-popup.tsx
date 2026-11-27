import type * as menu from "@zag-js/menu";
import type { PropTypes } from "@zag-js/react";
import type { ReactElement } from "react";
import { MetroPortal } from "../../internal/portal.js";
import type { IconName } from "../icon/icon.js";
import { Icon } from "../icon/icon.js";

export interface MenuCommand {
  id: string;
  label: string;
  icon?: IconName;
  disabled?: boolean;
  onSelect: () => void;
}

interface MenuPopupProps {
  api: menu.Api<PropTypes>;
  label: string;
  commands: readonly MenuCommand[];
}

export function MenuPopup({ api, label, commands }: MenuPopupProps): ReactElement {
  return (
    <MetroPortal>
      <div {...api.getPositionerProps()} className="metro-positioner">
        <div
          {...api.getContentProps()}
          aria-label={label}
          inert={!api.open}
          className="metro-overlay metro-popup metro-menu"
        >
          {commands.map((command) => (
            <div
              {...api.getItemProps({ value: command.id, valueText: command.label, disabled: command.disabled })}
              key={command.id}
              className="metro-target metro-menu-item"
            >
              {command.icon && <Icon name={command.icon} />}
              <span>{command.label}</span>
            </div>
          ))}
        </div>
      </div>
    </MetroPortal>
  );
}
