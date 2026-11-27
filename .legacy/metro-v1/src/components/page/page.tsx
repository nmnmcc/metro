import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";
import { classes } from "../../internal/classes.js";
import { IconButton } from "../icon-button/icon-button.js";

export interface PageProps extends Omit<ComponentPropsWithRef<"main">, "title"> {
  title: ReactNode;
  back?: { label: string; onBack: () => void };
  utilities?: ReactNode;
  axis?: "vertical" | "responsive";
  pageKey?: string;
}

export function Page({
  title,
  back,
  utilities,
  axis = "vertical",
  pageKey,
  children,
  className,
  ...props
}: PageProps): ReactElement {
  return (
    <main {...props} className={classes("metro-page", axis === "responsive" && "metro-page--responsive", className)}>
      <header className="metro-page-header">
        {back && (
          <IconButton
            className="metro-page-back"
            icon="back"
            label={back.label}
            title={back.label}
            onClick={back.onBack}
          />
        )}
        <h1 className="metro-text metro-text--page-title metro-page-title" tabIndex={-1} data-metro-page-heading="">
          {title}
        </h1>
        {utilities && <div className="metro-page-utilities">{utilities}</div>}
      </header>
      <div className="metro-page-content" key={pageKey} data-metro-page-content="">
        {children}
      </div>
    </main>
  );
}
