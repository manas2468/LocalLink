'use client';

import React from 'react';
import Link from 'next/link';
import { Sparkles, Laptop, Smartphone, CheckCircle2, Download, ArrowRight } from 'lucide-react';
import { triggerPwaInstall } from '@/components/pwa/PwaInstallPrompt';

export function PwaShowcase() {
  return (
    <section id="pwa-section" className="py-12 bg-[#F5F3EE] border-b-[1.5px] border-[#0F0F0F]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#C8F53C] rounded-[28px] p-6 sm:p-10 border-[1.5px] border-[#0F0F0F] flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex flex-col gap-2.5 max-w-xl text-left">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0F0F0F] text-[#C8F53C] text-xs font-bold w-fit">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Installable Progressive Web App</span>
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0F0F0F] tracking-[-0.03em]">
              Add Snap Shopp to your home screen
            </h2>
            <p className="text-xs sm:text-sm text-[#0F0F0F]/85 leading-relaxed">
              Instant startup, offline browsing, zero app store download, and live order notifications on Windows, macOS, Android, and iPhone.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-bold text-[#0F0F0F]">
              <div className="flex items-center gap-1.5">
                <Laptop className="w-4 h-4" />
                <span>Laptop / PC Windowed</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Smartphone className="w-4 h-4" />
                <span>Android &amp; iOS Standalone</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Offline Ready</span>
              </div>
            </div>
          </div>

          {/* Install Action Card */}
          <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0 w-full md:w-auto">
            <button
              onClick={() => triggerPwaInstall()}
              className="w-full sm:w-auto px-6 py-3.5 bg-[#0F0F0F] hover:bg-[#232320] active:scale-95 text-[#C8F53C] font-bold text-sm rounded-full transition-all flex items-center justify-center gap-2 border-[1.5px] border-[#0F0F0F]"
            >
              <Download className="w-4 h-4" />
              <span>Install on This Device</span>
            </button>
            <Link
              href="/#directory"
              className="w-full sm:w-auto px-5 py-3.5 bg-white hover:bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] font-bold text-sm rounded-full transition-all flex items-center justify-center gap-1.5 text-center"
            >
              <span>Browse Local Shops</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
