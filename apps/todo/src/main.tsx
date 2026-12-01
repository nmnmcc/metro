import { MetroProvider } from "@nmnmcc/metro-core";
import { CharmsBar, ShellProvider } from "@nmnmcc/metro-shell";
import { StrictMode } from "react";
import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";

import { CalendarApp } from "./calendar-app.js";
import { useCalendarStore } from "./store.js";

import "@nmnmcc/metro-core/styles.css";
import "@nmnmcc/metro-motion/styles.css";
import "@nmnmcc/metro-controls/styles.css";
import "@nmnmcc/metro-navigation/styles.css";
import "@nmnmcc/metro-overlays/styles.css";
import "@nmnmcc/metro-shell/styles.css";
import "../../shared/demo.css";
import "./calendar.css";

const root = document.getElementById("root");
if (root === null) throw new Error("Calendar requires a root element.");

function Root(): ReactElement {
  const store = useCalendarStore();
  return (
    <MetroProvider theme={store.data.preferences.theme} accent="#6b2fa0" platform="auto">
      <ShellProvider appName="Calendar">
        <CalendarApp store={store} />
        <CharmsBar />
      </ShellProvider>
    </MetroProvider>
  );
}

createRoot(root).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
