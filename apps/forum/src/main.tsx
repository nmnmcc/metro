import { MetroProvider } from "@nmnmcc/metro-core";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";

import { router } from "./router.js";
import { useMail } from "./store.js";

import "@nmnmcc/metro-core/styles.css";
import "@nmnmcc/metro-motion/styles.css";
import "@nmnmcc/metro-controls/styles.css";
import "@nmnmcc/metro-overlays/styles.css";
import "@nmnmcc/metro-collections/styles.css";
import "@nmnmcc/metro-navigation/styles.css";
import "@nmnmcc/metro-shell/styles.css";
import "@nmnmcc/metro-router/styles.css";
import "../../shared/demo.css";
import "./mail.css";

function MailApp(): ReactElement {
  const { theme } = useMail().settings;
  return (
    <MetroProvider accent="#0072c6" theme={theme} platform="auto" className="mail-provider">
      <RouterProvider router={router} />
    </MetroProvider>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Mail requires a root element.");

createRoot(root).render(
  <StrictMode>
    <MailApp />
  </StrictMode>,
);
