import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";
import { classes } from "../../internal/classes.js";
import { Text } from "../text/text.js";

export interface HubSectionProps extends ComponentPropsWithRef<"section"> {
  label: ReactNode;
  headingAction?: ReactNode;
  viewAll?: ReactNode;
}

export function HubSection({
  label,
  headingAction,
  viewAll,
  className,
  children,
  ...props
}: HubSectionProps): ReactElement {
  return (
    <section {...props} className={classes("metro-hub-section", className)}>
      <header className="metro-section-header">
        <Text as="h2" roleStyle="section-title">
          {headingAction ?? label}
        </Text>
        {viewAll}
      </header>
      {children}
    </section>
  );
}
