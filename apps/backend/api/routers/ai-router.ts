import { z } from "zod";
import {
  extractTransactionFromReceipt,
  extractTransactionFromVoice,
} from "../../lib/ai";
import { publicProcedure, router } from "../trpc";

const receiptInput = z.object({
  base64Image: z.string().min(1).max(12_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

const voiceInput = z.object({
  base64Audio: z.string().min(1).max(20_000_000),
  mimeType: z.enum([
    "audio/mp3",
    "audio/mpeg",
    "audio/wav",
    "audio/webm",
    "audio/mp4",
    "audio/m4a",
    "audio/aac",
    "audio/ogg",
    "audio/flac",
  ]),
});

export const transactionAIRouter = router({
  extractFromReceipt: publicProcedure
    .input(receiptInput)
    .mutation(async ({ input }) => {
      return extractTransactionFromReceipt(input.base64Image, input.mimeType);
    }),

  extractFromVoice: publicProcedure
    .input(voiceInput)
    .mutation(async ({ input }) => {
      return extractTransactionFromVoice(input.base64Audio, input.mimeType);
    }),
});
