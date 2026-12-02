/** @param {import("storybook/internal/types").ServerApp} app Storybook's dev server. */
export default function serveDemoIndexes(app) {
  app.use((request, response, next) => {
    const match = /^(\/demos\/[a-z0-9-]+)(\/?)(\?.*)?$/u.exec(request.url ?? "");
    if (!match || (request.method !== "GET" && request.method !== "HEAD")) return next();

    const [, demo, slash, search = ""] = match;
    if (!slash) {
      // Relative app assets and sibling app links resolve against the demo directory.
      response.writeHead(308, { Location: `${demo}/${search}` });
      response.end();
      return;
    }

    // Storybook serves named static files, so resolve the directory index here.
    request.url = `${demo}/index.html${search}`;
    return next();
  });
}
