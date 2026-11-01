import { google } from "@ai-sdk/google";
import { CATEGORY_KEYS_EXPENSE, CATEGORY_KEYS_INCOME } from "@repo/constants";
import { generateText, Output } from "ai";
import { Buffer } from "node:buffer";

const model = google("gemini-3.1-flash-lite");

import { z } from "zod";

export const extractedTransactionSchema = z.object({
  type: z.enum(["EXPENSE", "INCOME"]).nullable(),

  amount: z.number().nullable(),

  category: z
    .enum([...CATEGORY_KEYS_EXPENSE, ...CATEGORY_KEYS_INCOME])
    .nullable(),

  description: z.string().nullable(),

  date: z.string().nullable(),

  transcript: z.string().nullable(),
});

const output = Output.object({
  schema: extractedTransactionSchema,
});

async function extractTransaction(
  prompt: string,
  base64Data: string,
  mimeType: string,
) {
  const { output: result } = await generateText({
    model,
    output,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: prompt,
          },
          {
            type: "file",
            data: Buffer.from(base64Data, "base64"),
            mediaType: mimeType,
          },
        ],
      },
    ],
  });

  return result;
}

export async function extractTransactionFromReceipt(
  base64Image: string,
  mimeType: string,
) {
  const prompt = `You are reading a receipt photo for a personal finance app.

Extract the following transaction details:

- type: Always "EXPENSE".
- amount: Final total paid, as a plain number.
- category: Exactly one of: ${CATEGORY_KEYS_EXPENSE.join(", ")}.
- description: Short label, ideally the merchant/store name.
- date: Receipt date in YYYY-MM-DD format, if visible.
- transcript: Always null.

If a field cannot be confidently determined, return null. Do not guess.`;

  return extractTransaction(prompt, base64Image, mimeType);
}

export async function extractTransactionFromVoice(
  base64Audio: string,
  mimeType: string,
) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const prompt = `You are transcribing a short voice note for a personal finance app.

The user is logging a transaction, for example:
"I spent 400 on groceries yesterday."
"Got 5000 rupees freelance payment today."

Today's date is ${today}.

Extract the following:

- type: "EXPENSE" or "INCOME", based on what the user said.
- amount: Amount mentioned, as a plain number.
- category: Exactly one of: ${CATEGORY_KEYS_EXPENSE.join(", ")}, ${CATEGORY_KEYS_INCOME.join(", ")}.
  Select from the expense list for EXPENSE and income list for INCOME.
- description: Short label summarizing what the transaction was for.
- date: YYYY-MM-DD. Resolve relative dates such as yesterday or Monday using today's date. Return null if no date is mentioned.
- transcript: Verbatim transcription of the audio.

If a field cannot be confidently determined, return null. Do not guess.`;

  return extractTransaction(prompt, base64Audio, mimeType);
}
