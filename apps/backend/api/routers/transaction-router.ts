import { createTransactionSchema } from "@repo/schemas";
import { TRPCError } from "@trpc/server";
import z from "zod";
import {
  TransactionMethod,
  TransactionType,
} from "../../generated/prisma/enums";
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
      const { transactionId } = input;

      await db.$transaction(async (tx) => {
        const transaction = await tx.transaction.delete({
          where: {
            userId,
            id: transactionId,
          },
        });

        const account = await tx.moneyAccount.findUnique({
          where: {
            id: transaction.moneyAccountId,
            userId,
          },
        });
        if (!account) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "No account found",
          });
        }

        const delta =
          transaction.type === "INCOME"
            ? -transaction.amount
            : transaction.amount;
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
  createTransaction: protectedProcedure
    .input(
      createTransactionSchema.extend({
        inputMethod: z.enum(TransactionMethod),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const userId = ctx.user.id;
      const {
        accountId,
        amount,
        category,
        date,
        type,
        description,
        inputMethod,
      } = input;
      const acc = await db.moneyAccount.findUnique({
        where: { id: accountId, userId },
      });
      if (!acc) {
        throw new TRPCError({ message: "No account found", code: "NOT_FOUND" });
      }

      const delta = type === "INCOME" ? +amount : -amount;

      const [_, newTransaction] = await db.$transaction([
        db.moneyAccount.update({
          where: {
            id: acc.id,
          },
          data: {
            balance: acc.balance + delta,
          },
        }),
        db.transaction.create({
          data: {
            amount: Number(amount),
            category,
            inputMethod,
            type,
            description,
            date,
            userId,
            moneyAccountId: acc.id,
          },
        }),
      ]);

      return newTransaction;
    }),
});
