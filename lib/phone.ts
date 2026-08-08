/**
 * Malaysian phone number handling.
 *
 * Numbers are stored normalised in international form without the "+" —
 * e.g. 60123456789 — because that is exactly what wa.me expects. Agents can
 * type any of "012-345 6789", "0123456789", "+60 12 345 6789".
 */

/** Strip formatting and coerce to international form: 60XXXXXXXXX. */
export function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("60")) return digits;
  if (digits.startsWith("0")) return `60${digits.slice(1)}`;
  // Bare local number typed without the leading zero, e.g. "123456789".
  return `60${digits}`;
}

/** Accepts Malaysian mobile and landline lengths (60 + 8..10 digits). */
export function isValidPhone(input: string): boolean {
  const normalized = normalizePhone(input);
  return /^60\d{8,10}$/.test(normalized);
}

/** 60123456789 -> "012-345 6789" (local display form). */
export function formatPhone(stored: string): string {
  const normalized = normalizePhone(stored);
  if (!/^60\d{7,10}$/.test(normalized)) return stored;

  const local = `0${normalized.slice(2)}`;
  // Mobile numbers are 01X; everything else is a 2-digit area code.
  const prefixLength = local.startsWith("01") ? 3 : 2;
  const prefix = local.slice(0, prefixLength);
  const rest = local.slice(prefixLength);
  if (rest.length <= 4) return `${prefix}-${rest}`;
  return `${prefix}-${rest.slice(0, rest.length - 4)} ${rest.slice(-4)}`;
}

/** WhatsApp deep link for the "hand this walk-in over" flow on the board. */
export function whatsappLink(stored: string, message?: string): string {
  const normalized = normalizePhone(stored);
  const base = `https://wa.me/${normalized}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function telLink(stored: string): string {
  return `tel:+${normalizePhone(stored)}`;
}
