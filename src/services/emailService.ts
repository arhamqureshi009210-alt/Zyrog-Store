import emailjs from '@emailjs/browser';
import { Invoice, BusinessSettings } from '../types/pos';
import { formatMoney } from '../utils/money';
import { toastService } from '../utils/toast';
import { gmailService, buildThankYouReceiptEmailContent } from './gmailService';

export interface SendReceiptEmailParams {
  invoice: Invoice;
  settings: BusinessSettings;
  recipientEmail?: string;
  recipientName?: string;
  interactiveGmailConnect?: boolean;
}

function hasCustomEmailJsConfig(settings: BusinessSettings): boolean {
  const s = (settings.emailjsServiceId || '').trim();
  const t = (settings.emailjsTemplateId || '').trim();
  const k = (settings.emailjsPublicKey || '').trim();

  if (!s || !t || !k) return false;
  if (s === 'service_zyrog_pos' || t === 'template_zyrog_receipt' || k === 'default_public_key') {
    return false;
  }
  return true;
}

export const emailService = {
  /**
   * Sends a Thank-You + Itemized Digital Receipt to the customer via:
   * 1) Connected Shop Gmail (via Gmail API) if authenticated in this session
   * 2) EmailJS if configured in Admin Settings
   */
  async sendInvoiceReceipt(
    params: SendReceiptEmailParams
  ): Promise<{ success: boolean; viaGmail: boolean; viaEmailJs: boolean; message: string }> {
    const { invoice, settings } = params;
    const targetEmail = (params.recipientEmail || '').trim();

    if (!targetEmail || !targetEmail.includes('@')) {
      return {
        success: false,
        viaGmail: false,
        viaEmailJs: false,
        message: 'No customer email provided; digital receipt skipped.',
      };
    }

    let viaGmail = false;
    let viaEmailJs = false;
    let gmailError: string | null = null;
    let emailJsError: string | null = null;
    let senderGmail: string | undefined;

    // 1. Try Shop Gmail first if connected (or prompt if explicitly requested)
    if (gmailService.isConnected() || params.interactiveGmailConnect) {
      try {
        const gmailRes = await gmailService.sendThankYouReceipt({
          invoice,
          settings,
          recipientEmail: targetEmail,
          recipientName: params.recipientName,
          promptIfDisconnected: Boolean(params.interactiveGmailConnect),
        });
        if (gmailRes.success) {
          viaGmail = true;
          senderGmail = gmailRes.senderEmail;
        }
      } catch (err: any) {
        gmailError = err?.message || 'Shop Gmail send failed.';
        console.warn('[Gmail Dispatch Error]:', gmailError);
      }
    }

    // 2. Dispatch via EmailJS whenever custom EmailJS credentials are configured
    if (hasCustomEmailJsConfig(settings)) {
      const serviceId = settings.emailjsServiceId!.trim();
      const templateId = settings.emailjsTemplateId!.trim();
      const publicKey = settings.emailjsPublicKey!.trim();

      const { subject, textBody, htmlBody } = buildThankYouReceiptEmailContent({
        invoice,
        settings,
        recipientName: params.recipientName,
      });

      const formattedItems = invoice.items
        .map(
          (it, idx) =>
            `${idx + 1}. ${it.fragranceName} [${it.mlSize} ML${
              it.withBottle && it.bottleName ? ` + ${it.bottleName}` : ' Refill'
            }] x${it.quantity} = ${formatMoney(it.subtotal, settings.currencySymbol)}`
        )
        .join('\n');

      const templateParams = {
        to_email: targetEmail,
        email: targetEmail,
        to_name: params.recipientName || invoice.customerName || 'Valued Customer',
        reply_to: senderGmail || settings.email || 'zyrog.fragrance@gmail.com',
        from_name: settings.businessName || 'ZYROG FRAGRANCE',
        subject,
        thank_you_message: `Thank you for shopping at ${settings.businessName || 'ZYROG FRAGRANCE'}!`,
        invoice_number: invoice.invoiceNumber,
        date: new Date(invoice.createdAt).toLocaleString(),
        business_name: settings.businessName || 'ZYROG FRAGRANCE',
        business_phone: settings.phone || '+92 300 1234567',
        business_address: settings.address || 'Shop # 14, Commercial Center, Lahore',
        cashier_name: invoice.staffName || 'Admin',
        payment_method: invoice.paymentMethod.toUpperCase(),
        subtotal: formatMoney(invoice.subtotal, settings.currencySymbol),
        discount: formatMoney(invoice.discountAmount, settings.currencySymbol),
        tax: formatMoney(invoice.taxAmount, settings.currencySymbol),
        grand_total: formatMoney(invoice.grandTotal, settings.currencySymbol),
        items_summary: formattedItems,
        message: textBody,
        message_html: htmlBody,
        return_policy: settings.returnPolicyMessage || 'Exchanges allowed within 7 days with invoice.',
        footer_message: settings.invoiceFooterMessage || 'Thank you for choosing ZYROG FRAGRANCE.',
      };

      try {
        emailjs.init({ publicKey });
        await emailjs.send(serviceId, templateId, templateParams, { publicKey });
        viaEmailJs = true;
      } catch (err: any) {
        emailJsError = err?.text || err?.message || 'EmailJS send failed.';
        console.warn('[EmailJS Dispatch Error]:', emailJsError);
      }
    }

    if (viaGmail || viaEmailJs) {
      const channels = [
        viaGmail ? `Shop Gmail${senderGmail ? ` (${senderGmail})` : ''}` : null,
        viaEmailJs ? 'EmailJS' : null,
      ]
        .filter(Boolean)
        .join(' & ');

      const msg = `Thank-you email & receipt #${invoice.invoiceNumber} sent to ${targetEmail} via ${channels}.`;
      toastService.success('Thank-You Receipt Sent', msg);
      return { success: true, viaGmail, viaEmailJs, message: msg };
    }

    if (gmailError || emailJsError) {
      const combinedError = [gmailError, emailJsError].filter(Boolean).join(' | ');
      toastService.error('Email Dispatch Failed', combinedError);
      return { success: false, viaGmail: false, viaEmailJs: false, message: combinedError };
    }

    const hintMsg =
      'Click "Connect Shop Gmail" (or configure EmailJS credentials in Settings) to send thank-you emails.';
    toastService.warning('Gmail Not Connected', hintMsg);
    return { success: false, viaGmail: false, viaEmailJs: false, message: hintMsg };
  },
};
