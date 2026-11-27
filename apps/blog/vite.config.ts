import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  appType: "mpa",
  server: { port: 5175 },
  plugins: [
    {
      name: "blog-dev-routes",
      configureServer(server) {
        server.middlewares.use((request, _response, next) => {
          if (/^\/posts\/[^/?#]+\/?(?:\?.*)?$/u.test(request.url ?? "")) request.url = "/index.html";
          next();
        });
      },
    },
  ],
  ssr: { noExternal: /^@nmnmcc\//u },
  build: {
    rolldownOptions: {
      onLog(level, log, handler) {
        if (log.code === "MODULE_LEVEL_DIRECTIVE" && log.message.includes('"use client"')) return;
        handler(level, log);
      },
    },
  },
});
