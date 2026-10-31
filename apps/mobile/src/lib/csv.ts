import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

export type CsvCell = string | number;

// Stops spreadsheet apps from treating text like "=SUM(A1)" as a formula.
const FORMULA_START = /^[=+\-@\t\r]/;

function escapeCell(value: CsvCell): string {
  let s = String(value);
  if (typeof value === "string" && FORMULA_START.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: CsvCell[][]): string {
  return [header, ...rows]
    .map((row) => row.map(escapeCell).join(","))
    .join("\r\n");
}

/** Writes the CSV to the cache directory and opens the system share sheet. */
export async function shareCsv(filename: string, csv: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing is not available on this device.");
  }

  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  file.write(`﻿${csv}`); // BOM so Excel reads UTF-8 (emoji, accents) correctly
  await Sharing.shareAsync(file.uri, {
    mimeType: "text/csv",
    UTI: "public.comma-separated-values-text",
    dialogTitle: "Export transactions",
  });
}
