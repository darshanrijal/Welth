import type { inferRouterOutputs } from "@trpc/server";
import type z from "zod";
import type { transactionFilter } from "../schemas/transaction";
import { accountRouter } from "./routers/account-router";
import { transactionAIRouter } from "./routers/ai-router";
import { assistantRouter } from "./routers/assistant-router";
import { budgetRouter } from "./routers/budget-router";
import { onboardingRouter } from "./routers/onboarding";
import { transactionRouter } from "./routers/transaction-router";
import { createCallerFactory, publicProcedure, router } from "./trpc";

export const appRouter = router({
  health: publicProcedure.query(() => ({ status: "OK" })),
  onboarding: onboardingRouter,
  account: accountRouter,
  budget: budgetRouter,
  transactions: transactionRouter,
  ai: transactionAIRouter,
  assistant: assistantRouter,
});

export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);
export type TransactionFilters = z.infer<typeof transactionFilter>;

export type Transaction = inferRouterOutputs<
  typeof appRouter
>["transactions"]["getTransactions"][number];
export type Account = inferRouterOutputs<
  typeof appRouter
>["account"]["getAccounts"][number];
export type ExtractedTransaction = inferRouterOutputs<
  typeof appRouter
>["ai"]["extractFromReceipt"];
