import "@nmnmcc/metro/styles.css";
import "../../shared/demo.css";
import "./paper.css";
import "./reader.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./app.js";

const root = document.getElementById("root");
if (!root) throw new Error("Reader requires a root element.");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
