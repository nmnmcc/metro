import { Button, TextField } from "@nmnmcc/metro-controls";
import { Icon } from "@nmnmcc/metro-core";
import { Flyout, Menu, MenuItem } from "@nmnmcc/metro-overlays";
import { AppBar, AppBarButton } from "@nmnmcc/metro-shell";
import { useState } from "react";
import type { ReactElement, ReactNode, RefObject } from "react";

import type { Message } from "./model.js";

function PinFlyout({ name, pinned, onPin }: { name: string; pinned: boolean; onPin: () => void }): ReactElement {
  const [tileName, setTileName] = useState(name);
  const [open, setOpen] = useState(false);
  return (
    <Flyout
      title={pinned ? "Unpin from Start" : "Pin to Start"}
      placement="top"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <AppBarButton keepOpen label={pinned ? "Unpin from Start" : "Pin to Start"} icon={pinned ? "unpin" : "pin"} />
      }
    >
      <div className="mail-pin">
        <div className="mail-pin-tile" aria-hidden="true">
          <Icon name="mark-read" className="mail-pin-glyph" />
          <span className="mail-pin-name">{tileName}</span>
        </div>
        {!pinned && <TextField label="Tile name" value={tileName} onValueChange={setTileName} maxLength={40} />}
        <Button
          variant="accent"
          onClick={() => {
            onPin();
            setOpen(false);
          }}
        >
          {pinned ? "Unpin from Start" : "Pin to Start"}
        </Button>
      </div>
    </Flyout>
  );
}

export interface MailBarProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly canvasRef: RefObject<HTMLElement | null>;
  readonly sticky: boolean;
  readonly status: string | undefined;
  /** Selection commands are left out where there is no list (the narrow folder pane). */
  readonly showSelection: boolean;
  readonly list: readonly Message[];
  readonly targets: readonly Message[];
  readonly inJunk: boolean;
  readonly pinName: string;
  readonly pinned: boolean;
  readonly syncing: boolean;
  readonly onPin: () => void;
  readonly onSync: () => void;
  readonly onSelectAll: (() => void) | undefined;
  readonly onClearSelection: (() => void) | undefined;
  readonly onMove: () => void;
  readonly onDelete: (ids: readonly string[]) => void;
  readonly onJunk: () => void;
  readonly onMarkRead: (read: boolean) => void;
  readonly onFlag: (flagged: boolean) => void;
}

function ids(messages: readonly Message[]): string[] {
  return messages.map(({ id }) => id);
}

/** The bottom app bar: selection commands at the start edge, Pin to Start and Sync at the end edge. */
export function MailBar(props: MailBarProps): ReactElement {
  const { list, targets } = props;
  const allRead = targets.length > 0 && targets.every((message) => message.read);
  const allFlagged = targets.length > 0 && targets.every((message) => message.flagged);
  const sender = targets[0]?.from;
  const fromSender = sender ? list.filter((message) => message.from.address === sender.address) : [];

  const selection: ReactNode[] = [];
  if (props.onSelectAll)
    selection.push(
      <AppBarButton
        key="select-all"
        label="Select all"
        icon="select"
        keepOpen
        disabled={list.length === 0}
        onClick={props.onSelectAll}
      />,
    );
  if (props.onClearSelection)
    selection.push(
      <AppBarButton key="clear" label="Clear selection" icon="close" onClick={props.onClearSelection} />,
      <AppBarButton key="delete" label="Delete" icon="delete" onClick={() => props.onDelete(ids(targets))} />,
    );
  if (targets.length > 0) {
    selection.push(<AppBarButton key="move" label="Move" icon="move" onClick={props.onMove} />);
    if (sender && fromSender.length > 0) {
      selection.push(
        <Menu key="sweep" placement="top" trigger={<AppBarButton keepOpen label="Sweep" icon="sweep" />}>
          <MenuItem onClick={() => props.onDelete(ids(fromSender))}>Delete all from {sender.name}</MenuItem>
          <MenuItem disabled={fromSender.length < 2} onClick={() => props.onDelete(ids(fromSender.slice(1)))}>
            Delete all from {sender.name} except the latest
          </MenuItem>
          <MenuItem
            onClick={() =>
              props.onDelete(ids(fromSender.filter(({ date }) => Date.now() - Date.parse(date) > 10 * 86_400_000)))
            }
          >
            Delete messages from {sender.name} older than 10 days
          </MenuItem>
        </Menu>,
      );
    }
    selection.push(
      <AppBarButton key="junk" label={props.inJunk ? "Not junk" : "Junk"} icon="junk" onClick={props.onJunk} />,
      <AppBarButton
        key="read"
        label={allRead ? "Mark unread" : "Mark read"}
        icon={allRead ? "mark-unread" : "mark-read"}
        keepOpen
        onClick={() => props.onMarkRead(!allRead)}
      />,
      <AppBarButton
        key="flag"
        label={allFlagged ? "Clear flag" : "Flag"}
        icon="flag"
        keepOpen
        onClick={() => props.onFlag(!allFlagged)}
      />,
    );
  }

  return (
    <AppBar
      label="Mail commands"
      triggerLabel="Show commands"
      triggerPlacement="corner"
      moreLabel="More"
      open={props.open}
      onOpenChange={props.onOpenChange}
      canvasRef={props.canvasRef}
      sticky={props.sticky}
      start={props.showSelection ? selection : undefined}
      status={props.status}
    >
      <PinFlyout key={props.pinName} name={props.pinName} pinned={props.pinned} onPin={props.onPin} />
      <AppBarButton label="Sync" icon="sync" disabled={props.syncing} onClick={props.onSync} />
    </AppBar>
  );
}
