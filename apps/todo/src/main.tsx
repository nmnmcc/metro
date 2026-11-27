import { MetroProvider } from "@nmnmcc/metro-core";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Todo } from "./todo.js";
import "@nmnmcc/metro-core/styles.css";
import "@nmnmcc/metro-motion/styles.css";
import "@nmnmcc/metro-controls/styles.css";
import "@nmnmcc/metro-navigation/styles.css";
import "@nmnmcc/metro-overlays/styles.css";
import "@nmnmcc/metro-shell/styles.css";
import "./todo.css";

const root = document.getElementById("root");
if (root === null) throw new Error("Todo requires a root element.");

createRoot(root).render(
  <StrictMode>
    <MetroProvider theme="system" platform="auto">
      <Todo />
    </MetroProvider>
  </StrictMode>,
);
