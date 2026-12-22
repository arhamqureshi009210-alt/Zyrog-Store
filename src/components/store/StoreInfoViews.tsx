import React, { useState } from 'react';
import { Phone, Mail, MapPin, Clock, Instagram, CheckCircle2, ArrowRight, Send, RotateCcw } from 'lucide-react';
import { WebsiteConfig } from '../../types/storefront';
import { resolveProductImage, HERO_DEFAULT_IMAGE } from '../../utils/productAssets';

export const StoreAboutView: React.FC<{
  config: WebsiteConfig;
  onNavigate: (path: string) => void;
}> = ({ config, onNavigate }) => {
  const img = resolveProductImage(config.heroBannerUrl) || HERO_DEFAULT_IMAGE;
  return (
    <div className="max-w-6xl mx-auto px-5 md:px-10 py-14 md:py-20 space-y-12">
      <div className="rounded-[2rem] bg-[#fff0f3] dark:bg-[#19070d] border border-[#590d22]/10 dark:border-[#ffccd5]/10 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-[11px] font-mono uppercase tracking-[0.26em] text-[#a4133c] dark:text-[#ff8fa3]">
            About ZYROG
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl font-medium leading-[1.06] text-[#2b0b15] dark:text-[#fff0f3]">
            {config.aboutHeading}
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-[#590d22]/85 dark:text-[#ffccd5]/85">
            {config.aboutStory}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] hover:bg-[#800f2f] text-[11px] font-semibold uppercase tracking-[0.18em] cursor-pointer mt-2 transition-colors"
          >
            <span>Explore Our Scents</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="lg:col-span-6 aspect-[4/3] rounded-2xl overflow-hidden shadow-lg">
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
            className="rounded-3xl p-7 bg-white dark:bg-[#1a0910] border border-[#590d22]/10 dark:border-[#ffccd5]/10 space-y-3"
          >
            <span className="text-[11px] font-mono tracking-[0.22em] text-[#a4133c] dark:text-[#ff8fa3]">
              {item.num}
            </span>
            <h2 className="font-serif text-3xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
              {item.title}
            </h2>
            <p className="text-sm leading-relaxed text-[#590d22]/80 dark:text-[#ffccd5]/80">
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
    <div className="max-w-6xl mx-auto px-5 md:px-10 py-14 md:py-20 space-y-10">
      <header className="space-y-3 max-w-2xl">
        <p className="text-[11px] font-mono uppercase tracking-[0.26em] text-[#a4133c] dark:text-[#ff8fa3]">
          Contact Us
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#2b0b15] dark:text-[#fff0f3]">
          {config.contactHeading}
        </h1>
        <p className="text-sm text-[#590d22]/80 dark:text-[#ffccd5]/80">{config.contactSubheading}</p>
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
              className="flex items-start gap-4 p-4 rounded-2xl bg-white dark:bg-[#1a0910] border border-[#590d22]/10 dark:border-[#ffccd5]/10"
            >
              <div className="w-9 h-9 rounded-xl bg-[#fff0f3] dark:bg-[#2a0f18] flex items-center justify-center text-[#a4133c] dark:text-[#ff8fa3] shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#800f2f] dark:text-[#ffb3c1]">
                  {label}
                </p>
                <p className="text-sm font-medium mt-0.5">{value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-7 p-7 sm:p-9 rounded-[2rem] bg-[#fff0f3] dark:bg-[#1a0910] border border-[#590d22]/10 dark:border-[#ffccd5]/10">
          {sent ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-4">
              <CheckCircle2 className="w-10 h-10 text-emerald-700 dark:text-emerald-400 stroke-[1.5]" />
              <h2 className="font-serif text-3xl">Message Noted</h2>
              <p className="text-sm text-[#590d22]/80 dark:text-[#ffccd5]/80 max-w-md">
                Thank you for reaching out. For immediate scent advice or urgent delivery questions, please call or message us at {config.contactPhone}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setForm({ name: '', email: '', phone: '', message: '' });
                }}
                className="text-xs uppercase tracking-[0.18em] text-[#a4133c] dark:text-[#ff8fa3] hover:underline cursor-pointer inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Send Another Inquiry</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <h2 className="font-serif text-3xl font-medium">Write to the Atelier</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#590d22] dark:text-[#ffccd5]">
                    Name *
                  </span>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl text-sm bg-white dark:bg-[#240b14] border border-[#590d22]/12 dark:border-[#ffccd5]/12 focus:outline-none focus:border-[#a4133c] dark:focus:border-[#ff8fa3]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#590d22] dark:text-[#ffccd5]">
                    Phone
                  </span>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl text-sm bg-white dark:bg-[#240b14] border border-[#590d22]/12 dark:border-[#ffccd5]/12 focus:outline-none focus:border-[#a4133c] dark:focus:border-[#ff8fa3]"
                  />
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#590d22] dark:text-[#ffccd5]">
                  Email *
                </span>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl text-sm bg-white dark:bg-[#240b14] border border-[#590d22]/12 dark:border-[#ffccd5]/12 focus:outline-none focus:border-[#a4133c] dark:focus:border-[#ff8fa3]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#590d22] dark:text-[#ffccd5]">
                  Message *
                </span>
                <textarea
                  required
                  rows={4}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl text-sm bg-white dark:bg-[#240b14] border border-[#590d22]/12 dark:border-[#ffccd5]/12 focus:outline-none focus:border-[#a4133c] dark:focus:border-[#ff8fa3] resize-none"
                />
              </label>
              <button
                type="submit"
                className="px-7 py-3.5 rounded-xl bg-[#590d22] text-[#fff0f3] dark:bg-[#a4133c] text-[11px] font-semibold uppercase tracking-[0.18em] cursor-pointer inline-flex items-center gap-2 hover:bg-[#800f2f] transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Message</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
