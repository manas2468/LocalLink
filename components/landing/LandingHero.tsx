'use client';

import React from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';

interface CategoryOption {
  key: string;
  label: string;
  icon: string;
}

interface LandingHeroProps {
  search: string;
  onSearchChange: (value: string) => void;
  selectedCat: string;
  onSelectCat: (category: string) => void;
  categories: CategoryOption[];
}

export function LandingHero({
  search,
  onSearchChange,
  selectedCat,
  onSelectCat,
  categories,
}: LandingHeroProps) {
  const scrollToDirectory = () => {
    const el = document.getElementById('directory');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="relative overflow-hidden bg-[#F5F3EE] border-b-[1.5px] border-[#0F0F0F] pt-6 pb-8 sm:pt-14 sm:pb-16">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 flex flex-col gap-7 sm:gap-10">
        {/* Asymmetric Hero (Web.dc.html aesthetic) */}
        <div className="flex flex-col lg:flex-row items-center gap-7 sm:gap-10 lg:gap-12">
          {/* Left Copy & Search */}
          <div className="flex-1 min-w-0 flex flex-col items-start gap-4 sm:gap-5 w-full">
            <span className="inline-flex items-center h-8 sm:h-9 px-3 sm:px-3.5 rounded-full border-[1.5px] border-[#0F0F0F] bg-[#C8F53C] text-[11px] sm:text-sm font-bold text-[#0F0F0F]">
              ⚡ Shop in a Snap • 0% Commission
            </span>

            <h1 className="font-display font-bold text-[2.1rem] sm:text-6xl text-[#0F0F0F] tracking-[-0.045em] leading-[1.04]">
              Your business. Your website. One tap.
            </h1>

            <p className="text-base sm:text-xl font-bold text-[#0F0F0F] tracking-tight leading-snug max-w-xl">
              Get a ready to use live site in just 67 seconds.
            </p>

            <p className="text-sm sm:text-base text-[#3B3B37] leading-relaxed max-w-xl">
              Every local shop, salon, cafe, and clinic gets an installable website, QR kit, and AI dashboard on <b>Snap Shopp</b>. Customers discover, book, and pay directly in one place.
            </p>

            {/* Primary CTAs */}
            <div className="grid grid-cols-2 sm:flex gap-2.5 sm:gap-3 pt-1 w-full sm:w-auto">
              <Link
                href="/auth/signup"
                className="inline-flex items-center justify-center px-3 sm:px-7 py-3 sm:py-3.5 rounded-full bg-[#C8F53C] hover:bg-[#b8e62c] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] font-bold text-xs sm:text-base transition-all active:scale-[0.98] text-center whitespace-nowrap"
              >
                Create my website
              </Link>
              <button
                type="button"
                onClick={scrollToDirectory}
                className="inline-flex items-center justify-center px-3 sm:px-7 py-3 sm:py-3.5 rounded-full bg-white hover:bg-[#EDE9DE] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] font-bold text-xs sm:text-base transition-all active:scale-[0.98] text-center whitespace-nowrap"
              >
                Browse places
              </button>
            </div>

            {/* Interactive Search Bar (Main.dc.html / Explore.dc.html pill style) */}
            <div className="w-full max-w-xl pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-0 bg-white border-[1.5px] border-[#0F0F0F] rounded-[26px] p-1.5 focus-within:ring-2 focus-within:ring-[#C8F53C]">
                <div className="flex items-center flex-1 min-w-0">
                  <Search className="w-5 h-5 ml-3 text-[#0F0F0F] shrink-0" />
                  <input
                    type="text"
                    placeholder="Search chai, salon, gym, dentist..."
                    value={search}
                    onChange={(e) => onSearchChange(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm sm:text-base font-medium text-[#0F0F0F] placeholder:text-[#8A877D] bg-transparent outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={scrollToDirectory}
                  className="w-full sm:w-auto px-6 py-2.5 bg-[#0F0F0F] hover:bg-[#232320] text-[#C8F53C] font-semibold text-xs sm:text-sm rounded-full shrink-0 transition-all min-h-[42px]"
                >
                  Find Local
                </button>
              </div>
            </div>
          </div>

          {/* Right Staggered Graphic Showcase Grid (Web.dc.html) */}
          <div className="w-full lg:w-[440px] shrink-0 grid grid-cols-2 gap-2.5 sm:gap-4 pt-1 lg:pt-0">
            <button
              type="button"
              onClick={() => {
                onSelectCat('studio');
                scrollToDirectory();
              }}
              className="aspect-[1/1.02] sm:aspect-[1/1.05] rounded-[22px] sm:rounded-[28px] bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] p-3.5 sm:p-5 flex flex-col justify-between text-left hover:-translate-y-1 transition-transform"
            >
              <span className="self-start px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#0F0F0F] text-[#C8F53C] text-[10px] sm:text-[11px] font-bold">
                Cafes &amp; Eats
              </span>
              <span className="font-display font-bold text-2xl sm:text-4xl tracking-[-0.04em] text-[#0F0F0F]">
                Chai
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectCat('salon');
                scrollToDirectory();
              }}
              className="aspect-[1/1.02] sm:aspect-[1/1.05] rounded-[22px] sm:rounded-[28px] bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] p-3.5 sm:p-5 flex flex-col justify-between text-left sm:mt-6 hover:-translate-y-1 transition-transform"
            >
              <span className="self-start px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-white border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-[10px] sm:text-[11px] font-bold">
                Salons &amp; Spas
              </span>
              <span className="font-display font-bold text-2xl sm:text-4xl tracking-[-0.04em] text-[#0F0F0F]">
                Fades
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectCat('fitness');
                scrollToDirectory();
              }}
              className="aspect-[1/1.02] sm:aspect-[1/1.05] rounded-[22px] sm:rounded-[28px] bg-[#FFD3C2] border-[1.5px] border-[#0F0F0F] p-3.5 sm:p-5 flex flex-col justify-between text-left sm:-mt-6 hover:-translate-y-1 transition-transform"
            >
              <span className="self-start px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-white border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-[10px] sm:text-[11px] font-bold">
                Gyms &amp; Clinics
              </span>
              <span className="font-display font-bold text-2xl sm:text-4xl tracking-[-0.04em] text-[#0F0F0F]">
                Fitness
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectCat('service');
                scrollToDirectory();
              }}
              className="aspect-[1/1.02] sm:aspect-[1/1.05] rounded-[22px] sm:rounded-[28px] bg-[#0F0F0F] border-[1.5px] border-[#0F0F0F] p-3.5 sm:p-5 flex flex-col justify-between text-left hover:-translate-y-1 transition-transform"
            >
              <span className="self-start px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#C8F53C] text-[#0F0F0F] text-[10px] sm:text-[11px] font-bold">
                Repairs &amp; Home
              </span>
              <span className="font-display font-bold text-2xl sm:text-4xl tracking-[-0.04em] text-[#C8F53C]">
                Fixes
              </span>
            </button>
          </div>
        </div>

        {/* Category Pills Strip */}
        <div className="flex items-center justify-start gap-2 overflow-x-auto sm:flex-wrap no-scrollbar pb-1 pt-2 border-t border-[#CFC7B4]">
          {categories.map((c) => {
            const isSelected = selectedCat === c.key;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => {
                  onSelectCat(c.key);
                  scrollToDirectory();
                }}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all border-[1.5px] border-[#0F0F0F] shrink-0 ${
                  isSelected
                    ? 'bg-[#0F0F0F] text-[#C8F53C]'
                    : 'bg-white text-[#0F0F0F] hover:bg-[#EDE9DE]'
                }`}
              >
                <span>{c.icon}</span>
                <span>{c.label}</span>
              </button>
            );
          })}
        </div>

        {/* Key Value Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
          <div className="flex flex-col items-start p-4 bg-[#C8F53C] rounded-[20px] border-[1.5px] border-[#0F0F0F]">
            <span className="font-display font-bold text-[#0F0F0F] text-xl">0%</span>
            <span className="text-xs font-bold text-[#0F0F0F] mt-0.5">Commission Fee</span>
            <span className="text-[11px] text-[#3B3B37]">Direct to merchant</span>
          </div>
          <div className="flex flex-col items-start p-4 bg-white rounded-[20px] border-[1.5px] border-[#0F0F0F]">
            <span className="font-display font-bold text-[#0F0F0F] text-xl">67s</span>
            <span className="text-xs font-bold text-[#0F0F0F] mt-0.5">Live Website</span>
            <span className="text-[11px] text-[#55554F]">Ready to use fast</span>
          </div>
          <div className="flex flex-col items-start p-4 bg-[#D9D2FF] rounded-[20px] border-[1.5px] border-[#0F0F0F]">
            <span className="font-display font-bold text-[#0F0F0F] text-xl">PWA</span>
            <span className="text-xs font-bold text-[#0F0F0F] mt-0.5">Mobile &amp; Laptop</span>
            <span className="text-[11px] text-[#3B3B37]">Install with 1 click</span>
          </div>
          <div className="flex flex-col items-start p-4 bg-[#FFD3C2] rounded-[20px] border-[1.5px] border-[#0F0F0F]">
            <span className="font-display font-bold text-[#0F0F0F] text-xl">AI Tools</span>
            <span className="text-xs font-bold text-[#0F0F0F] mt-0.5">Custom Modules</span>
            <span className="text-[11px] text-[#3B3B37]">Build any feature</span>
          </div>
        </div>
      </div>
    </section>
  );
}
