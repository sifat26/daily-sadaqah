// ============================================================================
// Daily Sadaqah — Server-side input validation & normalisation
// ----------------------------------------------------------------------------
// The API lives in one catch-all route, so every handler validates its own body
// with the pure helpers below. They follow the same style as the shared schemas
// (packages/shared/src/schemas) but add the pieces the web app needs: Bengali
// digit support, ৳/comma tolerant amounts, and secret/PIN rules.
//
// Nothing here touches the database, so the same helpers may also be imported by
// a client component to validate a form before it is submitted.
// ============================================================================

export const MIN_SECRET_LENGTH = 6;
export const MAX_SECRET_LENGTH = 128;
export const MAX_TEXT_LENGTH = 300;

const BENGALI_DIGITS = '০১২৩৪৫৬৭৮৯';

/** Converts Bengali numerals (০-৯) to ASCII so users may type either script. */
export function toAsciiDigits(raw: string): string {
  return raw.replace(/[০-৯]/g, (digit) => String(BENGALI_DIGITS.indexOf(digit)));
}

/** Narrows an unknown JSON body to a plain object without trusting its shape. */
export function asRecord(input: unknown): Record<string, unknown> {
  return input !== null && typeof input === 'object' && !Array.isArray(input)
    ? (input as Record<string, unknown>)
    : {};
}

/** Single-line text: collapse whitespace and cut to `max` characters. */
export function cleanText(raw: unknown, max = MAX_TEXT_LENGTH): string {
  if (typeof raw !== 'string') return '';
  const value = raw.replace(/\s+/g, ' ').trim();
  return (value.length > max ? value.slice(0, max) : value).trim();
}

/** Multi-line text (messages, descriptions): keeps line breaks, normalises CRLF. */
export function cleanMultiline(raw: unknown, max = 2000): string {
  if (typeof raw !== 'string') return '';
  const value = raw.replace(/\r\n?/g, '\n').trim();
  return value.length > max ? value.slice(0, max).trim() : value;
}

export interface BdPhoneForms {
  /** 01XXXXXXXXX — the form already stored in the database for existing users. */
  local: string;
  /** +8801XXXXXXXXX — E.164 form, the same one the shared schemas produce. */
  e164: string;
}

/**
 * Accepts 01XXXXXXXXX, +8801XXXXXXXXX or 8801XXXXXXXXX (operators 3-9) and
 * returns both storage forms. Returns null when the number is not a valid BD
 * mobile number.
 */
export function parseBdPhone(raw: unknown): BdPhoneForms | null {
  if (typeof raw !== 'string') return null;
  const cleaned = toAsciiDigits(raw).replace(/[\s\-()]/g, '');
  const match = cleaned.match(/^(?:\+?88)?(01[3-9]\d{8})$/);
  if (!match) return null;
  return { local: match[1], e164: `+88${match[1]}` };
}

/** Normalised 01XXXXXXXXX form, or null when invalid. */
export function normalizePhoneLocal(raw: unknown): string | null {
  return parseBdPhone(raw)?.local ?? null;
}

/** Lower-cased e-mail address, or null when it is not a usable address. */
export function parseEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim().toLowerCase();
  if (value.length < 6 || value.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value)) return null;
  return value;
}

export type SecretResult = { ok: true; value: string } | { ok: false; error: string };

/**
 * Validates a password or PIN and returns the value to hash, or a Bengali error
 * message. Secrets are trimmed once (mobile keyboards add trailing spaces) and
 * then used verbatim everywhere, so sign-up and sign-in always agree.
 */
export function readSecret(
  raw: unknown,
  { min = MIN_SECRET_LENGTH, max = MAX_SECRET_LENGTH, label = 'পিন/পাসওয়ার্ড' } = {}
): SecretResult {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: `${label} প্রদান করুন।` };
  }
  const value = raw.trim();
  if (value.length < min) {
    return { ok: false, error: `${label} কমপক্ষে ${min} অক্ষরের হতে হবে।` };
  }
  if (value.length > max) {
    return { ok: false, error: `${label} ${max} অক্ষরের বেশি হতে পারবে না।` };
  }
  if (!/[0-9a-zA-Z]/.test(value)) {
    return { ok: false, error: `${label}-এ অন্তত একটি অক্ষর বা সংখ্যা থাকতে হবে।` };
  }
  return { ok: true, value };
}

/**
 * Parses a BDT amount. Accepts 500, "500", "১,০০০" or "৳ 1000" and returns a
 * whole number inside [min, max], or null.
 */
export function parseBdtAmount(
  raw: unknown,
  { min = 1, max = 10_000_000 }: { min?: number; max?: number } = {}
): number | null {
  const text =
    typeof raw === 'number'
      ? String(raw)
      : typeof raw === 'string'
        ? toAsciiDigits(raw).replace(/[,\s৳]/g, '')
        : '';
  if (!/^\d{1,9}$/.test(text)) return null;
  const value = Number(text);
  if (!Number.isInteger(value) || value < min || value > max) return null;
  return value;
}

/** Normalises a bKash/Nagad transaction id (upper case, 6-24 alphanumerics). */
export function parseTransactionId(raw: unknown): string | null {
  const value = typeof raw === 'string' ? toAsciiDigits(raw).trim().toUpperCase() : '';
  return /^[A-Z0-9]{6,24}$/.test(value) ? value : null;
}

/**
 * Parses a calendar date (YYYY-MM-DD) into a UTC-midnight Date. Rejects invalid
 * dates such as 2026-02-31, and future dates unless `allowFuture` is set.
 */
export function parseIsoDate(
  raw: unknown,
  { allowFuture = false }: { allowFuture?: boolean } = {}
): Date | null {
  if (typeof raw !== 'string') return null;
  const value = toAsciiDigits(raw).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  if (date.toISOString().slice(0, 10) !== value) return null;
  if (!allowFuture && value > new Date().toISOString().slice(0, 10)) return null;
  return date;
}

/** Returns the first non-empty issue message, or null when there is none. */
export function firstIssue(issues: Array<string | null>): string | null {
  return issues.find((issue): issue is string => Boolean(issue)) ?? null;
}
