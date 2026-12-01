import "@nmnmcc/metro-core/styles.css";
import "@nmnmcc/metro-motion/styles.css";
import "@nmnmcc/metro-controls/styles.css";
import "@nmnmcc/metro-overlays/styles.css";
import "@nmnmcc/metro-collections/styles.css";
import "@nmnmcc/metro-navigation/styles.css";
import "@nmnmcc/metro-shell/styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./app.js";

import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Reading List needs a root element.");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
