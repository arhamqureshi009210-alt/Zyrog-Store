import React from 'react';
import {
  ShieldCheck,
  HelpCircle,
  FileText,
  RefreshCw,
  Phone,
  Mail,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { WebsiteConfig } from '../../types/storefront';
import { LineRevealHeading } from './StoreMotion';

interface LegalViewProps {
  config: WebsiteConfig;
  onNavigate: (path: string) => void;
}

const PageFrame: React.FC<{
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}> = ({ eyebrow, title, subtitle, icon, children }) => (
  <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 space-y-8">
    <div className="rounded-3xl bg-[#062B2F] text-[#E8F1EF] p-8 sm:p-12 space-y-4 border border-[#F2A63B]/20">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#0E5960] text-[#F2A63B] text-xs font-mono uppercase tracking-[0.18em]">
        {icon}
        <span>{eyebrow}</span>
      </div>
      <LineRevealHeading
        as="h1"
        lines={[title]}
        className="text-3xl sm:text-5xl font-semibold leading-[1.06] text-[#E8F1EF]"
      />
      <p className="text-base text-[#E8F1EF]/85 max-w-2xl leading-relaxed">
        {subtitle}
      </p>
    </div>

    <div className="space-y-5 text-base leading-relaxed text-[#101819]">
      {children}
    </div>
  </section>
);

const PolicyCard: React.FC<{ number?: string; title: string; children: React.ReactNode }> = ({
  number,
  title,
  children,
}) => (
  <article className="rounded-3xl bg-white border border-[#062B2F]/12 p-6 sm:p-8 space-y-2.5">
    <div className="flex items-baseline gap-3">
      {number && (
        <span className="text-xs font-mono font-semibold uppercase tracking-[0.18em] text-[#6C5CE7]">
          {number}
        </span>
      )}
      <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#101819]">
        {title}
      </h2>
    </div>
    <div className="text-base leading-relaxed text-[#101819]/80 space-y-2">
      {children}
    </div>
  </article>
);

export const StorePrivacyView: React.FC<LegalViewProps> = ({ config }) => (
  <PageFrame
    eyebrow="Legal & Data Care"
    title="Privacy Policy"
    subtitle="How ZYROG collects, protects, and uses your personal details across our online boutique and verified receipts."
    icon={<ShieldCheck className="w-4 h-4" />}
  >
    <PolicyCard number="01" title="Information We Collect">
      <p>
        When you place an order or submit a receipt return request, we collect only the details necessary to fulfill your request: your name, phone number, delivery address, optional email address, and purchased item details.
      </p>
    </PolicyCard>
    <PolicyCard number="02" title="QR Receipt Privacy Protection">
      <p>
        Scanning the QR code on your thermal slip opens a verified public receipt summary showing purchased fragrances, invoice code, and 7-day return eligibility. Full phone numbers, email addresses, and street addresses are never exposed publicly.
      </p>
    </PolicyCard>
    <PolicyCard number="03" title="Security & Storage">
      <p>
        All administrative credentials are cryptographically hashed using bcrypt, and order records are secured behind role-based access controls. We never sell or rent customer information to third parties.
      </p>
    </PolicyCard>
    <PolicyCard number="04" title="Contact Regarding Privacy">
      <p>
        For data deletion or correction requests, write to <strong>{config.contactEmail}</strong> or call <strong>{config.contactPhone}</strong>.
      </p>
    </PolicyCard>
  </PageFrame>
);

export const StoreSupportView: React.FC<LegalViewProps> = ({ config, onNavigate }) => (
  <PageFrame
    eyebrow="Client Concierge"
    title="Support & Help Center"
    subtitle="Need help with an order, fragrance selection, or a 7-day receipt return? Our team is ready to assist."
    icon={<HelpCircle className="w-4 h-4" />}
  >
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {[
        { Icon: Phone, label: 'Phone / WhatsApp', value: config.contactPhone, breakAll: false },
        { Icon: Mail, label: 'Email', value: config.contactEmail, breakAll: true },
        { Icon: Clock, label: 'Boutique Hours', value: config.contactHours, breakAll: false },
      ].map(({ Icon, label, value, breakAll }) => (
        <div
          key={label}
          className="rounded-2xl p-6 bg-white border border-[#062B2F]/12 space-y-2.5"
        >
          <span className="w-10 h-10 rounded-xl bg-[#E8F1EF] flex items-center justify-center text-[#062B2F]">
            <Icon className="w-4 h-4 text-[#6C5CE7]" />
          </span>
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#0E5960] font-semibold">
            {label}
          </p>
          <p className={`text-sm font-semibold text-[#101819] ${breakAll ? 'break-all' : ''}`}>
            {value}
          </p>
        </div>
      ))}
    </div>

    <div className="rounded-3xl bg-white border border-[#062B2F]/12 p-6 sm:p-8 space-y-5">
      <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#101819]">
        Frequently Asked Questions
      </h2>
      <div className="space-y-3">
        {[
          {
            q: 'How do I verify my receipt or request a return?',
            a: 'Simply scan the QR code printed on the bottom of your ZYROG thermal slip using your phone camera. If you are within 7 days of purchase, you can submit a return, exchange, or complaint directly from the verified page.',
          },
          {
            q: 'How long does Cash on Delivery take?',
            a: 'Orders within major cities typically arrive within 1–3 working days. Nationwide delivery takes 3–5 working days with real-time order status updates on our Track Order page.',
          },
          {
            q: 'Which bottle sizes are available?',
            a: 'Every official ZYROG extrait is offered in 18ML travel flacons, 30ML signature flacons, and 50ML collector flacons.',
          },
        ].map((faq) => (
          <div
            key={faq.q}
            className="rounded-2xl p-5 bg-[#F5FAF9] border border-[#062B2F]/10 space-y-1.5"
          >
            <p className="font-semibold text-[#101819]">{faq.q}</p>
            <p className="text-sm leading-relaxed text-[#101819]/78">{faq.a}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="button"
          onClick={() => onNavigate('/track')}
          className="min-h-[44px] rounded-xl px-6 bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <span>Track Order</span>
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/returns')}
          className="min-h-[44px] rounded-xl px-6 bg-[#062B2F] hover:bg-[#0E5960] text-[#E8F1EF] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <RefreshCw className="w-4 h-4 text-[#F2A63B]" />
          <span>Return Policy</span>
        </button>
      </div>
    </div>
  </PageFrame>
);

export const StoreReturnsView: React.FC<LegalViewProps> = ({ config, onNavigate }) => (
  <PageFrame
    eyebrow="Buyer Protection"
    title="7-Day Returns & Exchanges"
    subtitle="Every authentic ZYROG purchase includes a 7-day verification and care window accessible directly from your receipt QR code."
    icon={<RefreshCw className="w-4 h-4" />}
  >
    <PolicyCard number="01" title="Eligibility Window">
      <p>
        Unopened, sealed bottles and transit-damaged items may be exchanged or returned within <strong>7 calendar days</strong> of the purchase date printed on your verified invoice.
      </p>
    </PolicyCard>
    <PolicyCard number="02" title="How to Submit a Claim">
      <ol className="list-decimal pl-5 space-y-2">
        <li>
          Scan the short QR code printed at the bottom of your ZYROG slip (or visit{' '}
          <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#E8F1EF] text-[#062B2F]">
            /sale/your-invoice
          </span>
          ).
        </li>
        <li>Confirm the <strong>Verified Sale</strong> badge and remaining days in your 7-day care window.</li>
        <li>Select Return, Exchange, or Complaint, enter your contact phone, and submit. Our boutique care team will contact you promptly with your ticket ID.</li>
      </ol>
    </PolicyCard>
    <PolicyCard number="03" title="Exclusions">
      <p>
        Opened or heavily used bottles are not eligible for change-of-mind returns unless a defective atomizer or leaking seal is reported within 7 days of purchase. Need help? Call <strong>{config.contactPhone}</strong>.
      </p>
    </PolicyCard>
    <div className="pt-2">
      <button
        type="button"
        onClick={() => onNavigate('/support')}
        className="min-h-[44px] rounded-xl px-7 bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer transition-colors"
      >
        <span>Contact Support</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  </PageFrame>
);

export const StoreTermsView: React.FC<LegalViewProps> = ({ config }) => (
  <PageFrame
    eyebrow="Legal Notice"
    title="Terms of Service"
    subtitle="Clear terms governing orders, pricing, authenticity, and use of the ZYROG online boutique."
    icon={<FileText className="w-4 h-4" />}
  >
    <PolicyCard number="01" title="Pricing & Availability">
      <p>
        All prices are displayed in PKR (Rs.) for the exact selected bottle volume (18ML, 30ML, or 50ML). Stock availability updates dynamically as boutique and online orders are fulfilled.
      </p>
    </PolicyCard>
    <PolicyCard number="02" title="Orders & Payment">
      <p>
        Orders placed with Cash on Delivery (COD) are confirmed by our dispatch team prior to shipping. Providing accurate phone and street address details ensures timely delivery.
      </p>
    </PolicyCard>
    <PolicyCard number="03" title="Authenticity & Intellectual Property">
      <p>
        Every genuine {config.brandName || 'ZYROG'} purchase is issued with a verifiable invoice number and QR link. Brand logos, imagery, and 3D presentation assets belong exclusively to ZYROG.
      </p>
    </PolicyCard>
  </PageFrame>
);
