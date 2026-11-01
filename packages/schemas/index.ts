import { z } from "zod";

import { type CategoryKey } from "@repo/constants";

export const currencyCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Z]{3}$/, "Please select a valid currency");

export const onboardingSchema = z.object({
  startingBalance: z
    .string()
    .trim()
    .min(1, "Please enter a starting balance")
    .refine(
      (v) => {
        const normalized = v.replace(/,/g, "");
        if (!/^\d+(\.\d+)?$/.test(normalized)) {
          return false;
        }
        const parsed = Number.parseFloat(normalized);
        return Number.isFinite(parsed) && parsed > 0;
      },
      { error: "Please enter a valid starting balance" },
    ),
  currency: currencyCodeSchema,
});

export type OnboardingValues = z.infer<typeof onboardingSchema>;

export const createTransactionSchema = z.object({
  type: z.enum(["EXPENSE", "INCOME"]),
  amount: z
    .string()
    .trim()
    .min(1, "Enter an amount")
    .refine(
      (v) => {
        const normalized = v.replace(/,/g, "");
        if (!/^\d+(\.\d+)?$/.test(normalized)) {
          return false;
        }
        const parsed = Number.parseFloat(normalized);
        return Number.isFinite(parsed) && parsed > 0;
      },
      { error: "Please enter a valid amount" },
    ),
  category: z.custom<CategoryKey>((v) => typeof v === "string"),
  accountId: z.cuid2("Select a valid account"),
  description: z.string().optional(),
  date: z.date(),
});
export type CreateTransactionValues = z.infer<typeof createTransactionSchema>;
