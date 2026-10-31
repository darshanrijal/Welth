import z from "zod";
import { db } from "../../lib/db";
import { protectedProcedure, router } from "../trpc";

export const budgetRouter = router({
  getBudget: protectedProcedure.query(async ({ ctx }) => {
    return db.budget.findUnique({
      where: {
        userId: ctx.user.id,
      },
    });
  }),
  upsertBudget: protectedProcedure
    .input(z.object({ amount: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const budget = await db.budget.upsert({
        where: {
          userId: ctx.user.id,
        },
        create: {
          amount: input.amount,
          userId: ctx.user.id,
        },
        update: {
          amount: input.amount,
        },
      });

      return budget;
    }),
});
