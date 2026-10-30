import { fetchRequestHandler } from "@trpc/server/adapters/fetch";

import { appRouter } from "./api/root";
import { createTRPCContext } from "./api/trpc";
import { auth } from "./lib/auth";

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),

  async fetch(req) {
    const url = new URL(req.url);
    const { pathname } = url;

    // Health check
    if (pathname === "/" && req.method === "GET") {
      return Response.json({
        name: "welth-api",
        status: "ok",
      });
    }

    if (pathname === "/api/auth" || pathname.startsWith("/api/auth/")) {
      const expoOrigin = req.headers.get("expo-origin");

      // Handle Expo Go's custom origin
      if (!req.headers.get("origin") && expoOrigin) {
        req.headers.set("origin", expoOrigin);
      }

      return auth.handler(req);
    }

    if (pathname.startsWith("/trpc/") && pathname.length > "/trpc/".length) {
      return fetchRequestHandler({
        endpoint: "/trpc",
        req,
        router: appRouter,

        createContext: () =>
          createTRPCContext({
            headers: req.headers,
          }),

        onError:
          process.env.NODE_ENV === "development"
            ? ({ path, error }) => {
                console.error(
                  `❌ tRPC failed on ${path ?? "<no-path>"}:`,
                  error.message,
                );
              }
            : undefined,
      });
    }

    return Response.json(
      {
        error: "Not Found",
        path: pathname,
      },
      { status: 404 },
    );
  },
});

console.log(`🚀 API running at http://localhost:${server.port}`);
