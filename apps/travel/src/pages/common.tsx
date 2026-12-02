import { Page, RouterLink, useBackAction } from "@nmnmcc/metro";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { PageBar } from "../bars.js";

type PageProps = ComponentProps<typeof Page>;

/** A Travel page: Back follows history and the router's Frame runs the page motion. */
export function TravelPage({
  title,
  documentTitle,
  children,
  ...props
}: Omit<PageProps, "back" | "animate" | "title"> & {
  title: ReactNode;
  documentTitle: string;
  children: ReactNode;
}): ReactElement {
  const back = useBackAction("Back");
  return (
    <Page {...props} title={title} appTitle="Travel" back={back} animate={false}>
      <title>{documentTitle === "Travel" ? "Travel" : `${documentTitle} – Travel`}</title>
      {children}
    </Page>
  );
}

/** Empty or missing content, with a way forward. */
export function EmptyState({ children }: { children: ReactNode }): ReactElement {
  return <div className="travel-empty">{children}</div>;
}

export function NotFoundPage(): ReactElement {
  return (
    <TravelPage title="Not found" documentTitle="Not found">
      <EmptyState>
        <p>This page isn&apos;t available. The destination may have been removed from the guide.</p>
        <RouterLink to="/destinations">Browse destinations</RouterLink>
      </EmptyState>
      <PageBar />
    </TravelPage>
  );
}

/** A text field's value from submitted form data. */
export function field(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
}
