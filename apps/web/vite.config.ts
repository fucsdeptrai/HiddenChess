import { defineConfig, type ProxyOptions } from "vite";

const api = "http://127.0.0.1:8787";
const proxy: ProxyOptions = {
  target: api,
  configure(server) {
    // Wrangler sees its own origin. Only translate same-origin local requests.
    function forwardOrigin(
      outgoing: { setHeader(name: string, value: string): void },
      request: { headers: { host?: string; origin?: string } },
    ) {
      const { host, origin } = request.headers;
      if (
        host &&
        /^(localhost|127\.0\.0\.1):\d+$/.test(host) &&
        origin === `http://${host}`
      )
        outgoing.setHeader("origin", api);
    }
    server.on("proxyReq", forwardOrigin);
    server.on("proxyReqWs", forwardOrigin);
  },
};

export default defineConfig({
  server: {
    proxy: {
      "/api/": proxy,
      "/ws/": { ...proxy, ws: true },
    },
  },
});
