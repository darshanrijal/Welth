import { createTRPCContext } from "@trpc/tanstack-react-query";

import type { AppRouter } from "@repo/server/router";

export const { TRPCProvider, useTRPC, useTRPCClient } =
  createTRPCContext<AppRouter>();
