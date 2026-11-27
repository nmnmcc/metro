import type { ReactElement } from "react";

/** Render prop that receives the Zag trigger props and returns the trigger element. */
export type Trigger<Props> = (props: Props) => ReactElement;
