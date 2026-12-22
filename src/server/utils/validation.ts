/**
 * Shared server-side input validation, sanitization, and Pakistani phone normalization.
 */

export function sanitizeText(raw: unknown, maxLen = 250): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeMultilineText(raw: unknown, maxLen = 1000): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function isValidEmail(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 160) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function normalizePkPhone(raw: unknown): string {
  if (typeof raw !== 'string' && typeof raw !== 'number') return '';
  let digits = String(raw).replace(/\D/g, '');
  if (!digits) return '';

  // Convert 00923XXXXXXXXX -> 03XXXXXXXXX
  if (digits.startsWith('0092') && digits.length >= 13) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith('92') && digits.length >= 12) {
    // Convert 923XXXXXXXXX -> 03XXXXXXXXX
    digits = `0${digits.slice(2)}`;
  } else if (digits.startsWith('3') && digits.length === 10) {
    // Convert 3XXXXXXXXX -> 03XXXXXXXXX
    digits = `0${digits}`;
  }

  return digits;
}

export function isValidPhone(raw: unknown): boolean {
  const normalized = normalizePkPhone(raw);
  if (normalized.length < 10 || normalized.length > 15) return false;
  // Standard Pakistani mobile: 03 + 9 digits = 11 digits
  if (normalized.startsWith('03')) {
    return normalized.length === 11;
  }
  return true;
}

export function phonesMatchExact(a: unknown, b: unknown): boolean {
  const na = normalizePkPhone(a);
  const nb = normalizePkPhone(b);
  if (!na || !nb || na.length < 10 || nb.length < 10) return false;
  return na === nb;
}

export function isSafeDocId(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  return /^[a-zA-Z0-9_-]{3,80}$/.test(raw.trim());
}

export function sanitizePositiveInt(raw: unknown, min = 1, max = 100): number | null {
  if (typeof raw === 'object' && raw !== null) return null;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < min || num > max) return null;
  return num;
}

export function sanitizeFiniteNumber(raw: unknown, min = 0, max = 10_000_000): number | null {
  if (typeof raw === 'object' && raw !== null) return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

export function neutralizeCsvCell(val: unknown): string {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
