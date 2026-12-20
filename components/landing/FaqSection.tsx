'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: 'How do I install Snap Shopp on my laptop (Windows / Mac)?',
    a: 'Click the "Install App" button in the top navigation or click the install icon in your Chrome/Edge address bar. Snap Shopp installs as a standalone desktop window with offline support and instant notifications.',
  },
  {
    q: 'How do I install Snap Shopp on mobile (Android / iOS)?',
    a: 'On Android, tap "Install" on the bottom banner or through Chrome menu → "Install App". On iPhone, open Safari, tap Share, and select "Add to Home Screen". No App Store download needed!',
  },
  {
    q: 'How does Snap Shopp offer 0% commission?',
    a: 'Snap Shopp never acts as a middleman taking a cut of sales. Customer payments go directly to the merchant via UPI or Razorpay credentials linked to their store.',
  },
  {
    q: 'Does Snap Shopp work offline?',
    a: 'Yes! Snap Shopp includes a Service Worker and local cart/order tracking persistence so your cart, cached catalog, and order tickets stay accessible even if connectivity drops.',
  },
];

export function FaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  const toggle = (idx: number) => {
    setOpenIdx(openIdx === idx ? null : idx);
  };

  return (
    <section className="py-12 sm:py-16 bg-[#F5F3EE]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
        <div className="text-center">
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0F0F0F]">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-[#55554F] mt-1">
            Everything you need to know about Snap Shopp and PWA installation.
          </p>
        </div>

        <div className="flex flex-col gap-3 mt-4">
          {FAQS.map((faq, idx) => (
            <div
              key={idx}
              className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[20px] overflow-hidden transition-all"
            >
              <button
                onClick={() => toggle(idx)}
                className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left font-display font-bold text-sm text-[#0F0F0F]"
              >
                <span>{faq.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#0F0F0F] shrink-0 transition-transform ${
                    openIdx === idx ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openIdx === idx && (
                <div className="px-4 pb-4 sm:px-5 sm:pb-5 text-xs text-[#3B3B37] leading-relaxed border-t border-[#E4E1D8] pt-3">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
