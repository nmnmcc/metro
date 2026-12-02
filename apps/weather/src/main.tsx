import "@nmnmcc/metro/styles.css";
import "../../shared/demo.css";
import { readTileLaunch } from "@nmnmcc/metro";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./app.js";
import { cityById } from "./cities.js";
import { routeHref } from "./routes.js";

const url = new URL(location.href);
const launch = readTileLaunch(url);
const city = launch && cityById(launch.arguments);
if (launch && city && launch.id === `weather-${city.id}`) {
  url.searchParams.delete("metro-tile");
  url.searchParams.delete("metro-arguments");
  url.hash = routeHref({ name: "place", id: city.id });
  history.replaceState(history.state, "", url);
}

const root = document.getElementById("root");
if (!root) throw new Error("Weather requires a root element.");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
