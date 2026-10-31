import { z } from "zod";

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
