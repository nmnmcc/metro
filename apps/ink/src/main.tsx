import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./app.js";

import "@nmnmcc/metro/styles.css";
import "../../shared/demo.css";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Paint requires a root element.");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
