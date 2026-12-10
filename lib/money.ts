const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 });

/** 12500000 paise -> "₹1,25,000" */
export const formatPaise = (paise: number) =>
  rupees.format(paise / 100).replace(/\.(\d)$/, ".$10");

/**
 * "1,250.50" -> 125050. Used for rupees to paise and for percent to basis points (both are x100).
 * Works on the text, not on decimals, so there is never a rounding error.
 */
export function parseHundredths(text: string): number | null {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(text.replace(/[₹,%\s]/g, ""));
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : null;
}
