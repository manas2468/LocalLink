'use client';

import React from 'react';
import { Layers, Calendar, TrendingUp, Bell, QrCode } from 'lucide-react';

export function ModuleGrid() {
  return (
    <section className="py-12 sm:py-16 bg-white border-y-[1.5px] border-[#0F0F0F]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
        <div className="text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F0F0F] uppercase tracking-wider">
            <Layers className="w-3.5 h-3.5" />
            <span>Modular Architecture + AI Builder</span>
          </div>
          <h2 className="font-display font-bold text-2xl sm:text-4xl text-[#0F0F0F] tracking-[-0.035em] mt-1">
            35+ Modules &amp; AI Custom Builder
          </h2>
          <p className="text-xs sm:text-sm text-[#55554F] mt-1">
            One platform powering cafes, salons, dental clinics, repair shops, staff attendance, payroll, and custom storefronts.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="p-5 bg-[#C8F53C] rounded-[22px] border-[1.5px] border-[#0F0F0F] flex flex-col gap-2">
            <div className="w-10 h-10 rounded-full bg-white border-[1.5px] border-[#0F0F0F] flex items-center justify-center text-[#0F0F0F] font-bold">
              <Calendar className="w-5 h-5" />
            </div>
            <h4 className="font-display font-bold text-base text-[#0F0F0F]">Availability Engine</h4>
            <p className="text-xs text-[#3B3B37] leading-relaxed">
              Timezone-safe slot booking with buffer times, conflict locks, and digital door PIN codes.
            </p>
          </div>

          <div className="p-5 bg-[#D9D2FF] rounded-[22px] border-[1.5px] border-[#0F0F0F] flex flex-col gap-2">
            <div className="w-10 h-10 rounded-full bg-white border-[1.5px] border-[#0F0F0F] flex items-center justify-center text-[#0F0F0F] font-bold">
              <TrendingUp className="w-5 h-5" />
            </div>
            <h4 className="font-display font-bold text-base text-[#0F0F0F]">Direct Payouts Engine</h4>
            <p className="text-xs text-[#3B3B37] leading-relaxed">
              Per-merchant UPI QR &amp; Razorpay routing with integer pricing and instant deposit splits.
            </p>
          </div>

          <div className="p-5 bg-[#FFD3C2] rounded-[22px] border-[1.5px] border-[#0F0F0F] flex flex-col gap-2">
            <div className="w-10 h-10 rounded-full bg-white border-[1.5px] border-[#0F0F0F] flex items-center justify-center text-[#0F0F0F] font-bold">
              <Bell className="w-5 h-5" />
            </div>
            <h4 className="font-display font-bold text-base text-[#0F0F0F]">Live Alerts &amp; Loyalty</h4>
            <p className="text-xs text-[#3B3B37] leading-relaxed">
              Instant order status notifications, WhatsApp updates, push broadcasts, and stamp punch cards.
            </p>
          </div>

          <div className="p-5 bg-[#F5F3EE] rounded-[22px] border-[1.5px] border-[#0F0F0F] flex flex-col gap-2">
            <div className="w-10 h-10 rounded-full bg-[#0F0F0F] flex items-center justify-center text-[#C8F53C] font-bold">
              <QrCode className="w-5 h-5" />
            </div>
            <h4 className="font-display font-bold text-base text-[#0F0F0F]">QR &amp; AI Custom Studio</h4>
            <p className="text-xs text-[#3B3B37] leading-relaxed">
              Printable A5 QR posters plus Gemini AI to build custom attendance, salary, or claim modules.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
