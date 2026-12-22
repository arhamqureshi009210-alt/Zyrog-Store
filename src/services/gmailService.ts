import { Invoice, BusinessSettings } from '../types/pos';
import { formatMoney } from '../utils/money';
import {
  getInMemoryGmailSession,
  clearInMemoryGmailToken,
  connectShopGmailToken,
} from '../firebase/auth';

function sanitizeHeaderValue(value: string): string {
  return String(value || '').replace(/[\r\n]+/g, ' ').trim();
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeMimeSubjectUtf8(subject: string): string {
  const clean = sanitizeHeaderValue(subject);
  const bytes = new TextEncoder().encode(clean);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

export function buildThankYouReceiptEmailContent(params: {
  invoice: Invoice;
  settings: BusinessSettings;
  recipientName?: string;
}): { subject: string; textBody: string; htmlBody: string } {
  const { invoice, settings } = params;
  const businessName = settings.businessName || 'ZYROG FRAGRANCE';
  const currency = settings.currencySymbol || 'Rs.';
  const customerName = params.recipientName || invoice.customerName || 'Valued Customer';
  const receiptDate = new Date(invoice.createdAt).toLocaleString();

  const subject = `Thank You for Shopping at ${businessName} — Receipt #${invoice.invoiceNumber}`;

  const itemLinesText = invoice.items
    .map(
      (it, idx) =>
        `${idx + 1}. ${it.fragranceName} (${it.mlSize} ML${
          it.withBottle && it.bottleName ? ` + ${it.bottleName}` : ' Refill'
        }) x${it.quantity} = ${formatMoney(it.subtotal, currency)}`
    )
    .join('\n');

  const textBody = [
    `Dear ${customerName},`,
    '',
    `Thank you sincerely for choosing ${businessName}! We truly appreciate your visit and hope you enjoy your fragrance.`,
    '',
    '========================================',
    `RECEIPT #: ${invoice.invoiceNumber}`,
    `DATE:      ${receiptDate}`,
    `CASHIER:   ${invoice.staffName || 'Staff'}`,
    `PAYMENT:   ${invoice.paymentMethod.replace('_', ' ').toUpperCase()}`,
    '========================================',
    itemLinesText,
    '----------------------------------------',
    `Subtotal:    ${formatMoney(invoice.subtotal, currency)}`,
    ...(invoice.discountAmount > 0
      ? [`Discount:    -${formatMoney(invoice.discountAmount, currency)}`]
      : []),
    ...(invoice.taxAmount > 0
      ? [`${settings.taxName || 'GST'} (${invoice.taxRatePercent}%): ${formatMoney(invoice.taxAmount, currency)}`]
      : []),
    `TOTAL PAID:  ${formatMoney(invoice.grandTotal, currency)}`,
    ...(invoice.changeDue > 0
      ? [`Change:      ${formatMoney(invoice.changeDue, currency)}`]
      : []),
    '========================================',
    '',
    settings.invoiceFooterMessage || 'Thank you for choosing ZYROG FRAGRANCE. Crafted with purity.',
    settings.returnPolicyMessage || '',
    `${businessName} | ${settings.phone || ''} | ${settings.address || ''}`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const itemRowsHtml = invoice.items
    .map(
      (it) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;color:#111827;font-size:13px;">
          <strong>${escapeHtml(it.fragranceName)}</strong><br/>
          <span style="color:#6b7280;font-size:12px;">
            ${escapeHtml(it.mlSize)} ML${
        it.withBottle && it.bottleName
          ? ` &bull; ${escapeHtml(it.bottleName)}`
          : ' &bull; Refill'
      }
          </span>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:center;color:#111827;font-size:13px;">
          ${escapeHtml(it.quantity)}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;color:#111827;font-weight:700;font-size:13px;">
          ${escapeHtml(formatMoney(it.subtotal, currency))}
        </td>
      </tr>`
    )
    .join('');

  const htmlBody = `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:24px;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
    <div style="max-width:540px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e5e7eb;box-shadow:0 4px 20px rgba(0,0,0,0.06);">
      <div style="background:#0c0d14;padding:24px;text-align:center;border-bottom:3px solid #f59e0b;">
        <h1 style="margin:0;color:#ffffff;font-size:22px;letter-spacing:0.16em;text-transform:uppercase;">
          ${escapeHtml(businessName)}
        </h1>
        <p style="margin:6px 0 0;color:#fbbf24;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;">
          ${escapeHtml(settings.tagline || 'Artisanal Concentrated Perfume Oils & Flacons')}
        </p>
      </div>

      <div style="padding:24px;">
        <h2 style="margin:0 0 8px;font-size:18px;color:#111827;">
          Thank You, ${escapeHtml(customerName)}!
        </h2>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.55;color:#374151;">
          Thank you for shopping with <strong>${escapeHtml(businessName)}</strong>. We appreciate your trust in our fragrances and have attached your official purchase receipt below.
        </p>

        <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:12px 14px;margin-bottom:18px;font-size:12px;color:#374151;">
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="padding:3px 0;"><strong>Receipt #:</strong></td>
              <td style="padding:3px 0;text-align:right;font-family:monospace;font-weight:700;color:#111827;">${escapeHtml(invoice.invoiceNumber)}</td>
            </tr>
            <tr>
              <td style="padding:3px 0;"><strong>Date &amp; Time:</strong></td>
              <td style="padding:3px 0;text-align:right;">${escapeHtml(receiptDate)}</td>
            </tr>
            <tr>
              <td style="padding:3px 0;"><strong>Prepared By:</strong></td>
              <td style="padding:3px 0;text-align:right;">${escapeHtml(invoice.staffName || 'Staff')}</td>
            </tr>
            <tr>
              <td style="padding:3px 0;"><strong>Payment Method:</strong></td>
              <td style="padding:3px 0;text-align:right;text-transform:uppercase;">${escapeHtml(invoice.paymentMethod.replace('_', ' '))}</td>
            </tr>
          </table>
        </div>

        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
          <thead>
            <tr style="background:#111827;color:#ffffff;font-size:11px;text-transform:uppercase;">
              <th style="padding:9px 8px;text-align:left;">Item</th>
              <th style="padding:9px 8px;text-align:center;">Qty</th>
              <th style="padding:9px 8px;text-align:right;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemRowsHtml}
          </tbody>
        </table>

        <div style="border-top:2px solid #111827;padding-top:12px;font-size:13px;">
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="padding:3px 0;color:#4b5563;">Subtotal</td>
              <td style="padding:3px 0;text-align:right;">${escapeHtml(formatMoney(invoice.subtotal, currency))}</td>
            </tr>
            ${
              invoice.discountAmount > 0
                ? `<tr>
                    <td style="padding:3px 0;color:#4b5563;">Discount</td>
                    <td style="padding:3px 0;text-align:right;color:#dc2626;">-${escapeHtml(formatMoney(invoice.discountAmount, currency))}</td>
                  </tr>`
                : ''
            }
            ${
              invoice.taxAmount > 0
                ? `<tr>
                    <td style="padding:3px 0;color:#4b5563;">${escapeHtml(settings.taxName || 'GST')} (${escapeHtml(invoice.taxRatePercent)}%)</td>
                    <td style="padding:3px 0;text-align:right;">${escapeHtml(formatMoney(invoice.taxAmount, currency))}</td>
                  </tr>`
                : ''
            }
            <tr>
              <td style="padding:10px 0 4px;font-size:16px;font-weight:800;color:#111827;">Total Amount</td>
              <td style="padding:10px 0 4px;text-align:right;font-size:17px;font-weight:800;color:#b45309;">
                ${escapeHtml(formatMoney(invoice.grandTotal, currency))}
              </td>
            </tr>
          </table>
        </div>

        <div style="margin-top:20px;padding-top:14px;border-top:1px dashed #d1d5db;text-align:center;font-size:12px;color:#6b7280;">
          <p style="margin:0 0 6px;font-weight:700;color:#111827;">
            ${escapeHtml(settings.invoiceFooterMessage || 'Thank you for choosing ZYROG FRAGRANCE. Crafted with purity.')}
          </p>
          ${
            settings.returnPolicyMessage
              ? `<p style="margin:0 0 8px;font-size:11px;">${escapeHtml(settings.returnPolicyMessage)}</p>`
              : ''
          }
          <p style="margin:0;font-size:11px;">
            ${escapeHtml(settings.address || '')}${settings.phone ? ` &bull; Tel: ${escapeHtml(settings.phone)}` : ''}
          </p>
        </div>
      </div>
    </div>
  </body>
</html>`;

  return { subject, textBody, htmlBody };
}

export const gmailService = {
  isConnected(): boolean {
    const { accessToken } = getInMemoryGmailSession();
    return Boolean(accessToken);
  },

  getConnectedEmail(): string | null {
    return getInMemoryGmailSession().email;
  },

  async connectGmail(): Promise<string> {
    const res = await connectShopGmailToken();
    return res.email;
  },

  /**
   * Sends a Thank-You & Itemized Receipt email directly from the authenticated Shop Gmail account.
   */
  async sendThankYouReceipt(params: {
    invoice: Invoice;
    settings: BusinessSettings;
    recipientEmail: string;
    recipientName?: string;
    promptIfDisconnected?: boolean;
  }): Promise<{ success: boolean; senderEmail?: string; message: string }> {
    const cleanRecipient = sanitizeHeaderValue(params.recipientEmail);
    if (!cleanRecipient || !cleanRecipient.includes('@')) {
      return { success: false, message: 'Valid customer email address is required.' };
    }

    let { accessToken, email: senderEmail } = getInMemoryGmailSession();

    if (!accessToken) {
      if (params.promptIfDisconnected) {
        const connected = await connectShopGmailToken();
        accessToken = connected.accessToken;
        senderEmail = connected.email;
      } else {
        return {
          success: false,
          message: 'Shop Gmail is not connected in this session.',
        };
      }
    }

    const { subject, textBody, htmlBody } = buildThankYouReceiptEmailContent({
      invoice: params.invoice,
      settings: params.settings,
      recipientName: params.recipientName,
    });

    const boundary = `zyrog_boundary_${Date.now().toString(36)}`;
    const mimeMessage = [
      `To: ${cleanRecipient}`,
      ...(senderEmail ? [`From: "${sanitizeHeaderValue(params.settings.businessName || 'ZYROG FRAGRANCE')}" <${sanitizeHeaderValue(senderEmail)}>`] : []),
      `Subject: ${encodeMimeSubjectUtf8(subject)}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: 8bit',
      '',
      textBody,
      '',
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: 8bit',
      '',
      htmlBody,
      '',
      `--${boundary}--`,
    ].join('\r\n');

    const raw = encodeBase64UrlUtf8(mimeMessage);

    const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    });

    if (response.status === 401 || response.status === 403) {
      clearInMemoryGmailToken();
      const errJson = await response.json().catch(() => null);
      const errDetail = errJson?.error?.message || 'Gmail authorization expired or insufficient permissions.';
      throw new Error(errDetail);
    }

    if (!response.ok) {
      const errJson = await response.json().catch(() => null);
      throw new Error(errJson?.error?.message || `Gmail send failed (${response.status})`);
    }

    return {
      success: true,
      senderEmail: senderEmail || undefined,
      message: `Thank-you receipt sent from ${senderEmail || 'Shop Gmail'} to ${cleanRecipient}`,
    };
  },
};
