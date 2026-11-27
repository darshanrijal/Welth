import { createAccountSchema } from "@repo/schemas";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { MoneyAccountType } from "../../generated/prisma/enums";
import { db } from "../../lib/db";
import { protectedProcedure, router } from "../trpc";

export const accountRouter = router({
  getAccounts: protectedProcedure.query(async ({ ctx }) => {
    const accounts = await db.moneyAccount.findMany({
      where: {
        userId: ctx.user.id,
      },
      orderBy: {
        createdAt: "asc",
      },
    });
    return accounts;
  }),

  createAccount: protectedProcedure
    .input(createAccountSchema)
    .mutation(async ({ ctx, input }) => {
      const balance = Number.parseFloat(input.balance.replace(/,/g, ""));

      return db.$transaction(async (tx) => {
        const accountCount = await tx.moneyAccount.count({
          where: { userId: ctx.user.id },
        });

        return tx.moneyAccount.create({
          data: {
            userId: ctx.user.id,
            name: input.name,
            type: input.type as MoneyAccountType,
            balance,
            // The first account a user creates becomes their default.
            isDefault: accountCount === 0,
          },
        });
      });
    }),

  setDefaultAccount: protectedProcedure
    .input(z.object({ accountId: z.cuid2("Select a valid account") }))
    .mutation(async ({ ctx, input }) => {
      return db.$transaction(async (tx) => {
        const target = await tx.moneyAccount.findUnique({
          where: { id: input.accountId },
          select: { userId: true },
        });

        if (!target || target.userId !== ctx.user.id) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Account not found",
          });
        }

        await tx.moneyAccount.updateMany({
          where: {
            userId: ctx.user.id,
            id: { not: input.accountId },
            isDefault: true,
          },
          data: { isDefault: false },
        });

        return tx.moneyAccount.update({
          where: { id: input.accountId },
          data: { isDefault: true },
        });
      });
    }),
});
