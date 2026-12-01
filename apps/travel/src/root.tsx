import { createRootRoute } from "@tanstack/react-router";

import { NotFoundPage } from "./pages/common.js";
import { Shell } from "./shell.js";

export const rootRoute = createRootRoute({ component: Shell, notFoundComponent: NotFoundPage });
