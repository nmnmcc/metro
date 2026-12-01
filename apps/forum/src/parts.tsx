import { Icon, classes } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import { useTilt } from "@nmnmcc/metro-motion";
import type { ComponentPropsWithRef, ReactElement } from "react";

import { initials } from "./format.js";
import type { Category, Person } from "./model.js";

/** A sender picture: people get their initials, services get the first letter of their name. */
export function Avatar({
  person,
  category = "person",
  size = "small",
}: {
  person: Person;
  category?: Category;
  size?: "small" | "large";
}): ReactElement {
  return (
    <span className="mail-avatar" data-size={size} data-category={category} aria-hidden="true">
      {category === "person" ? initials(person.name) : (person.name[0] ?? "")}
    </span>
  );
}

export interface RoundButtonProps extends Omit<ComponentPropsWithRef<"button">, "children" | "aria-label"> {
  label: string;
  icon: IconName;
  showLabel?: boolean;
}

/** A round command button for the canvas (New, Respond, Delete, Send), with the shared icon button styles. */
export function RoundButton({ label, icon, showLabel = false, className, ...props }: RoundButtonProps): ReactElement {
  const tilt = useTilt<HTMLButtonElement>();
  return (
    <button
      type="button"
      title={label}
      {...props}
      ref={props.ref ?? tilt}
      aria-label={label}
      className={classes("metro-target", "metro-icon-button", showLabel && "metro-icon-button--labeled", className)}
    >
      <span className="metro-icon-button-glyph">
        <Icon name={icon} />
      </span>
      {showLabel && <span className="metro-icon-button-label">{label}</span>}
    </button>
  );
}
