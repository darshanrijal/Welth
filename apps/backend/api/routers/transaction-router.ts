import { TRPCError } from "@trpc/server";
import z from "zod";
import { TransactionType } from "../../generated/prisma/enums";
import { db } from "../../lib/db";
import { transactionFilter } from "../../schemas/transaction";
import { protectedProcedure, router } from "../trpc";

export const transactionRouter = router({
  getTransactions: protectedProcedure
    .input(transactionFilter)
    .query(async ({ input, ctx }) => {
      const { type, accountId } = input;
      const transctions = await db.transaction.findMany({
        where: {
          userId: ctx.user.id,
          moneyAccountId: accountId ? accountId : undefined,
          type: type ? type : undefined,
        },
        orderBy: {
          date: "desc",
        },
      });

      return transctions;
    }),
  deleteTransaction: protectedProcedure
    .input(
      z.object({
        transactionId: z.cuid2(),
        accountId: z.cuid2(),
        amount: z.number(),
        type: z.enum(TransactionType),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.user.id;
      const { accountId, amount, transactionId, type } = input;

      await db.$transaction(async (tx) => {
        const transaction = await tx.transaction.delete({
          where: {
            userId,
            id: transactionId,
          },
        });

        const account = await tx.moneyAccount.findUnique({
          where: {
            id: accountId,
            userId,
          },
        });
        if (!account) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "No account found",
          });
        }

        const delta = transaction.type === "INCOME" ? -amount : amount;
        await tx.moneyAccount.update({
          where: {
            id: account.id,
          },
          data: {
            balance: account.balance + delta,
          },
        });
      });
    }),
});
