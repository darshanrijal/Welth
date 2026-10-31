import z from "zod";
import { TransactionType } from "../generated/prisma/enums";

export const transactionFilter = z.object({
  type: z.enum(TransactionType).nullish(),
  accountId: z.cuid2().nullish(),
});
export type TransactionFilters = z.infer<typeof transactionFilter>;
