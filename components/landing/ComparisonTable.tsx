'use client';

import React from 'react';
import { TrendingUp, CheckCircle2, XCircle } from 'lucide-react';

const COMPARISON_ROWS = [
  {
    feature: 'Marketplace Commission',
    snapshopp: '0% Forever',
    aggregator: '15% – 30% per booking/order',
  },
  {
    feature: 'Customer Data Ownership',
    snapshopp: '100% Owned by Merchant',
    aggregator: 'Masked & locked to aggregator',
  },
  {
    feature: 'Payment Payouts',
    snapshopp: 'Instant UPI & Direct to Merchant',
    aggregator: 'Held 7–14 days before release',
  },
  {
    feature: 'Device Support & PWA',
    snapshopp: 'Native install on Laptop & Mobile',
    aggregator: 'Heavy 80MB App Store downloads only',
  },
  {
    feature: 'White-Label Custom Brand',
    snapshopp: 'Your custom storefront & colors',
    aggregator: 'Generic aggregator branding',
  },
];

export function ComparisonTable() {
  return (
    <section id="why-direct" className="py-12 sm:py-16 bg-[#F5F3EE]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
        <div className="text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F0F0F] uppercase tracking-wider">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Direct Commerce Advantage</span>
          </div>
          <h2 className="font-display font-bold text-2xl sm:text-4xl text-[#0F0F0F] tracking-[-0.035em] mt-1">
            Why Local Businesses &amp; Customers Win With Snap Shopp
          </h2>
          <p className="text-xs sm:text-sm text-[#55554F] mt-1">
            Aggregators charge up to 30% commission and hide customer data. Snap Shopp puts you in charge.
          </p>
        </div>

        {/* Mobile Cards */}
        <div className="grid grid-cols-1 gap-3 sm:hidden">
          {COMPARISON_ROWS.map((row) => (
            <div
              key={row.feature}
              className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[20px] p-4 flex flex-col gap-2"
            >
              <div className="text-xs font-bold text-[#0F0F0F]">{row.feature}</div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F0F0F] bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] rounded-xl px-3 py-2">
                <CheckCircle2 className="w-4 h-4 text-[#0F0F0F] shrink-0" />
                <span>Snap Shopp: {row.snapshopp}</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#55554F] bg-[#F5F3EE] border border-[#CFC7B4] rounded-xl px-3 py-2">
                <XCircle className="w-4 h-4 text-[#B03A2E] shrink-0" />
                <span>Aggregators: {row.aggregator}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop & Tablet Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full bg-white rounded-[24px] border-[1.5px] border-[#0F0F0F] overflow-hidden text-left text-xs">
            <thead className="bg-[#0F0F0F] text-[#F5F3EE] font-bold">
              <tr>
                <th className="p-4 sm:p-5">Feature</th>
                <th className="p-4 sm:p-5 bg-[#C8F53C] text-[#0F0F0F]">Snap Shopp Platform</th>
                <th className="p-4 sm:p-5 text-[#CFCDC6]">Traditional Aggregators</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E1D8] text-[#3B3B37] font-medium">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature}>
                  <td className="p-4 sm:p-5 font-bold text-[#0F0F0F]">{row.feature}</td>
                  <td className="p-4 sm:p-5 text-[#0F0F0F] font-bold bg-[#F5F3EE]">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-[#0F0F0F] shrink-0" />
                      <span>{row.snapshopp}</span>
                    </div>
                  </td>
                  <td className="p-4 sm:p-5 text-[#55554F]">{row.aggregator}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
