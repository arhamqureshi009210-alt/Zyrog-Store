import React, { useState } from 'react';
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  Instagram,
  CheckCircle2,
  ArrowRight,
  Send,
  RotateCcw,
  Truck,
  Banknote,
  Building2,
  ShieldCheck,
} from 'lucide-react';
import { WebsiteConfig } from '../../types/storefront';
import { resolveProductImage, HERO_DEFAULT_IMAGE } from '../../utils/productAssets';
import { LineRevealHeading } from './StoreMotion';

export const StoreAboutView: React.FC<{
  config: WebsiteConfig;
  onNavigate: (path: string) => void;
}> = ({ config, onNavigate }) => {
  const img = resolveProductImage(config.heroBannerUrl) || HERO_DEFAULT_IMAGE;
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 space-y-12">
      <div className="rounded-3xl bg-[#062B2F] text-[#E8F1EF] border border-[#062B2F]/15 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#F2A63B] font-semibold">
            About ZYROG
          </p>
          <LineRevealHeading
            as="h1"
            lines={[config.aboutHeading || 'Concentrated Fragrance House']}
            className="text-3xl sm:text-5xl font-semibold leading-[1.06] text-[#E8F1EF]"
          />
          <p className="text-base leading-relaxed text-[#E8F1EF]/85">
            {config.aboutStory}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="min-h-[48px] inline-flex items-center gap-2 px-7 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer mt-2 transition-colors"
          >
            <span>Explore Our Scents</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        <div className="lg:col-span-6 aspect-[4/3] rounded-2xl overflow-hidden bg-[#0A373C] border border-[#E8F1EF]/15">
          <img
            src={img}
            alt="ZYROG Atelier"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { num: '01', title: config.aboutHighlightOneTitle, text: config.aboutHighlightOneText },
          { num: '02', title: config.aboutHighlightTwoTitle, text: config.aboutHighlightTwoText },
          { num: '03', title: config.aboutHighlightThreeTitle, text: config.aboutHighlightThreeText },
        ].map((item) => (
          <div
            key={item.num}
            className="rounded-3xl p-7 bg-white border border-[#062B2F]/12 space-y-3"
          >
            <span className="text-xs font-mono font-semibold tracking-[0.2em] text-[#6C5CE7]">
              {item.num}
            </span>
            <h2 className="font-serif text-3xl font-semibold text-[#101819]">
              {item.title}
            </h2>
            <p className="text-base leading-relaxed text-[#101819]/78">
              {item.text}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const StoreContactView: React.FC<{ config: WebsiteConfig }> = ({ config }) => {
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 space-y-10">
      <header className="space-y-3 max-w-2xl">
        <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#0E5960] font-semibold">
          Contact Us
        </p>
        <LineRevealHeading
          as="h1"
          lines={[config.contactHeading || 'Speak with the House']}
          className="text-3xl sm:text-5xl font-semibold text-[#101819]"
        />
        <p className="text-base text-[#101819]/75">{config.contactSubheading}</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-3">
          {[
            { icon: Phone, label: 'Phone / WhatsApp', value: config.contactPhone },
            { icon: Mail, label: 'Email', value: config.contactEmail },
            { icon: MapPin, label: 'Boutique Address', value: config.contactAddress },
            { icon: Clock, label: 'Opening Hours', value: config.contactHours },
            { icon: Instagram, label: 'Instagram', value: config.instagramHandle },
          ].map(({ icon: Icon, label, value }) => (
            <div
              key={label}
              className="flex items-start gap-4 p-4 rounded-2xl bg-white border border-[#062B2F]/12"
            >
              <div className="w-10 h-10 rounded-xl bg-[#E8F1EF] flex items-center justify-center text-[#062B2F] shrink-0">
                <Icon className="w-4 h-4 text-[#6C5CE7]" />
              </div>
              <div>
                <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#0E5960] font-semibold">
                  {label}
                </p>
                <p className="text-sm font-medium mt-0.5 text-[#101819]">{value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 rounded-3xl bg-white border border-[#062B2F]/12">
          {sent ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-4">
              <CheckCircle2 className="w-10 h-10 text-[#062B2F]" />
              <h2 className="font-serif text-3xl font-semibold text-[#101819]">Message Noted</h2>
              <p className="text-base text-[#101819]/75 max-w-md">
                Thank you for reaching out. For immediate scent advice or urgent delivery questions, please call or message us at {config.contactPhone}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setForm({ name: '', email: '', phone: '', message: '' });
                }}
                className="min-h-[44px] px-5 rounded-xl bg-[#062B2F] text-[#E8F1EF] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Send Another Inquiry</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <h2 className="font-serif text-3xl font-semibold text-[#101819]">
                Write to the Atelier
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#0E5960] font-semibold">
                    Name *
                  </span>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full min-h-[48px] px-4 rounded-xl text-sm bg-[#F5FAF9] border border-[#062B2F]/18 text-[#101819] focus:outline-none focus:border-[#6C5CE7]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#0E5960] font-semibold">
                    Phone
                  </span>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full min-h-[48px] px-4 rounded-xl text-sm bg-[#F5FAF9] border border-[#062B2F]/18 text-[#101819] focus:outline-none focus:border-[#6C5CE7]"
                  />
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#0E5960] font-semibold">
                  Email *
                </span>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full min-h-[48px] px-4 rounded-xl text-sm bg-[#F5FAF9] border border-[#062B2F]/18 text-[#101819] focus:outline-none focus:border-[#6C5CE7]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#0E5960] font-semibold">
                  Message *
                </span>
                <textarea
                  required
                  rows={4}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full p-4 rounded-xl text-sm bg-[#F5FAF9] border border-[#062B2F]/18 text-[#101819] focus:outline-none focus:border-[#6C5CE7] resize-none"
                />
              </label>
              <button
                type="submit"
                className="min-h-[48px] px-7 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer inline-flex items-center gap-2 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>Send Message</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const StoreShippingView: React.FC<{
  config: WebsiteConfig;
  onNavigate: (path: string) => void;
}> = ({ config, onNavigate }) => {
  const shippingFee = Number(config.shippingFeePkr || 250);
  const freeThreshold = Number(config.freeShippingThresholdPkr || 4000);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 space-y-8">
      <div className="rounded-3xl bg-[#062B2F] text-[#E8F1EF] p-8 sm:p-12 space-y-4">
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#0E5960] text-[#F2A63B] text-xs font-mono uppercase tracking-[0.18em]">
          <Truck className="w-4 h-4" />
          <span>Nationwide Dispatch</span>
        </span>
        <LineRevealHeading
          as="h1"
          lines={['Shipping & Delivery Across Pakistan']}
          className="text-3xl sm:text-5xl font-semibold text-[#E8F1EF]"
        />
        <p className="text-base text-[#E8F1EF]/85 max-w-2xl leading-relaxed">
          Every order is freshly bottled, packed in protective cushioning, and dispatched directly from our Lahore atelier.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[
          {
            Icon: Truck,
            title: 'Standard Delivery Fee',
            desc: `Flat Rs. ${shippingFee.toLocaleString()} nationwide delivery. Orders of Rs. ${freeThreshold.toLocaleString()} or more qualify automatically for complimentary delivery.`,
          },
          {
            Icon: Clock,
            title: 'Delivery Timelines',
            desc: 'Major cities (Lahore, Islamabad, Karachi, Rawalpindi) arrive in 1–3 working days. Nationwide regions take 3–5 working days.',
          },
          {
            Icon: Banknote,
            title: 'Cash on Delivery (COD)',
            desc:
              config.codEnabled !== false
                ? 'Inspect your sealed parcel and pay in cash directly to the courier upon delivery.'
                : 'Standard prepaid courier delivery.',
          },
          {
            Icon: Building2,
            title: 'Direct Bank Transfer',
            desc:
              config.bankTransferEnabled !== false
                ? config.bankTransferDetails ||
                  'Bank transfer account instructions are displayed cleanly at checkout with instant confirmation.'
                : 'Prepaid dispatch confirmed via support.',
          },
        ].map(({ Icon, title, desc }) => (
          <div key={title} className="rounded-3xl bg-white border border-[#062B2F]/12 p-6 sm:p-7 space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[#E8F1EF] flex items-center justify-center">
              <Icon className="w-5 h-5 text-[#6C5CE7]" />
            </div>
            <h2 className="font-serif text-2xl font-semibold text-[#101819]">{title}</h2>
            <p className="text-base text-[#101819]/78 leading-relaxed">{desc}</p>
          </div>
        ))}
      </div>

      <div className="rounded-3xl bg-[#F5FAF9] border border-[#062B2F]/12 p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[#062B2F] shrink-0 mt-0.5" />
          <div>
            <p className="font-serif text-2xl font-semibold text-[#101819]">
              7-Day Unopened Exchange Guarantee
            </p>
            <p className="text-sm text-[#101819]/75 mt-1">
              Scan the QR code on your receipt or use Track Order for instant verification.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="min-h-[44px] px-6 rounded-xl bg-[#F2A63B] hover:bg-[#f5b459] text-[#101819] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer inline-flex items-center gap-2 transition-colors"
          >
            <span>Shop Perfumes</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/track')}
            className="min-h-[44px] px-6 rounded-xl bg-[#062B2F] hover:bg-[#0E5960] text-[#E8F1EF] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer transition-colors"
          >
            Track Order
          </button>
        </div>
      </div>
    </div>
  );
};
