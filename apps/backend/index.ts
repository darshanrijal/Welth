import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "./api/root";
import { createTRPCContext } from "./api/trpc";

const server = Bun.serve({
  hostname: "0.0.0.0",
  port: Number(process.env.PORT ?? 8000),

  async fetch(req) {
    const url = new URL(req.url);

    if (!url.pathname.startsWith("/trpc")) {
      return new Response("Not Found", {
        status: 404,
      });
    }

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
  },
});

console.log(`🚀 API running at ${server.url}`);
