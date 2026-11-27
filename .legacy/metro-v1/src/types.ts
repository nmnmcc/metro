import type { CSSProperties } from "react";

export type Direction = "ltr" | "rtl";

export type MetroStyle = CSSProperties & { [key: `--${string}`]: string | number | undefined };
