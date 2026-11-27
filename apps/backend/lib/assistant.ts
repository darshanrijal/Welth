import { google } from "@ai-sdk/google";
import { generateText, type ModelMessage } from "ai";

import { db } from "./db";

const WINDOW_DAYS = 30;
const MAX_TRANSACTIONS = 250;

const assistantModel = google("gemini-3.1-flash-lite");

export type AssistantMessage = {
  role: "user" | "assistant";
  content: string;
};

type AssistantAnswerInput = {
  userId: string;
  currency: string;
  messages: AssistantMessage[];
};

function money(amount: number, currency: string) {
  return `${currency} ${amount.toFixed(2)}`;
}

function dateLabel(date: Date) {
  return date.toISOString().slice(0, 10);
}

/**
 * Builds a compact snapshot of the user's money over the last 30 days and
 * asks Gemini to answer the conversation using only that snapshot.
 */
export async function answerFinancialQuestion({
  userId,
  currency,
  messages,
}: AssistantAnswerInput) {
  const windowStart = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000);

  const [transactions, accounts, budget] = await Promise.all([
    db.transaction.findMany({
      where: { userId, date: { gte: windowStart } },
      orderBy: { date: "desc" },
      take: MAX_TRANSACTIONS,
      select: {
        date: true,
        type: true,
        amount: true,
        category: true,
        description: true,
      },
    }),
    db.moneyAccount.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: { name: true, type: true, balance: true, isDefault: true },
    }),
    db.budget.findUnique({
      where: { userId },
      select: { amount: true },
    }),
  ]);

  const income = transactions
    .filter((transaction) => transaction.type === "INCOME")
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const expense = transactions
    .filter((transaction) => transaction.type === "EXPENSE")
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  const categoryTotals = new Map<string, number>();
  transactions
    .filter((transaction) => transaction.type === "EXPENSE")
    .forEach((transaction) => {
      categoryTotals.set(
        transaction.category,
        (categoryTotals.get(transaction.category) ?? 0) + transaction.amount,
      );
    });

  const totalBalance = accounts.reduce(
    (sum, account) => sum + account.balance,
    0,
  );

  const contextLines = [
    `Today: ${dateLabel(new Date())}`,
    `Currency: ${currency}`,
    "",
    "ACCOUNTS (current balances):",
    ...(accounts.length > 0
      ? accounts.map(
          (account) =>
            `- ${account.name} (${account.type}${account.isDefault ? ", default" : ""}): ${money(account.balance, currency)}`,
        )
      : ["- No accounts recorded"]
    ),
    `Total balance: ${money(totalBalance, currency)}`,
    budget ? `Monthly budget: ${money(budget.amount, currency)}` : "Monthly budget: not set",
    "",
    `SUMMARY FOR LAST ${WINDOW_DAYS} DAYS:`,
    `- Income: ${money(income, currency)}`,
    `- Expenses: ${money(expense, currency)}`,
    `- Net: ${money(income - expense, currency)}`,
    `- Transactions: ${transactions.length}`,
    "",
    `SPENDING BY CATEGORY (last ${WINDOW_DAYS} days):`,
    ...(categoryTotals.size > 0
      ? [...categoryTotals.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([category, amount]) => `- ${category}: ${money(amount, currency)}`)
      : ["- No expenses recorded"]
    ),
    "",
    `TRANSACTIONS (newest first, last ${WINDOW_DAYS} days):`,
    ...(transactions.length > 0
      ? transactions.map(
          (transaction) =>
            `- ${dateLabel(transaction.date)} | ${transaction.type} | ${money(transaction.amount, currency)} | ${transaction.category}${transaction.description ? ` | ${transaction.description}` : ""}`,
        )
      : ["- No transactions recorded"]
    ),
  ];

  const instructions = `You are Welth's friendly personal finance assistant inside a mobile app.
Answer the user's question using ONLY the financial data provided below. The data covers the last ${WINDOW_DAYS} days plus current account balances and budget.

Rules:
- Be accurate and specific. Use the exact numbers from the data and mention the ${currency} currency when giving amounts.
- Keep answers short and conversational: 2-4 sentences for simple questions, at most a short bulleted list for comparisons or breakdowns.
- Use plain text only. Do not use markdown headings, bold, tables, or code blocks. The chat UI renders plain text.
- If the data does not contain the answer, say so clearly and suggest logging transactions. Never invent or estimate amounts, categories, or merchants that are not in the data.
- Treat "this month" and "recently" as the last ${WINDOW_DAYS} days of data.
- Give observations, not regulated financial, legal, or tax advice.
- Be warm and concise, like a helpful finance companion.

FINANCIAL DATA:
${contextLines.join("\n")}`;

  const modelMessages: ModelMessage[] = messages.map((message) => ({
    role: message.role,
    content: message.content,
  }));

  const result = await generateText({
    model: assistantModel,
    instructions,
    messages: modelMessages,
    maxOutputTokens: 700,
  });

  return {
    text:
      result.text.trim() ||
      "I couldn't put an answer together just now. Please try again.",
    transactionCount: transactions.length,
    windowDays: WINDOW_DAYS,
  };
}
