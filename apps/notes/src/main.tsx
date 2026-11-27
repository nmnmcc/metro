import "@nmnmcc/metro-core/styles.css";
import "@nmnmcc/metro-motion/styles.css";
import "@nmnmcc/metro-controls/styles.css";
import "@nmnmcc/metro-overlays/styles.css";
import "@nmnmcc/metro-navigation/styles.css";
import "@nmnmcc/metro-shell/styles.css";
import { MetroProvider } from "@nmnmcc/metro-core";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app.js";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Notes requires a root element.");

createRoot(root).render(
  <StrictMode>
    <MetroProvider accent="teal" theme="system" platform="auto">
      <App />
    </MetroProvider>
  </StrictMode>,
);
