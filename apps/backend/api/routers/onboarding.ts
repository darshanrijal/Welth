import { onboardingSchema } from "@repo/schemas";
import { TRPCError } from "@trpc/server";

import { MoneyAccountType } from "../../generated/prisma/enums";
import { db } from "../../lib/db";
import { protectedProcedure, router } from "../trpc";

export const onboardingRouter = router({
  complete: protectedProcedure
    .input(onboardingSchema)
    .mutation(async ({ ctx, input }) => {
      const startingBalance = Number.parseFloat(
        input.startingBalance.replace(/,/g, ""),
      );

      return db.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: ctx.user.id },
          select: { isOnboardingComplete: true },
        });

        if (!user) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "User not found",
          });
        }

        if (user.isOnboardingComplete) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Onboarding has already been completed",
          });
        }

        await tx.user.update({
          where: { id: ctx.user.id },
          data: {
            currency: input.currency,
            isOnboardingComplete: true,
          },
        });

        const moneyAccount = await tx.moneyAccount.create({
          data: {
            userId: ctx.user.id,
            name: "Cash",
            type: MoneyAccountType.CASH,
            balance: startingBalance,
            isDefault: true,
          },
        });

        return {
          success: true,
          moneyAccountId: moneyAccount.id,
        };
      });
    }),
});
