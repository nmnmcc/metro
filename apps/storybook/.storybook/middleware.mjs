/** @param {import("storybook/internal/types").ServerApp} app Storybook's dev server. */
export default function serveDemoIndexes(app) {
  app.use((request, _response, next) => {
    // Storybook serves named files. Add the index filename for demo page URLs.
    request.url = request.url?.replace(/^(\/demos\/[a-z]+\/(?:posts\/[a-z0-9-]+\/)?)(?=\?|$)/u, "$1index.html");
    return next();
  });
}
