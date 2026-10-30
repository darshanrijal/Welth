import { createCallerFactory, publicProcedure, router } from "./trpc";

export const appRouter = router({
  health: publicProcedure.query(() => ({ status: "OK" })),
});

export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);
