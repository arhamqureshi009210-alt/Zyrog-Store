import React, { useState } from 'react';
import { Copy, Check, QrCode, Smartphone } from 'lucide-react';

interface EasyPaisaQrCardProps {
  variant?: 'store' | 'pos';
}

const MERCHANT_NAME = 'ZYROG STORE';
const MERCHANT_TILL_ID = '991895183';
const QR_IMAGE_SRC = '/assets/aistudio/WhatsApp_Image_2026-12-23_at_5.04.58_AM_b08d3320.jpeg';

export const EasyPaisaQrCard: React.FC<EasyPaisaQrCardProps> = ({ variant = 'store' }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyTill = () => {
    void navigator.clipboard?.writeText(MERCHANT_TILL_ID);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (variant === 'pos') {
    return (
      <div className="p-3 bg-[#13060a] border border-emerald-500/35 rounded-xl space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-emerald-300 font-bold uppercase tracking-wider text-[10px]">
            <QrCode className="w-3.5 h-3.5" />
            <span>Easypaisa / Raast Merchant QR</span>
          </div>
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-200 font-semibold">
            {MERCHANT_NAME}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-28 h-36 rounded-lg overflow-hidden bg-white border border-emerald-400/30 shrink-0">
            <img
              src={QR_IMAGE_SRC}
              alt="ZYROG STORE Easypaisa Merchant QR"
              className="w-full h-full object-cover object-center"
            />
          </div>
          <div className="flex-1 min-w-0 space-y-2">
            <div>
              <span className="text-[10px] font-mono text-[#ff8fa3] block">
                Merchant Till Number
              </span>
              <span className="text-base font-mono font-bold text-white tracking-wider tabular-nums">
                {MERCHANT_TILL_ID}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyTill}
              className="min-h-[32px] px-2.5 rounded-lg bg-[#240c14] hover:bg-[#35111e] border border-[#4a1829] text-[11px] font-mono text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Till Copied' : 'Copy Till ID'}</span>
            </button>
            <p className="text-[10px] text-[#ffb3c1]/90 leading-snug">
              Scan with Easypaisa, JazzCash, Raast, or any banking app.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl p-4 sm:p-5 bg-[#F5FAF9] border border-[#062B2F]/16 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-[#062B2F] text-[#F2A63B] flex items-center justify-center">
            <Smartphone className="w-4 h-4" />
          </span>
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#062B2F] font-bold">
              Easypaisa · Raast Merchant QR
            </p>
            <p className="text-xs text-[#0E5960]">Account Title: {MERCHANT_NAME}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleCopyTill}
          className="min-h-[36px] px-3 rounded-xl bg-white border border-[#062B2F]/18 hover:border-[#062B2F] text-xs font-mono font-semibold text-[#062B2F] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Till Copied' : `Copy Till # ${MERCHANT_TILL_ID}`}</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="w-44 sm:w-40 aspect-[3/4] rounded-xl overflow-hidden bg-white border border-[#062B2F]/15 shadow-sm shrink-0">
          <img
            src={QR_IMAGE_SRC}
            alt="ZYROG STORE Easypaisa QR 991895183"
            className="w-full h-full object-cover object-center"
          />
        </div>
        <div className="space-y-2 text-center sm:text-left text-xs text-[#101819]/85">
          <p className="font-semibold text-sm text-[#062B2F]">
            Scan via Easypaisa, JazzCash, SadaPay, NayaPay, or any Pakistani banking app.
          </p>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#062B2F]/12 font-mono text-xs font-bold text-[#062B2F]">
            <span>Till ID:</span>
            <span className="tracking-wider">{MERCHANT_TILL_ID}</span>
          </div>
          <p className="text-xs text-[#0E5960]">
            After paying, copy the Transaction ID (TID) from your receipt and enter it in the proof box below.
          </p>
        </div>
      </div>
    </div>
  );
};
