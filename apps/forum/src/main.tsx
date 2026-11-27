import { MetroProvider } from "@nmnmcc/metro-core";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { router } from "./forum.js";
import "@nmnmcc/metro-core/styles.css";
import "@nmnmcc/metro-motion/styles.css";
import "@nmnmcc/metro-controls/styles.css";
import "@nmnmcc/metro-navigation/styles.css";
import "@nmnmcc/metro-router/styles.css";
import "./forum.css";

const root = document.getElementById("root");
if (!root) throw new Error("Commons requires a root element.");

createRoot(root).render(
  <StrictMode>
    <MetroProvider accent="#5c366d" theme="system" platform="auto">
      <RouterProvider router={router} />
    </MetroProvider>
  </StrictMode>,
);
