import React from 'react';
import { ShieldCheck, HelpCircle, FileText, RefreshCw, Phone, Mail, Clock, ArrowRight } from 'lucide-react';
import { WebsiteConfig } from '../../types/storefront';
import { MistButton } from './MistButton';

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
  <section className="max-w-5xl mx-auto px-5 md:px-10 py-10 md:py-16 space-y-8">
    <div className="rounded-[2rem] bg-gradient-to-br from-[#590d22] via-[#74112c] to-[#8f1637] dark:from-[#260912] dark:via-[#360c19] dark:to-[#1f070f] text-[#fff0f3] p-8 sm:p-12 shadow-[0_24px_60px_-28px_rgba(89,13,34,0.55)] space-y-4">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/12 text-[#ffccd5] text-[10px] font-mono uppercase tracking-[0.22em]">
        {icon}
        <span>{eyebrow}</span>
      </div>
      <h1 className="font-serif text-4xl md:text-5xl font-medium leading-[1.05] text-[#fff0f3]">
        {title}
      </h1>
      <p className="text-sm sm:text-base text-[#ffccd5]/85 max-w-2xl leading-relaxed">
        {subtitle}
      </p>
    </div>

    <div className="space-y-5 text-sm leading-relaxed text-[#3c0f1d] dark:text-[#ffccd5]/90">
      {children}
    </div>
  </section>
);

const PolicyCard: React.FC<{ number?: string; title: string; children: React.ReactNode }> = ({
  number,
  title,
  children,
}) => (
  <article className="rounded-3xl bg-white dark:bg-[#19080e] border border-[#590d22]/8 dark:border-[#ffccd5]/10 shadow-[0_8px_28px_-18px_rgba(89,13,34,0.18)] p-6 sm:p-8 space-y-2.5">
    <div className="flex items-baseline gap-3">
      {number && (
        <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#a4133c] dark:text-[#ff8fa3]">
          {number}
        </span>
      )}
      <h2 className="font-serif text-2xl sm:text-[26px] font-medium text-[#2b0b15] dark:text-[#fff0f3]">
        {title}
      </h2>
    </div>
    <div className="text-sm leading-relaxed text-[#590d22]/82 dark:text-[#ffccd5]/82 space-y-2">
      {children}
    </div>
  </article>
);

export const StorePrivacyView: React.FC<LegalViewProps> = ({ config }) => (
  <PageFrame
    eyebrow="Legal & Data Care"
    title="Privacy Policy"
    subtitle="How ZYROG collects, protects, and uses your personal details across our online boutique and verified receipts."
    icon={<ShieldCheck className="w-3.5 h-3.5" />}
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
    icon={<HelpCircle className="w-3.5 h-3.5" />}
  >
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {[
        { Icon: Phone, label: 'Phone / WhatsApp', value: config.contactPhone, breakAll: false },
        { Icon: Mail, label: 'Email', value: config.contactEmail, breakAll: true },
        { Icon: Clock, label: 'Boutique Hours', value: config.contactHours, breakAll: false },
      ].map(({ Icon, label, value, breakAll }) => (
        <div
          key={label}
          className="rounded-2xl p-6 bg-white dark:bg-[#19080e] border border-[#590d22]/8 dark:border-[#ffccd5]/10 shadow-[0_8px_28px_-18px_rgba(89,13,34,0.18)] space-y-2.5"
        >
          <span className="w-9 h-9 rounded-xl bg-[#fff0f3] dark:bg-[#2a0f18] flex items-center justify-center text-[#a4133c] dark:text-[#ff8fa3]">
            <Icon className="w-4 h-4" />
          </span>
          <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#800f2f] dark:text-[#ffb3c1]">
            {label}
          </p>
          <p className={`text-sm font-semibold text-[#2b0b15] dark:text-[#fff0f3] ${breakAll ? 'break-all' : ''}`}>
            {value}
          </p>
        </div>
      ))}
    </div>

    <div className="rounded-3xl bg-white dark:bg-[#19080e] border border-[#590d22]/8 dark:border-[#ffccd5]/10 shadow-[0_8px_28px_-18px_rgba(89,13,34,0.18)] p-6 sm:p-8 space-y-5">
      <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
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
            className="rounded-2xl p-5 bg-[#fff5f7] dark:bg-[#220b12] border border-[#590d22]/8 dark:border-[#ffccd5]/10 space-y-1.5"
          >
            <p className="font-semibold text-[#2b0b15] dark:text-[#fff0f3]">{faq.q}</p>
            <p className="text-xs sm:text-sm leading-relaxed text-[#590d22]/78 dark:text-[#ffccd5]/78">{faq.a}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <MistButton
          variant="primary"
          onClick={() => onNavigate('/track')}
          className="rounded-xl px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.18em]"
        >
          <span>Track Order</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </MistButton>
        <MistButton
          variant="secondary"
          onClick={() => onNavigate('/returns')}
          className="rounded-xl px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.18em]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Return Policy</span>
        </MistButton>
      </div>
    </div>
  </PageFrame>
);

export const StoreReturnsView: React.FC<LegalViewProps> = ({ config, onNavigate }) => (
  <PageFrame
    eyebrow="Buyer Protection"
    title="7-Day Returns & Exchanges"
    subtitle="Every authentic ZYROG purchase includes a 7-day verification and care window accessible directly from your receipt QR code."
    icon={<RefreshCw className="w-3.5 h-3.5" />}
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
          <span className="font-mono text-xs px-1.5 py-0.5 rounded-md bg-[#fff0f3] dark:bg-[#2a0f18]">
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
      <MistButton
        variant="primary"
        onClick={() => onNavigate('/support')}
        className="rounded-xl px-7 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em]"
      >
        <span>Contact Support</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </MistButton>
    </div>
  </PageFrame>
);

export const StoreTermsView: React.FC<LegalViewProps> = ({ config }) => (
  <PageFrame
    eyebrow="Legal Notice"
    title="Terms of Service"
    subtitle="Clear terms governing orders, pricing, authenticity, and use of the ZYROG online boutique."
    icon={<FileText className="w-3.5 h-3.5" />}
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
