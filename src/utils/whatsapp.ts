/**
 * Formats Pakistani phone numbers from store config into WhatsApp deep links (`https://wa.me/...`)
 */
export function buildWhatsAppOrderUrl(contactPhone: string, message: string): string {
  let digits = String(contactPhone || '').replace(/\D/g, '');
  if (digits.startsWith('0092')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('03') && digits.length === 11) {
    digits = `92${digits.slice(1)}`;
  } else if (digits.startsWith('3') && digits.length === 10) {
    digits = `92${digits}`;
  }
  if (!digits) digits = '923001234567';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
