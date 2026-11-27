import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { answerFinancialQuestion } from "../../lib/assistant";
import { protectedProcedure, router } from "../trpc";

const chatInput = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(4_000),
      }),
    )
    .min(1)
    .max(20),
});

export const assistantRouter = router({
  chat: protectedProcedure
    .input(chatInput)
    .mutation(async ({ ctx, input }) => {
      if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message:
            "The assistant is not configured yet. Add GOOGLE_GENERATIVE_AI_API_KEY to the backend .env file.",
        });
      }

      try {
        return await answerFinancialQuestion({
          userId: ctx.user.id,
          currency: ctx.user.currency || "NPR",
          messages: input.messages,
        });
      } catch (error) {
        console.error("[assistant] chat failed:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message:
            "The assistant couldn't answer right now. Please try again in a moment.",
        });
      }
    }),
});
