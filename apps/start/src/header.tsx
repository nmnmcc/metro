import { Icon, Menu, MenuItem, MenuSeparator, useCharms, useToasts } from "@nmnmcc/metro";
import type { PopoverTriggerProps } from "@nmnmcc/metro";
import type { ReactElement } from "react";

import { accountPicture } from "./art.js";
import { Glyph } from "./glyphs.js";

export const user = { first: "Robin", last: "Calloway" } as const;

function accountTrigger(props: PopoverTriggerProps): ReactElement {
  return (
    <button
      {...props}
      type="button"
      className="start-account metro-target"
      aria-label={`${user.first} ${user.last}`}
      title={`${user.first} ${user.last}`}
    >
      <span className="start-account-name">
        <span className="start-account-first">{user.first}</span>{" "}
        <span className="start-account-last">{user.last}</span>
      </span>
      <img className="start-account-picture" src={accountPicture} alt="" draggable={false} />
    </button>
  );
}

function powerTrigger(props: PopoverTriggerProps): ReactElement {
  return (
    <button {...props} type="button" className="start-header-button metro-target" aria-label="Power" title="Power">
      <Glyph name="power" />
    </button>
  );
}

/** Start's top-end corner: the account, Power and Search. */
export function StartHeader(): ReactElement {
  const toasts = useToasts();
  const charms = useCharms();
  const demo = (title: string, body: string) => (): void => {
    toasts.show({ title, body });
  };
  return (
    <div className="start-header" data-start-enter="">
      <Menu placement="bottom" trigger={accountTrigger}>
        <MenuItem onClick={demo("Account picture", "Pictures come from the demo, so this one stays.")}>
          Change account picture
        </MenuItem>
        <MenuItem onClick={demo("Lock", "This demo has no lock screen.")}>Lock</MenuItem>
        <MenuItem onClick={demo("Sign out", "You stay signed in to this demo.")}>Sign out</MenuItem>
      </Menu>
      <Menu placement="bottom" trigger={powerTrigger}>
        <MenuItem onClick={demo("Sleep", "This is a demo, so your PC stays awake.")}>Sleep</MenuItem>
        <MenuItem onClick={demo("Shut down", "This is a demo, so your PC stays on.")}>Shut down</MenuItem>
        <MenuSeparator />
        <MenuItem onClick={demo("Restart", "This is a demo, so nothing restarts.")}>Restart</MenuItem>
      </Menu>
      <button
        type="button"
        className="start-header-button metro-target"
        aria-label="Search"
        title="Search"
        onClick={(event) => charms.invoke("search", event.currentTarget)}
      >
        <Icon name="search" />
      </button>
    </div>
  );
}
