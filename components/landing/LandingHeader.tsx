'use client';

import React from 'react';
import Link from 'next/link';
import { Download, CheckCircle2, Sparkles, MapPin, Store, LayoutDashboard } from 'lucide-react';
import { triggerPwaInstall } from '@/components/pwa/PwaInstallPrompt';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';

export function LandingHeader({ isInstalled }: { isInstalled: boolean }) {
  return (
    <header className="sticky top-0 z-40 bg-[#F5F3EE]/95 backdrop-blur-md border-b-[1.5px] border-[#0F0F0F]">
      {/* Primary Top Bar — Cleanly Fits 360px+ Phones Without Cramping or Hamburger Menu */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
        <Link href="/" className="flex items-center shrink-0 min-w-0">
          <SnapShoppLogo size="sm" className="sm:text-2xl" />
        </Link>

        {/* Desktop Inline Navigation */}
        <nav className="hidden md:flex items-center gap-5 text-xs font-semibold text-[#3B3B37]">
          <a href="#ai-finder" className="hover:text-[#0F0F0F] transition-colors flex items-center gap-1.5">
            <span>AI Finder</span>
            <span className="bg-[#C8F53C] border border-[#0F0F0F] text-[#0F0F0F] text-[10px] px-2 py-0.5 rounded-full font-bold">
              AI
            </span>
          </a>
          <a href="#discovery-map" className="hover:text-[#0F0F0F] transition-colors">
            Discovery Map
          </a>
          <a href="#directory" className="hover:text-[#0F0F0F] transition-colors">
            Explore
          </a>
          <a href="#pwa-section" className="hover:text-[#0F0F0F] transition-colors flex items-center gap-1.5">
            <span>PWA</span>
            <span className="bg-[#D9D2FF] border border-[#0F0F0F] text-[#0F0F0F] text-[10px] px-2 py-0.5 rounded-full font-bold">
              Install
            </span>
          </a>
        </nav>

        {/* Action CTAs */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => triggerPwaInstall()}
            className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-bold transition-all border-[1.5px] border-[#0F0F0F] min-h-[34px] sm:min-h-[38px] whitespace-nowrap ${
              isInstalled
                ? 'bg-[#C8F53C] text-[#0F0F0F]'
                : 'bg-white hover:bg-[#EDE9DE] text-[#0F0F0F]'
            }`}
            title="Install Snap Shopp App"
          >
            {isInstalled ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0F0F0F] shrink-0" />
                <span>Installed</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5 text-[#0F0F0F] shrink-0" />
                <span className="hidden sm:inline">Install App</span>
                <span className="sm:hidden">Install</span>
              </>
            )}
          </button>

          <Link
            href="/admin/live"
            className="hidden md:inline-flex px-3.5 py-2 rounded-full border-[1.5px] border-[#0F0F0F] bg-white text-xs font-semibold text-[#0F0F0F] hover:bg-[#EDE9DE] transition-all min-h-[38px] items-center whitespace-nowrap"
          >
            Merchant Portal
          </Link>

          <Link
            href="/auth/signup"
            className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-[#0F0F0F] hover:bg-[#232320] text-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[11px] sm:text-xs font-bold active:scale-95 transition-all min-h-[34px] sm:min-h-[38px] inline-flex items-center whitespace-nowrap"
          >
            <span className="hidden sm:inline">List your business</span>
            <span className="sm:hidden">+ Add Shop</span>
          </Link>
        </div>
      </div>

      {/* Mobile Always-Visible Quick Bar (No 3-Line Menu Needed) */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden border-t border-[#0F0F0F]/15 px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-[#F5F3EE]"
      >
        <a
          href="#ai-finder"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-[11px] font-bold whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3 h-3" />
          <span>AI Finder</span>
        </a>
        <a
          href="#discovery-map"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-[11px] font-bold whitespace-nowrap shrink-0"
        >
          <MapPin className="w-3 h-3" />
          <span>Map</span>
        </a>
        <a
          href="#directory"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-[11px] font-bold whitespace-nowrap shrink-0"
        >
          <Store className="w-3 h-3" />
          <span>Shops</span>
        </a>
        <Link
          href="/admin/live"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-[11px] font-bold whitespace-nowrap shrink-0"
        >
          <LayoutDashboard className="w-3 h-3" />
          <span>Merchant</span>
        </Link>
      </nav>
    </header>
  );
}
