'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Download, CheckCircle2, Menu, X, Sparkles, MapPin, Store } from 'lucide-react';
import { triggerPwaInstall } from '@/components/pwa/PwaInstallPrompt';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';

export function LandingHeader({ isInstalled }: { isInstalled: boolean }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-[#F5F3EE]/95 backdrop-blur-md border-b-[1.5px] border-[#0F0F0F]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0 min-w-0">
          <SnapShoppLogo size="md" />
        </Link>

        {/* Desktop Nav */}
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
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => triggerPwaInstall()}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-all border-[1.5px] border-[#0F0F0F] min-h-[38px] ${
              isInstalled
                ? 'bg-[#C8F53C] text-[#0F0F0F]'
                : 'bg-white hover:bg-[#EDE9DE] text-[#0F0F0F]'
            }`}
            title="Install Snap Shopp App"
          >
            {isInstalled ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0F0F0F]" />
                <span className="hidden sm:inline">Installed</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5 text-[#0F0F0F]" />
                <span className="hidden sm:inline">Install App</span>
                <span className="sm:hidden">Install</span>
              </>
            )}
          </button>

          <Link
            href="/admin/live"
            className="hidden md:inline-flex px-3.5 py-2 rounded-full border-[1.5px] border-[#0F0F0F] bg-white text-xs font-semibold text-[#0F0F0F] hover:bg-[#EDE9DE] transition-all min-h-[38px] items-center"
          >
            Merchant Portal
          </Link>

          <Link
            href="/auth/signup"
            className="px-4 py-2 rounded-full bg-[#0F0F0F] hover:bg-[#232320] text-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-xs font-semibold active:scale-95 transition-all min-h-[38px] inline-flex items-center"
          >
            List your business
          </Link>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 rounded-full border-[1.5px] border-[#0F0F0F] bg-white text-[#0F0F0F] hover:bg-[#EDE9DE] min-h-[38px] min-w-[38px] flex items-center justify-center"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#F5F3EE] border-t-[1.5px] border-[#0F0F0F] px-4 py-3 flex flex-col gap-2 shadow-lg">
          <a
            href="#ai-finder"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-xs font-bold"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> AI Smart Local Finder
            </span>
            <span className="text-[10px] bg-[#0F0F0F] text-[#C8F53C] px-2 py-0.5 rounded-full">AI</span>
          </a>
          <a
            href="#discovery-map"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-xs font-bold"
          >
            <MapPin className="w-4 h-4" /> Interactive Discovery Map
          </a>
          <a
            href="#directory"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-xs font-bold"
          >
            <Store className="w-4 h-4" /> Explore Local Businesses
          </a>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#CFC7B4] mt-1">
            <Link
              href="/admin/live"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-full border-[1.5px] border-[#0F0F0F] bg-white text-center text-xs font-bold text-[#0F0F0F]"
            >
              Merchant Portal
            </Link>
            <Link
              href="/auth/signup"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-full border-[1.5px] border-[#0F0F0F] bg-[#0F0F0F] text-[#C8F53C] text-center text-xs font-bold flex items-center justify-center"
            >
              List your business
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
