/** Accepts "98765 43210", "098765 43210" or "+91 98765 43210". Returns "+919876543210". */
export function toE164(input: string): string | null {
  const digits = input.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}

/** "+919876543210" -> "98765 43210" */
export const formatMobile = (mobile: string) => `${mobile.slice(3, 8)} ${mobile.slice(8)}`;
