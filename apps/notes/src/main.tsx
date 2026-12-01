import "@nmnmcc/metro-core/styles.css";
import "@nmnmcc/metro-motion/styles.css";
import "@nmnmcc/metro-controls/styles.css";
import "@nmnmcc/metro-overlays/styles.css";
import "@nmnmcc/metro-navigation/styles.css";
import "@nmnmcc/metro-shell/styles.css";
import "../../shared/demo.css";
import { MetroProvider } from "@nmnmcc/metro-core";
import { CharmsBar, ShellProvider } from "@nmnmcc/metro-shell";
import { StrictMode, useState } from "react";
import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./app.js";
import { savedTheme } from "./model.js";

import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Notes requires a root element.");

function Root(): ReactElement {
  const [theme, setTheme] = useState(savedTheme);
  return (
    <MetroProvider accent="#80397b" theme={theme} platform="auto">
      <ShellProvider appName="Notes">
        <App onThemeChange={setTheme} />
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
