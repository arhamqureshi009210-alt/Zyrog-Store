import React, { useState, useEffect, useCallback } from 'react';
import { 
  Printer, 
  CheckCircle, 
  X, 
  Download, 
  QrCode as QrIcon, 
  FileText, 
  Receipt,
  ZoomIn, 
  ZoomOut, 
  Copy, 
  Check, 
  Mail, 
  Send, 
  Loader2,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import QRCode from 'qrcode';
import { Invoice, BusinessSettings } from '../types/pos';
import { formatMoney } from '../utils/money';
import { ZyrogLogo } from './ZyrogLogo';
import { printThermalReceipt, downloadReceiptHtml } from '../utils/thermalPrinter';
import { emailService } from '../services/emailService';
import { gmailService } from '../services/gmailService';
import { toastService } from '../utils/toast';

interface InvoiceModalProps {
  invoice: Invoice;
  settings: BusinessSettings;
  defaultRecipientEmail?: string;
  onClose: () => void;
  onNewSale?: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  invoice,
  settings,
  defaultRecipientEmail = '',
  onClose,
  onNewSale,
}) => {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  // Default to 'short' to prevent long receipts and save thermal paper roll
  const [receiptMode, setReceiptMode] = useState<'short' | 'detailed'>(() => {
    try {
      return (localStorage.getItem('zyrog_receipt_mode') as 'short' | 'detailed') || 'short';
    } catch {
      return 'short';
    }
  });
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [recipientEmail, setRecipientEmail] = useState<string>(defaultRecipientEmail);
  const [isSendingEmail, setIsSendingEmail] = useState<boolean>(false);
  const [isConnectingGmail, setIsConnectingGmail] = useState<boolean>(false);
  const [connectedGmail, setConnectedGmail] = useState<string | null>(() => gmailService.getConnectedEmail());
  const [showEmailInput, setShowEmailInput] = useState<boolean>(Boolean(defaultRecipientEmail));

  const shortInvoiceCode = String(invoice.invoiceNumber || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const verifyPath = `/sale/${shortInvoiceCode}`;
  const verifyUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${verifyPath}`
      : verifyPath;

  // Generate sparse, scannable short-URL QR code (instant scan on 80mm thermal paper)
  useEffect(() => {
    QRCode.toDataURL(verifyUrl, {
      width: 140,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => setQrCodeDataUrl(url))
      .catch((err) => console.error('Failed to generate receipt QR code:', err));
  }, [verifyUrl]);

  const handleModeChange = (mode: 'short' | 'detailed') => {
    setReceiptMode(mode);
    try {
      localStorage.setItem('zyrog_receipt_mode', mode);
    } catch {}
  };

  // Direct Windows & Thermal Receipt Print Handler
  const handlePrint = useCallback(() => {
    setIsPrinting(true);
    setTimeout(() => {
      try {
        const started = printThermalReceipt({
          invoiceNumber: invoice.invoiceNumber,
          receiptElementId: 'printable-receipt',
          title: `ZYROG_Receipt_${invoice.invoiceNumber}`,
        });
        if (!started) {
          toastService.error(
            'Print Error',
            'Could not prepare the 80mm receipt print frame. Please use Download or try again.'
          );
        }
      } finally {
        setTimeout(() => {
          setIsPrinting(false);
        }, 800);
      }
    }, 50);
  }, [invoice.invoiceNumber]);

  // Keyboard shortcut Ctrl+P / Cmd+P
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        handlePrint();
      }
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePrint, onClose]);

  const handleDownload = () => {
    downloadReceiptHtml(invoice.invoiceNumber, 'printable-receipt');
  };

  const creditDueAmount = Number(invoice.creditAmount ?? 0);
  const paidAmountDisplay =
    creditDueAmount > 0 ? Number(invoice.paidAmount ?? invoice.tenderAmount ?? 0) : invoice.tenderAmount;

  const handleCopyText = () => {
    let lines: string[];
    if (receiptMode === 'short') {
      lines = [
        '--------------------------------',
        `       ${(settings.businessName || 'ZYROG PERFUMES').toUpperCase()}       `,
        `Rcpt: ${invoice.invoiceNumber}  ${new Date(invoice.createdAt).toLocaleDateString()}`,
        `Staff: ${invoice.staffName || 'Admin'}${invoice.customerName && invoice.customerName !== 'Walk-in Customer' ? ` | Cust: ${invoice.customerName}` : ''}`,
        '--------------------------------',
        ...invoice.items.map(
          (it) => `${it.fragranceName} (${it.mlSize}ml) x${it.quantity} = ${formatMoney(it.subtotal, settings.currencySymbol)}`
        ),
        '--------------------------------',
        `TOTAL DUE: ${formatMoney(invoice.grandTotal, settings.currencySymbol)}`,
        `PAID:      ${formatMoney(paidAmountDisplay, settings.currencySymbol)} (${invoice.paymentMethod.toUpperCase()})`,
        ...(creditDueAmount > 0
          ? [`BALANCE DUE (CREDIT): ${formatMoney(creditDueAmount, settings.currencySymbol)}`]
          : []),
        ...(invoice.changeDue > 0 ? [`CHANGE:    ${formatMoney(invoice.changeDue, settings.currencySymbol)}`] : []),
        '--------------------------------',
        '   Thank You For Shopping!      ',
        '--------------------------------',
      ];
    } else {
      lines = [
        '========================================',
        '           ZYROG FRAGRANCE              ',
        '      HAUTE PARFUMERIE & ATTARS        ',
        '========================================',
        `INVOICE #: ${invoice.invoiceNumber}`,
        `DATE:      ${new Date(invoice.createdAt).toLocaleString()}`,
        `CASHIER:   ${invoice.staffName || 'Admin'}`,
        `CUSTOMER:  ${invoice.customerName || 'Walk-in'}`,
        '----------------------------------------',
        ...invoice.items.map(
          (it) =>
            `${it.fragranceName} (${it.mlSize}ml x${it.quantity})\n  Total: ${formatMoney(it.subtotal, settings.currencySymbol)}`
        ),
        '----------------------------------------',
        `TOTAL DUE: ${formatMoney(invoice.grandTotal, settings.currencySymbol)}`,
        `PAID VIA:  ${invoice.paymentMethod.toUpperCase()} (${formatMoney(paidAmountDisplay, settings.currencySymbol)})`,
        ...(creditDueAmount > 0
          ? [`CREDIT DUE: ${formatMoney(creditDueAmount, settings.currencySymbol)}`]
          : []),
        '========================================',
        '    Thank You For Shopping At ZYROG     ',
        '========================================',
      ];
    }
    navigator.clipboard.writeText(lines.join('\n')).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    });
  };

  const handleConnectGmail = async () => {
    setIsConnectingGmail(true);
    try {
      const email = await gmailService.connectGmail();
      setConnectedGmail(email);
      toastService.success('Shop Gmail Connected', `Thank-you receipts will be sent from ${email}.`);
    } catch (err: any) {
      toastService.error('Gmail Connection Failed', err?.message || 'Could not authorize Shop Gmail.');
    } finally {
      setIsConnectingGmail(false);
    }
  };

  const handleSendEmail = async () => {
    const target = recipientEmail.trim();
    if (!target || !target.includes('@')) {
      toastService.warning('Enter Customer Email', 'Please provide a valid recipient email address.');
      return;
    }
    setIsSendingEmail(true);
    try {
      const res = await emailService.sendInvoiceReceipt({
        invoice,
        settings,
        recipientEmail: target,
        recipientName: invoice.customerName,
        interactiveGmailConnect: !connectedGmail,
      });
      setConnectedGmail(gmailService.getConnectedEmail());
      if (res.success) {
        setShowEmailInput(false);
      }
    } catch (err: any) {
      toastService.error('Email Dispatch Failed', err.message || 'Could not send email receipt.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 print:static print:p-0 print:m-0 print:bg-transparent print:backdrop-blur-none print:w-[72mm] print:block">
      
      {/* Modal Shell */}
      <div className="bg-[#1d0b11] rounded-xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-[#ffccd5]/20 print:static print:w-[72mm] print:max-w-[72mm] print:max-h-none print:rounded-none print:border-none print:shadow-none print:bg-white print:p-0 print:m-0 print:block">
        
        {/* Top Header Controls */}
        <div className="p-3 sm:p-4 border-b border-[#ffccd5]/15 flex items-center justify-between bg-[#19080e] shrink-0 no-print">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-[#a4133c]/25 border border-[#ff8fa3]/35 flex items-center justify-center">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <span className="font-serif text-sm sm:text-base font-bold text-[#fff0f3] tracking-wide">
                Receipt #{invoice.invoiceNumber}
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] font-mono text-[#ff8fa3]">
                  {receiptMode === 'short' ? 'Short Thermal' : 'Full 80mm'} &bull; {verifyPath}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Zoom Controls */}
            <div className="hidden sm:flex items-center bg-[#171825] rounded-lg p-0.5 border border-slate-700/60">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(75, z - 10))}
                className="p-1 rounded text-slate-400 hover:text-[#ffccd5] transition-colors"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-mono px-1.5 text-slate-300 font-bold min-w-[34px] text-center">
                {zoomLevel}%
              </span>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(130, z + 10))}
                className="p-1 rounded text-slate-400 hover:text-[#ffccd5] transition-colors"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* EmailJS Digital Receipt Toggle */}
            <button
              type="button"
              onClick={() => setShowEmailInput((v) => !v)}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                showEmailInput
                  ? 'bg-[#a4133c]/20 border-amber-400 text-[#ffccd5]'
                  : 'bg-[#220b12] hover:bg-[#222436] border-slate-700/60 text-slate-300 hover:text-[#ffccd5]'
              }`}
              title="Email Digital Receipt via EmailJS"
            >
              <Mail className="w-4 h-4" />
            </button>

            {/* Quick Action Buttons */}
            <button
              type="button"
              onClick={handleCopyText}
              className="p-2 rounded-lg bg-[#220b12] hover:bg-[#222436] border border-slate-700/60 text-slate-300 hover:text-[#ffccd5] transition-colors cursor-pointer"
              title="Copy Raw Receipt Text"
            >
              {isCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="p-2 rounded-lg bg-[#220b12] hover:bg-[#222436] border border-slate-700/60 text-slate-300 hover:text-[#ffccd5] transition-colors cursor-pointer"
              title="Download 80mm Receipt File"
            >
              <Download className="w-4 h-4" />
            </button>

            {/* Main Windows & Thermal Print Button */}
            <button
              type="button"
              onClick={handlePrint}
              disabled={isPrinting}
              className="px-3.5 py-1.5 rounded-xl bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
            >
              <Printer className={`w-3.5 h-3.5 ${isPrinting ? 'animate-bounce' : ''}`} />
              <span>{isPrinting ? 'Printing...' : 'Print (80mm)'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-[#1A1C29] text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Receipt Length Mode Selector Toolbar */}
        <div className="bg-[#12141F] border-b border-[#3a1220] px-3 sm:px-4 py-2 flex items-center justify-between no-print shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="text-xs font-semibold text-slate-300 hidden sm:inline">Receipt Style:</span>
            <div className="flex items-center bg-[#0C0D15] p-0.5 rounded-lg border border-slate-700/60 text-xs">
              <button
                type="button"
                onClick={() => handleModeChange('short')}
                className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  receiptMode === 'short'
                    ? 'bg-[#a4133c] text-[#fff0f3] shadow-sm'
                    : 'text-[#ffb3c1]/70 hover:text-[#fff0f3]'
                }`}
                title="Short format: Important info only, minimal height, saves paper"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Short (Eco Paper-Saver)</span>
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('detailed')}
                className={`px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  receiptMode === 'detailed'
                    ? 'bg-[#a4133c] text-[#fff0f3] shadow-sm'
                    : 'text-[#ffb3c1]/70 hover:text-[#fff0f3]'
                }`}
                title="Detailed format: Full logo, breakdowns, policies, and QR code"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Detailed (Full + QR)</span>
              </button>
            </div>
          </div>

          <div className="text-[11px] font-mono text-emerald-400 font-semibold flex items-center gap-1">
            {receiptMode === 'short' ? (
              <>
                <Sparkles className="w-3.5 h-3.5 text-[#ff8fa3]" />
                <span className="text-[#ffccd5] font-bold hidden sm:inline">Short: Only Essential Info</span>
                <span className="text-emerald-400 font-bold text-[10px] bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/30">
                  ~65% Less Paper
                </span>
              </>
            ) : (
              <span className="text-slate-400 text-[10px]">Standard Roll</span>
            )}
          </div>
        </div>

        {/* Gmail & EmailJS Dispatch Bar (Expandable with Explicit User Confirmation) */}
        {showEmailInput && (
          <div className="bg-[#1d0b11] border-b border-[#3a1220] p-3 space-y-2 no-print animate-in slide-in-from-top-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-300 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#ff8fa3]" />
                <span>Send Thank-You Email &amp; Receipt</span>
              </span>
              {connectedGmail ? (
                <span className="text-emerald-400 font-mono text-[10px]">
                  Sending via Gmail: {connectedGmail}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleConnectGmail}
                  disabled={isConnectingGmail}
                  className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[#ffccd5] border border-[#c9184a]/45 font-medium cursor-pointer inline-flex items-center gap-1"
                >
                  <Mail className="w-3 h-3" />
                  <span>{isConnectingGmail ? 'Connecting...' : 'Connect Shop Gmail'}</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="Enter customer email (e.g. client@gmail.com)"
                className="flex-1 bg-[#19080e] border border-[#a4133c]/35 focus:border-[#ff758f] text-xs text-white rounded-lg px-3 py-1.5 outline-none font-sans"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSendEmail();
                  }
                }}
              />
              <button
                type="button"
                onClick={handleSendEmail}
                disabled={isSendingEmail}
                className="px-3 py-1.5 rounded-lg bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
              >
                {isSendingEmail ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{isSendingEmail ? 'Sending...' : 'Confirm & Send'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Smooth Scrollable Preview Area */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 bg-[#090A10] flex justify-center items-start custom-scroll min-h-0 print:static print:p-0 print:m-0 print:bg-transparent print:w-[72mm] print:block print:overflow-visible">
          
          <div 
            style={{ transform: isPrinting ? 'none' : (zoomLevel !== 100 ? `scale(${zoomLevel / 100})` : undefined), transformOrigin: 'top center' }}
            className="receipt-zoom-wrapper transition-transform duration-150 print:transform-none print:m-0 print:p-0 print:w-[72mm] print:block"
          >
            {/* 80MM THERMAL RECEIPT ROLL PAPER CONTAINER */}
            <div
              id="printable-receipt"
              className={`receipt-print-area bg-white text-black transition-all shadow-sm relative select-text w-[300px] max-w-[310px] print:w-[72mm] print:max-w-[72mm] print:min-w-[72mm] print:m-0 print:p-1 print:border-none print:shadow-none print:rounded-none print:static print:block rounded-sm border-x border-neutral-300 font-sans ${
                receiptMode === 'short' ? 'px-3 py-2.5' : 'px-3.5 py-4'
              }`}
              style={{
                color: '#000000',
                backgroundColor: '#ffffff',
                fontFamily: "Arial, 'Segoe UI', 'Liberation Sans', Helvetica, sans-serif",
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {/* Top Zigzag / Tear-off decorative edge on screen */}
              <div 
                className="no-print absolute -top-1.5 left-0 right-0 h-1.5 bg-repeat-x opacity-20"
                style={{
                  backgroundImage: 'radial-gradient(circle, transparent 50%, white 55%)',
                  backgroundSize: '8px 8px',
                }}
              />

              {/* RECEIPT CONTENT: SHORT vs DETAILED */}
              {receiptMode === 'short' ? (
                /* ============================================================== */
                /* SHORT / ECO RECEIPT (ESSENTIAL IMPORTANT INFO ONLY)            */
                /* ============================================================== */
                <div>
                  {/* 1. COMPACT BRAND HEADER */}
                  <div className="text-center pb-1.5 border-b-2 border-black">
                    <div className="flex justify-center items-center gap-1.5 mb-0.5">
                      <ZyrogLogo size={28} variant="thermal" showText={false} />
                      <span className="text-[15px] font-black tracking-wide uppercase" style={{ color: '#000000' }}>
                        {settings.businessName || 'ZYROG PERFUMES'}
                      </span>
                    </div>
                    <p className="text-[11px] font-bold leading-tight" style={{ color: '#000000' }}>
                      {settings.phone ? `Tel: ${settings.phone}` : ''}
                      {settings.phone && settings.address ? ' • ' : ''}
                      {settings.address ? settings.address.split(',')[0] : 'Commercial Center, Lahore'}
                    </p>
                  </div>

                  {/* 2. COMPACT 2-LINE METADATA */}
                  <div className="py-1.5 border-b border-dashed border-black text-[11px] font-bold leading-snug" style={{ color: '#000000' }}>
                    <div className="flex justify-between gap-2">
                      <span>Rcpt: <span className="font-black">{invoice.invoiceNumber}</span></span>
                      <span className="whitespace-nowrap">
                        {new Date(invoice.createdAt).toLocaleDateString()}{' '}
                        {new Date(invoice.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 mt-0.5">
                      <span>Staff: {invoice.staffName || 'Admin'}</span>
                      {invoice.customerName && invoice.customerName !== 'Walk-in Customer' && (
                        <span className="font-black text-right">Cust: {invoice.customerName}</span>
                      )}
                    </div>
                  </div>

                  {/* 3. COMPACT ITEMS LIST */}
                  <div className="my-1.5 text-[11.5px]" style={{ color: '#000000' }}>
                    <div className="flex justify-between pb-1 border-b-2 border-black font-black uppercase text-[10.5px]">
                      <span className="w-1/2">ITEM</span>
                      <span className="w-1/4 text-center">RATE</span>
                      <span className="w-1/4 text-right">TOTAL</span>
                    </div>

                    <div className="divide-y divide-dashed divide-black">
                      {invoice.items.map((item, idx) => (
                        <div key={item.id || idx} className="py-1.5">
                          <div className="flex justify-between items-start gap-2 font-black leading-tight">
                            <span>
                              {item.fragranceName} ({item.mlSize}ml{item.withBottle ? ', +btl' : ''})
                            </span>
                            <span className="text-right font-black whitespace-nowrap shrink-0">
                              {formatMoney(item.subtotal, settings.currencySymbol)}
                            </span>
                          </div>
                          <div className="text-[11px] font-bold mt-0.5" style={{ color: '#000000' }}>
                            {item.quantity} x {formatMoney(item.unitPrice, settings.currencySymbol)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 4. COMPACT FINANCIAL TOTALS */}
                  <div className="border-t-2 border-black pt-1.5 text-[11.5px] font-bold space-y-0.5" style={{ color: '#000000' }}>
                    {invoice.discountAmount > 0 && (
                      <div className="flex justify-between">
                        <span>Subtotal:</span>
                        <span>{formatMoney(invoice.subtotal, settings.currencySymbol)}</span>
                      </div>
                    )}
                    {invoice.discountAmount > 0 && (
                      <div className="flex justify-between">
                        <span>Discount:</span>
                        <span>-{formatMoney(invoice.discountAmount, settings.currencySymbol)}</span>
                      </div>
                    )}
                    {invoice.taxAmount > 0 && (
                      <div className="flex justify-between">
                        <span>{settings.taxName || 'GST'} ({invoice.taxRatePercent}%):</span>
                        <span>{formatMoney(invoice.taxAmount, settings.currencySymbol)}</span>
                      </div>
                    )}

                    {/* Bold Compact Grand Total */}
                    <div className="border-y-2 border-black py-1.5 my-1 flex justify-between items-baseline font-black text-[13px]" style={{ color: '#000000' }}>
                      <span className="tracking-wide">TOTAL DUE:</span>
                      <span className="text-[15px] font-black">
                        {formatMoney(invoice.grandTotal, settings.currencySymbol)}
                      </span>
                    </div>

                    {/* Paid & Change / Credit Balance */}
                    <div className="flex justify-between text-[11px] font-bold pt-0.5">
                      <span>Paid ({invoice.paymentMethod.replace('_', ' ')}): {formatMoney(paidAmountDisplay, settings.currencySymbol)}</span>
                      {invoice.changeDue > 0 && (
                        <span>Change: {formatMoney(invoice.changeDue, settings.currencySymbol)}</span>
                      )}
                    </div>
                    {creditDueAmount > 0 && (
                      <div className="border border-black px-1.5 py-1 mt-1 flex justify-between text-[11.5px] font-black uppercase">
                        <span>CREDIT DUE (UDHAR):</span>
                        <span>{formatMoney(creditDueAmount, settings.currencySymbol)}</span>
                      </div>
                    )}
                  </div>

                  {/* 5. SHORT FOOTER + COMPACT VERIFICATION QR */}
                  <div className="mt-2 pt-1.5 border-t border-dashed border-black text-center text-[10.5px] font-black leading-tight" style={{ color: '#000000' }}>
                    <p className="uppercase tracking-wide">
                      {settings.invoiceFooterMessage || 'Thank you for choosing ZYROG!'}
                    </p>
                    {qrCodeDataUrl && (
                      <div className="mt-1.5 flex flex-col items-center justify-center">
                        <img
                          src={qrCodeDataUrl}
                          alt="Verify receipt QR"
                          className="w-16 h-16 object-contain mx-auto"
                          style={{ imageRendering: 'pixelated' }}
                        />
                        <p className="text-[9.5px] font-black mt-0.5 uppercase tracking-wide" style={{ color: '#000000' }}>
                          7-Day Verify / Return
                        </p>
                        <p className="text-[9.5px] font-bold" style={{ color: '#000000' }}>
                          {verifyPath}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* ============================================================== */
                /* DETAILED / FULL RECEIPT (FULL LOGO, BREAKDOWNS, QR & POLICIES) */
                /* ============================================================== */
                <div>
                  {/* 1. OFFICIAL ZYROG LOGO & HEADER */}
                  <div className="text-center pb-2.5 border-b-2 border-black">
                    <div className="flex justify-center mb-1">
                      <ZyrogLogo size={92} variant="thermal" showText={true} />
                    </div>

                    <div className="text-[12px] font-black tracking-wider uppercase mt-0.5" style={{ color: '#000000' }}>
                      FRAGRANCE &amp; LUXURY PERFUMES
                    </div>
                    <p className="text-[11px] font-bold mt-1 leading-tight" style={{ color: '#000000' }}>
                      {settings.address || 'Shop # 14, Commercial Center, Main Boulevard, Lahore'}
                    </p>
                    <p className="text-[11px] font-bold mt-0.5" style={{ color: '#000000' }}>
                      Tel: {settings.phone || '+92 300 1234567'}
                    </p>
                    {settings.email && (
                      <p className="text-[11px] font-bold" style={{ color: '#000000' }}>
                        {settings.email}
                      </p>
                    )}
                  </div>

                  {/* 2. RECEIPT META DATA */}
                  <div className="py-2 border-b border-dashed border-black text-[11.5px] font-bold space-y-0.5 leading-snug" style={{ color: '#000000' }}>
                    <div className="flex justify-between gap-2">
                      <span>RECEIPT #:</span>
                      <span className="font-black tracking-wide">{invoice.invoiceNumber}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>DATE:</span>
                      <span className="whitespace-nowrap">
                        {new Date(invoice.createdAt).toLocaleDateString()}{' '}
                        {new Date(invoice.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>CASHIER:</span>
                      <span className="text-right">{invoice.staffName || 'Admin'}</span>
                    </div>
                    {invoice.customerName && invoice.customerName !== 'Walk-in Customer' && (
                      <>
                        <div className="flex justify-between gap-2 pt-1 border-t border-dashed border-black">
                          <span>CUSTOMER:</span>
                          <span className="font-black text-right">{invoice.customerName}</span>
                        </div>
                        {invoice.customerPhone && (
                          <div className="flex justify-between gap-2">
                            <span>PHONE:</span>
                            <span>{invoice.customerPhone}</span>
                          </div>
                        )}
                        {invoice.customerAddress && (
                          <div className="flex justify-between gap-2 text-[11px]">
                            <span>ADDRESS:</span>
                            <span className="text-right">{invoice.customerAddress}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* 3. ITEMS TABLE */}
                  <div className="my-2 text-[11.5px]" style={{ color: '#000000' }}>
                    <div className="flex justify-between pb-1 border-b-2 border-black font-black uppercase text-[11px]">
                      <span className="w-1/2">ITEM / DESCRIPTION</span>
                      <span className="w-1/6 text-center">QTY</span>
                      <span className="w-1/3 text-right">TOTAL</span>
                    </div>

                    <div className="divide-y divide-dashed divide-black">
                      {invoice.items.map((item, idx) => (
                        <div key={item.id || idx} className="py-2">
                          <div className="font-black text-[12px] leading-tight" style={{ color: '#000000' }}>
                            {item.fragranceName}
                          </div>

                          <div className="text-[11px] font-bold mt-0.5 flex justify-between" style={{ color: '#000000' }}>
                            <span>
                              {item.mlSize} ML Perfume —{' '}
                              {formatMoney(
                                item.fragrancePrice > 0
                                  ? item.fragrancePrice
                                  : Math.max(0, item.unitPrice - item.bottlePriceAtSale),
                                settings.currencySymbol
                              )}
                            </span>
                          </div>

                          {item.withBottle && item.bottleName && (
                            <div className="text-[11px] font-bold leading-tight" style={{ color: '#000000' }}>
                              + Bottle: {item.bottleName} ({formatMoney(item.bottlePriceAtSale, settings.currencySymbol)})
                            </div>
                          )}

                          {!item.withBottle && (
                            <div className="text-[10.5px] font-bold italic" style={{ color: '#000000' }}>
                              (Customer Refill / Without Bottle)
                            </div>
                          )}

                          <div className="flex justify-between items-baseline mt-1 font-black text-[12px]" style={{ color: '#000000' }}>
                            <span className="text-[11px] font-bold">
                              {item.quantity} x {formatMoney(item.unitPrice, settings.currencySymbol)}
                            </span>
                            <span className="font-black text-[12.5px] whitespace-nowrap">
                              {formatMoney(item.subtotal, settings.currencySymbol)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 4. TOTALS & BREAKDOWN */}
                  <div className="border-t-2 border-black pt-2 text-[12px] font-bold space-y-1" style={{ color: '#000000' }}>
                    <div className="flex justify-between">
                      <span>SUBTOTAL:</span>
                      <span>{formatMoney(invoice.subtotal, settings.currencySymbol)}</span>
                    </div>

                    {invoice.discountAmount > 0 && (
                      <div className="flex justify-between">
                        <span>DISCOUNT:</span>
                        <span>-{formatMoney(invoice.discountAmount, settings.currencySymbol)}</span>
                      </div>
                    )}

                    {invoice.taxAmount > 0 && (
                      <div className="flex justify-between">
                        <span>{settings.taxName || 'GST'} ({invoice.taxRatePercent}%):</span>
                        <span>{formatMoney(invoice.taxAmount, settings.currencySymbol)}</span>
                      </div>
                    )}

                    {/* Large Dark Black Grand Total */}
                    <div className="border-y-2 border-black py-1.5 my-1.5 flex justify-between items-baseline font-black text-[14px]" style={{ color: '#000000' }}>
                      <span className="tracking-wide">TOTAL DUE:</span>
                      <span className="text-[16px] font-black">
                        {formatMoney(invoice.grandTotal, settings.currencySymbol)}
                      </span>
                    </div>

                    <div className="flex justify-between text-[11.5px] pt-0.5">
                      <span className="uppercase">PAID ({invoice.paymentMethod.replace('_', ' ')}):</span>
                      <span>{formatMoney(paidAmountDisplay, settings.currencySymbol)}</span>
                    </div>

                    {creditDueAmount > 0 && (
                      <div className="border border-black px-2 py-1 mt-1 flex justify-between text-[12px] font-black uppercase">
                        <span>CREDIT DUE (UDHAR):</span>
                        <span>{formatMoney(creditDueAmount, settings.currencySymbol)}</span>
                      </div>
                    )}

                    {invoice.changeDue > 0 && (
                      <div className="flex justify-between text-[11.5px]">
                        <span>CHANGE:</span>
                        <span>{formatMoney(invoice.changeDue, settings.currencySymbol)}</span>
                      </div>
                    )}
                  </div>

                  {/* 5. ITEM COUNT & SUMMARY */}
                  <div className="my-2 py-1.5 border-t border-b border-dashed border-black text-center text-[11px] font-black uppercase" style={{ color: '#000000' }}>
                    TOTAL ITEMS: {invoice.items.reduce((s, it) => s + it.quantity, 0)} &bull; ITEMS COUNT: {invoice.items.length}
                  </div>

                  {/* 6. POLICIES & FOOTER */}
                  <div className="text-center space-y-1 text-[11px] font-bold leading-snug" style={{ color: '#000000' }}>
                    <p className="font-black uppercase tracking-wide">
                      {settings.invoiceFooterMessage || 'Thank you for choosing ZYROG. Crafted with purity.'}
                    </p>
                    <p className="text-[10.5px] font-bold">
                      {settings.returnPolicyMessage || 'Unopened bottles can be exchanged within 7 days with original invoice.'}
                    </p>
                  </div>

                  {/* 7. SHORT URL QR CODE AT THE BOTTOM */}
                  <div className="pt-2.5 pb-1 mt-2.5 border-t-2 border-black text-center flex flex-col items-center justify-center">
                    {qrCodeDataUrl ? (
                      <div className="p-1 bg-white border-2 border-black inline-block">
                        <img
                          src={qrCodeDataUrl}
                          alt="Receipt Verification QR Code"
                          className="w-22 h-22 object-contain mx-auto"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      </div>
                    ) : (
                      <div className="w-20 h-20 bg-white border-2 border-black flex items-center justify-center">
                        <QrIcon className="w-7 h-7 text-black" />
                      </div>
                    )}

                    <p className="font-black text-[10.5px] uppercase tracking-wide mt-1.5" style={{ color: '#000000' }}>
                      VERIFY · 7-DAY RETURN / CLAIM
                    </p>
                    <p className="text-[10.5px] font-bold" style={{ color: '#000000' }}>
                      {verifyPath}
                    </p>
                  </div>
                </div>
              )}

              {/* Bottom Paper Tear decorative edge on screen */}
              <div 
                className="no-print absolute -bottom-1.5 left-0 right-0 h-1.5 bg-repeat-x opacity-20"
                style={{
                  backgroundImage: 'radial-gradient(circle, transparent 50%, white 55%)',
                  backgroundSize: '8px 8px',
                }}
              />
            </div>
          </div>

        </div>

        {/* Modal Bottom Action Footer */}
        <div className="p-3.5 sm:p-4 bg-[#19080e] border-t border-[#ffccd5]/15 flex items-center justify-between no-print shrink-0">
          <div className="text-[11px] text-[#e0a8b4] font-mono hidden sm:flex items-center gap-2">
            <span>80mm Thermal &bull; {receiptMode === 'short' ? 'Short' : 'Full'}</span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-[#2b1019] hover:bg-[#381520] text-xs font-semibold text-[#fff0f3] border border-[#ffccd5]/15 transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>

            {onNewSale && (
              <button
                type="button"
                onClick={onNewSale}
                className="px-5 py-2 bg-[#a4133c] hover:bg-[#c9184a] text-[#fff0f3] font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>New Sale</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
