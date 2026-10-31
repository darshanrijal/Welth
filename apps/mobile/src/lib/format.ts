const currencyFormatters = new Map<string, Intl.NumberFormat>();

/**
 * Formats an amount with the user's currency. Falls back to a plain
 * `CODE 0.00` string if the runtime does not recognise the currency code.
 */
export function formatMoney(amount: number, currency: string) {
  let formatter = currencyFormatters.get(currency);

  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      });
      currencyFormatters.set(currency, formatter);
    } catch {
      return `${currency} ${amount.toFixed(2)}`;
    }
  }

  return formatter.format(amount);
}
