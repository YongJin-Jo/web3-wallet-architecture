const DEFAULT_CLIENT_PORT = 3000;
const DEFAULT_API_BASE_URL = "http://127.0.0.1:3001";

const PORT = Number(Bun.env.CLIENT_PORT ?? DEFAULT_CLIENT_PORT);
const API_BASE_URL = Bun.env.API_BASE_URL ?? DEFAULT_API_BASE_URL;

const routes = new Map<string, Response | (() => Response)>([
  [
    "/",
    () =>
      new Response(Bun.file(new URL("./static/index.html", import.meta.url)), {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
  ],
  [
    "/app.js",
    () =>
      new Response(Bun.file(new URL("./static/app.js", import.meta.url)), {
        headers: { "content-type": "application/javascript; charset=utf-8" },
      }),
  ],
  [
    "/styles.css",
    () =>
      new Response(Bun.file(new URL("./static/styles.css", import.meta.url)), {
        headers: { "content-type": "text/css; charset=utf-8" },
      }),
  ],
  [
    "/config.js",
    () =>
      new Response(`window.__API_BASE_URL__ = ${JSON.stringify(API_BASE_URL)};\n`, {
        headers: { "content-type": "application/javascript; charset=utf-8" },
      }),
  ],
]);

Bun.serve({
  port: PORT,
  fetch(request) {
    const url = new URL(request.url);
    const route = routes.get(url.pathname);

    if (!route) {
      return new Response("Not Found", { status: 404 });
    }

    return typeof route === "function" ? route() : route;
  },
});

console.log(`Client listening on http://127.0.0.1:${PORT}`);
console.log(`API base URL: ${API_BASE_URL}`);
