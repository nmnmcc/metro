import "@nmnmcc/metro/styles.css";
import "../../shared/demo.css";
import "./travel.css";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { router } from "./router.js";

const root = document.getElementById("root");
if (!root) throw new Error("Travel requires a root element.");

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
