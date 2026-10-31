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
        isDefault: "desc",
      },
    });
    return accounts;
  }),
});
