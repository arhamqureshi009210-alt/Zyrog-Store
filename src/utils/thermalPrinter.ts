/**
 * Robust Windows & 80mm Thermal Receipt Print Engine (Black Copper & ESC/POS Compliant)
 *
 * Specifically tuned for Chrome on Windows printing to 203 DPI Black Copper 80mm thermal printers:
 * 1. Measures exact rendered receipt height and injects `@page { size: 80mm <exactMm>mm; margin: 0; }`
 *    so Windows thermal drivers NEVER feed 5+ feet of blank paper before/after printing.
 * 2. Uses thick-stroke sans-serif / heavy tabular numerals in pure #000000 (no spindly Courier New
 *    or gray anti-aliased dividers) for razor-sharp readability at 203 DPI.
 * 3. Converts the ZYROG logo image to pure black-on-white thresholded PNG to prevent gray dithering.
 */

export interface PrintReceiptOptions {
  invoiceNumber: string;
  receiptElementId?: string;
  title?: string;
}

/**
 * Converts loaded DOM <img> elements inside the receipt container into crisp inline Data URLs.
 * Thresholds logo images to pure black (#000000) & white (#FFFFFF) for spotless 203 DPI thermal printing.
 */
function cloneReceiptWithInlinedImages(el: HTMLElement): string {
  const clone = el.cloneNode(true) as HTMLElement;

  // Strip .no-print elements cleanly before generating standalone HTML
  clone.querySelectorAll('.no-print').forEach((node) => node.remove());

  const originalImgs = Array.from(el.querySelectorAll('img'));
  const clonedImgs = Array.from(clone.querySelectorAll('img'));

  originalImgs.forEach((origImg, idx) => {
    const targetImg = clonedImgs[idx];
    if (!targetImg) return;

    const rawSrc = origImg.getAttribute('src') || '';
    if (rawSrc.startsWith('data:')) {
      // Remove CSS blend/filter artifacts that soften QR codes during rasterization
      targetImg.style.mixBlendMode = 'normal';
      targetImg.style.filter = 'none';
      return;
    }

    const absoluteSrc = rawSrc.startsWith('http')
      ? rawSrc
      : `${window.location.origin}${rawSrc.startsWith('/') ? '' : '/'}${rawSrc}`;

    if (origImg.complete && origImg.naturalWidth > 0) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = origImg.naturalWidth;
        canvas.height = origImg.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(origImg, 0, 0);

          // Pure black/white threshold pass removes off-white JPEG paper grain on thermal printers
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            const val = lum < 170 ? 0 : 255;
            d[i] = val;
            d[i + 1] = val;
            d[i + 2] = val;
            d[i + 3] = 255;
          }
          ctx.putImageData(imgData, 0, 0);

          const dataUrl = canvas.toDataURL('image/png');
          targetImg.setAttribute('src', dataUrl);
          targetImg.style.mixBlendMode = 'normal';
          targetImg.style.filter = 'none';
          return;
        }
      } catch {
        // Fallback to absolute URL if canvas export is restricted
      }
    }

    targetImg.setAttribute('src', absoluteSrc);
    targetImg.style.mixBlendMode = 'normal';
    targetImg.style.filter = 'contrast(250%) grayscale(100%)';
  });

  return clone.innerHTML;
}

/**
 * Generates standalone 80mm thermal receipt HTML for isolated iframe printing or download.
 * Uses pure #000000 high-contrast thick-stroke fonts tuned for 203 DPI Black Copper thermal heads.
 */
export function generateThermalReceiptHtml(
  invoiceNumber: string,
  elementId: string = 'printable-receipt',
  autoPrintOnLoad: boolean = false,
  exactPageHeightMm?: number
): string {
  const el =
    document.getElementById(elementId) ||
    (document.querySelector('.receipt-print-area') as HTMLElement | null);
  const receiptInnerHtml = el ? cloneReceiptWithInlinedImages(el) : '<p>Receipt content unavailable</p>';

  const pageSizeRule = exactPageHeightMm
    ? `size: 80mm ${exactPageHeightMm}mm;`
    : `size: 80mm auto;`;

  const autoPrintScript = autoPrintOnLoad
    ? `<script>
      (function() {
        var printed = false;
        function applyExactHeightAndPrint() {
          if (printed) return;
          printed = true;
          try {
            var r = document.getElementById('printable-receipt');
            if (r) {
              var px = Math.max(r.scrollHeight, Math.ceil(r.getBoundingClientRect().height));
              var mm = Math.max(40, Math.ceil((px * 25.4) / 96) + 6);
              var dyn = document.getElementById('zyrog-dynamic-page-size');
              if (!dyn) {
                dyn = document.createElement('style');
                dyn.id = 'zyrog-dynamic-page-size';
                document.head.appendChild(dyn);
              }
              dyn.textContent = '@page { size: 80mm ' + mm + 'mm; margin: 0mm !important; }';
            }
            window.scrollTo(0, 0);
            window.focus();
            window.print();
          } catch (e) {
            console.warn('[Printer]: Native print error:', e);
          }
        }
        window.onload = function() {
          var images = Array.prototype.slice.call(document.querySelectorAll('img'));
          if (images.length === 0) {
            setTimeout(applyExactHeightAndPrint, 60);
            return;
          }
          var loaded = 0;
          function checkDone() {
            loaded++;
            if (loaded >= images.length) setTimeout(applyExactHeightAndPrint, 60);
          }
          images.forEach(function(img) {
            if (img.complete && img.naturalWidth !== 0) checkDone();
            else {
              img.onload = checkDone;
              img.onerror = checkDone;
            }
          });
          setTimeout(applyExactHeightAndPrint, 500);
        };
        window.onafterprint = function() {
          try { window.close(); } catch (e) {}
        };
      })();
    </script>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Receipt ${invoiceNumber} - ZYROG FRAGRANCE</title>
    <style id="zyrog-dynamic-page-size">
      @page {
        ${pageSizeRule}
        margin: 0mm !important;
      }
    </style>
    <style>
      *, *::before, *::after {
        box-sizing: border-box !important;
      }
      html, body {
        width: 80mm !important;
        max-width: 80mm !important;
        min-width: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        color: #000000 !important;
        background: #ffffff !important;
        font-family: Arial, 'Segoe UI', 'Liberation Sans', Helvetica, sans-serif !important;
        font-weight: 700 !important;
        font-size: 12px !important;
        line-height: 1.3 !important;
        font-variant-numeric: tabular-nums !important;
        text-rendering: geometricPrecision !important;
        -webkit-font-smoothing: none !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
        vertical-align: top !important;
      }

      body,
      body *,
      #printable-receipt,
      #printable-receipt *,
      .standalone-receipt-container,
      .standalone-receipt-container * {
        visibility: visible !important;
        opacity: 1 !important;
        color: #000000 !important;
        text-shadow: none !important;
        box-shadow: none !important;
      }

      .no-print,
      .no-print * {
        display: none !important;
        visibility: hidden !important;
        height: 0 !important;
        overflow: hidden !important;
      }

      #printable-receipt,
      .standalone-receipt-container {
        display: block !important;
        position: static !important;
        top: 0 !important;
        left: 0 !important;
        width: 72mm !important;
        max-width: 72mm !important;
        min-width: 72mm !important;
        height: auto !important;
        margin: 0 auto !important;
        padding: 1.5mm 1.5mm 3mm 1.5mm !important;
        background: #ffffff !important;
        color: #000000 !important;
        overflow: visible !important;
      }

      p, h1, h2, h3, h4 { margin: 0; }

      /* Clean Tailwind-equivalent utility classes with solid #000000 strokes */
      .flex { display: flex !important; }
      .inline-flex { display: inline-flex !important; }
      .inline-block { display: inline-block !important; }
      .block { display: block !important; }
      .justify-between { justify-content: space-between !important; }
      .justify-center { justify-content: center !important; }
      .items-center { align-items: center !important; }
      .items-baseline { align-items: baseline !important; }
      .items-start { align-items: flex-start !important; }
      .flex-col { flex-direction: column !important; }
      .shrink-0 { flex-shrink: 0 !important; }
      .gap-1 { gap: 4px !important; }
      .gap-1\\.5 { gap: 6px !important; }
      .gap-2 { gap: 8px !important; }

      .text-center { text-align: center !important; }
      .text-right { text-align: right !important; }
      .text-left { text-align: left !important; }
      .leading-tight { line-height: 1.25 !important; }
      .leading-snug { line-height: 1.3 !important; }
      .tracking-tight { letter-spacing: 0 !important; }
      .tracking-wide { letter-spacing: 0.02em !important; }
      .tracking-wider { letter-spacing: 0.04em !important; }
      .tracking-widest { letter-spacing: 0.08em !important; }
      .uppercase { text-transform: uppercase !important; }
      .italic { font-style: italic !important; }
      .whitespace-nowrap { white-space: nowrap !important; }

      /* Never clip item/customer names mid-word on printed receipts */
      .truncate {
        overflow: visible !important;
        text-overflow: clip !important;
        white-space: normal !important;
        word-break: break-word !important;
      }

      .w-full { width: 100% !important; }
      .w-1\\/2 { width: 52% !important; }
      .w-1\\/4 { width: 24% !important; }
      .w-1\\/6 { width: 16% !important; }
      .w-1\\/3 { width: 32% !important; }
      .w-24 { width: 96px !important; }
      .h-24 { height: 96px !important; }
      .mx-auto { margin-left: auto !important; margin-right: auto !important; }

      .border-b { border-bottom: 1.5px solid #000000 !important; }
      .border-b-2 { border-bottom: 2px solid #000000 !important; }
      .border-t { border-top: 1.5px solid #000000 !important; }
      .border-t-2 { border-top: 2px solid #000000 !important; }
      .border-y-2 { border-top: 2px solid #000000 !important; border-bottom: 2px solid #000000 !important; }
      .border-2 { border: 2px solid #000000 !important; }
      .border-dashed { border-style: dashed !important; }
      .border-dotted { border-style: dashed !important; }
      .border-black,
      .divide-black,
      .divide-black\\/30,
      .divide-black\\/40 { border-color: #000000 !important; }
      .rounded { border-radius: 2px !important; }

      .divide-y > * + * { border-top: 1px dashed #000000 !important; }

      .font-black { font-weight: 900 !important; }
      .font-bold { font-weight: 700 !important; }
      .font-mono {
        font-family: Arial, 'Segoe UI', 'Liberation Sans', sans-serif !important;
        font-variant-numeric: tabular-nums !important;
      }

      .space-y-0\\.5 > * + * { margin-top: 2px !important; }
      .space-y-1 > * + * { margin-top: 4px !important; }
      .my-1 { margin-top: 4px !important; margin-bottom: 4px !important; }
      .my-1\\.5 { margin-top: 5px !important; margin-bottom: 5px !important; }
      .my-2 { margin-top: 6px !important; margin-bottom: 6px !important; }
      .my-2\\.5 { margin-top: 8px !important; margin-bottom: 8px !important; }
      .mt-0\\.5 { margin-top: 2px !important; }
      .mt-1 { margin-top: 4px !important; }
      .mt-2 { margin-top: 6px !important; }
      .mt-3 { margin-top: 8px !important; }
      .mb-0\\.5 { margin-bottom: 2px !important; }
      .mb-1 { margin-bottom: 4px !important; }

      .p-1\\.5 { padding: 4px !important; }
      .pt-0\\.5 { padding-top: 2px !important; }
      .pt-1 { padding-top: 4px !important; }
      .pt-2 { padding-top: 6px !important; }
      .pt-3 { padding-top: 8px !important; }
      .pb-0\\.5 { padding-bottom: 2px !important; }
      .pb-1 { padding-bottom: 4px !important; }
      .pb-1\\.5 { padding-bottom: 5px !important; }
      .pb-2 { padding-bottom: 6px !important; }
      .pb-3 { padding-bottom: 8px !important; }
      .py-1 { padding-top: 3px !important; padding-bottom: 3px !important; }
      .py-1\\.5 { padding-top: 5px !important; padding-bottom: 5px !important; }
      .py-2 { padding-top: 6px !important; padding-bottom: 6px !important; }
      .py-2\\.5 { padding-top: 7px !important; padding-bottom: 7px !important; }
      .py-3 { padding-top: 8px !important; padding-bottom: 8px !important; }
      .py-5 { padding-top: 10px !important; padding-bottom: 10px !important; }
      .px-3 { padding-left: 4px !important; padding-right: 4px !important; }
      .px-4 { padding-left: 6px !important; padding-right: 6px !important; }

      /* Thermal-safe readable font minimums for 203 DPI Black Copper printheads */
      .text-\\[8px\\],
      .text-\\[9px\\] { font-size: 10.5px !important; }
      .text-\\[9\\.5px\\],
      .text-\\[10px\\] { font-size: 11px !important; }
      .text-\\[10\\.5px\\],
      .text-\\[11px\\] { font-size: 12px !important; }
      .text-xs { font-size: 12.5px !important; }
      .text-\\[13px\\] { font-size: 14px !important; }
      .text-sm { font-size: 15px !important; }
      .text-base { font-size: 17px !important; }

      img, svg {
        display: block !important;
        margin: 0 auto !important;
        max-width: 100% !important;
        object-fit: contain !important;
        mix-blend-mode: normal !important;
        visibility: visible !important;
        opacity: 1 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
    </style>
  </head>
  <body>
    <div id="printable-receipt" class="standalone-receipt-container receipt-print-area">
      ${receiptInnerHtml}
    </div>
    ${autoPrintScript}
  </body>
</html>`;
}

/**
 * Waits for all images & fonts inside a print document to finish loading/decoding.
 */
async function waitForDocumentAssets(doc: Document): Promise<void> {
  try {
    const imgs = Array.from(doc.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete && img.naturalWidth > 0) {
          return typeof img.decode === 'function' ? img.decode().catch(() => undefined) : Promise.resolve();
        }
        return new Promise<void>((resolve) => {
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 1500);
        });
      })
    );
  } catch {
    // Proceed even if decode throws
  }
}

/**
 * Off-screen exact-height iframe print mechanism:
 * Measures the EXACT rendered pixel height of the receipt after images load,
 * then writes `@page { size: 80mm <exactMm>mm; margin: 0; }` so Black Copper
 * printers cut right after the receipt instead of feeding 5 feet of blank paper.
 */
function printViaExactHeightIframe(invoiceNumber: string, elementId: string): boolean {
  try {
    const existing = document.getElementById('zyrog-thermal-print-iframe');
    if (existing) {
      existing.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'zyrog-thermal-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.left = '-10000px';
    iframe.style.top = '0px';
    iframe.style.width = '80mm';
    iframe.style.height = '120px';
    iframe.style.border = '0';
    iframe.style.opacity = '1';
    iframe.style.visibility = 'visible';
    iframe.style.pointerEvents = 'none';
    iframe.style.background = '#ffffff';
    document.body.appendChild(iframe);

    const win = iframe.contentWindow;
    const doc = win?.document;
    if (!doc || !win) {
      console.warn('[Printer]: Cannot access iframe document context.');
      return false;
    }

    const htmlContent = generateThermalReceiptHtml(invoiceNumber, elementId, false);
    doc.open();
    doc.write(htmlContent);
    doc.close();

    win.onafterprint = () => {
      setTimeout(() => {
        iframe.remove();
      }, 500);
    };

    waitForDocumentAssets(doc).then(() => {
      requestAnimationFrame(() => {
        const receiptNode = doc.getElementById('printable-receipt');
        if (receiptNode) {
          const measuredPx = Math.max(
            receiptNode.scrollHeight,
            Math.ceil(receiptNode.getBoundingClientRect().height)
          );
          // 96 CSS px = 25.4 mm; add neat 6mm bottom tear/cut clearance only (no giant blank feed!)
          const exactHeightMm = Math.max(40, Math.ceil((measuredPx * 25.4) / 96) + 6);

          const dynStyle = doc.getElementById('zyrog-dynamic-page-size');
          if (dynStyle) {
            dynStyle.textContent = `
              @page {
                size: 80mm ${exactHeightMm}mm;
                margin: 0mm !important;
              }
              html, body {
                width: 80mm !important;
                height: ${exactHeightMm}mm !important;
                max-height: ${exactHeightMm}mm !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: hidden !important;
              }
            `;
          }

          iframe.style.height = `${exactHeightMm}mm`;

          console.info('[ZYROG Thermal Printer]: Exact page size locked', {
            invoiceNumber,
            measuredPx,
            exactHeightMm,
          });
        }

        setTimeout(() => {
          try {
            win.scrollTo(0, 0);
            win.focus();
            win.print();
          } catch (err) {
            console.warn('[Printer]: iframe.print() error:', err);
          }
        }, 60);
      });
    });

    return true;
  } catch (err) {
    console.warn('[Printer]: printViaExactHeightIframe failed:', err);
    return false;
  }
}

/**
 * Primary thermal receipt print trigger.
 */
export function printThermalReceipt(options: PrintReceiptOptions): boolean {
  const invoiceNumber = options.invoiceNumber;
  const elementId = options.receiptElementId || 'printable-receipt';
  const el =
    document.getElementById(elementId) ||
    (document.querySelector('.receipt-print-area') as HTMLElement | null);

  if (!el) {
    console.error('[Printer Diagnostic]: Receipt element #' + elementId + ' not found in DOM.');
    return false;
  }

  const receiptText = el.textContent?.trim() || '';
  if (receiptText.length === 0) {
    console.error('[Printer Diagnostic]: Receipt element #' + elementId + ' is empty.');
    return false;
  }

  try {
    const iframePrinted = printViaExactHeightIframe(invoiceNumber, elementId);
    if (iframePrinted) {
      return true;
    }
    window.focus();
    window.print();
    return true;
  } catch (err) {
    console.warn('[Printer]: Print fallback error:', err);
    try {
      window.focus();
      window.print();
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Downloads a standalone 80mm printable HTML receipt file with exact auto-sizing script.
 */
export function downloadReceiptHtml(invoiceNumber: string, elementId: string = 'printable-receipt') {
  const content = generateThermalReceiptHtml(invoiceNumber, elementId, true);
  const blob = new Blob([content], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ZYROG-Receipt-${invoiceNumber}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
