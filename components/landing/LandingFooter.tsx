'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Laptop, Smartphone, Sparkles } from 'lucide-react';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';

export function LandingFooter() {
  const router = useRouter();
  const [monthlyInr, setMonthlyInr] = useState(99);
  const [yearlyInr, setYearlyInr] = useState(799);

  useEffect(() => {
    fetch('/api/subscriptions/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const m = d?.plans?.find((p: any) => p.id === 'monthly')?.priceInr;
        const y = d?.plans?.find((p: any) => p.id === 'yearly')?.priceInr;
        if (typeof m === 'number') setMonthlyInr(m);
        if (typeof y === 'number') setYearlyInr(y);
      })
      .catch(() => {});
  }, []);

  const yearlyPerMonth = Math.max(1, Math.round(yearlyInr / 12));

  return (
    <>
      {/* Merchant Call-To-Action Card (Web.dc.html dark ink card with lime CTA) */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 bg-[#F5F3EE]">
        <div className="max-w-7xl mx-auto">
          <div className="rounded-[32px] bg-[#0F0F0F] text-[#F5F3EE] p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-[1.5px] border-[#0F0F0F]">
            <div className="flex flex-col gap-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C8F53C] text-[#0F0F0F] text-xs font-bold w-fit">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Live Site in 67 Seconds</span>
              </div>
              <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-[-0.035em] leading-[1.1]">
                Own a local business?
              </h2>
              <p className="text-sm sm:text-base text-[#CFCDC6] leading-relaxed">
                Get a ready to use live site in just 67 seconds — starting at just ₹{monthlyInr}/month or ₹{yearlyInr}/year (~₹{yearlyPerMonth}/mo). Free forever for visiting customers.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0 w-full lg:w-auto">
              <button
                type="button"
                onClick={() => router.push('/auth/signup')}
                className="w-full sm:w-auto px-7 py-4 rounded-full bg-[#C8F53C] hover:bg-[#b8e62c] text-[#0F0F0F] font-bold text-sm sm:text-base transition-all active:scale-95"
              >
                List your business →
              </button>
              <Link
                href="/admin/live"
                className="w-full sm:w-auto px-6 py-4 rounded-full border-[1.5px] border-[#F5F3EE] hover:bg-white/10 text-[#F5F3EE] text-sm font-semibold transition-all text-center"
              >
                Open Merchant Portal
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Global Responsive Footer (Web.dc.html / Explore.dc.html) */}
      <footer className="bg-[#F5F3EE] text-[#55554F] py-12 text-xs border-t-[1.5px] border-[#0F0F0F]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="flex flex-col gap-3">
              <SnapShoppLogo size="md" />
              <p className="text-[#55554F] text-xs leading-relaxed">
                Shop in a snap. Get a ready to use live site in just 67 seconds — direct commerce for shops, cafes, clinics, salons, and local services.
              </p>
              <div className="inline-flex items-center gap-2 text-[#0F0F0F] font-semibold text-[11px] bg-[#C8F53C] border border-[#0F0F0F] px-2.5 py-1 rounded-full w-fit mt-1">
                <span className="w-2 h-2 rounded-full bg-[#0F0F0F]"></span>
                <span>0% Commission Local Commerce</span>
              </div>
            </div>

            <div>
              <h5 className="text-[#0F0F0F] font-bold text-xs uppercase tracking-wider mb-3">Quick Links</h5>
              <ul className="flex flex-col gap-2 font-medium">
                <li><a href="#directory" className="hover:text-[#0F0F0F] transition-colors">Explore Local Shops</a></li>
                <li><a href="#ai-finder" className="hover:text-[#0F0F0F] transition-colors">AI Local Finder</a></li>
                <li><a href="#map" className="hover:text-[#0F0F0F] transition-colors">Nearby Map &amp; Directions</a></li>
                <li><Link href="/subscribe" className="hover:text-[#0F0F0F] transition-colors">Membership Plans (₹{monthlyInr}/mo)</Link></li>
                <li><Link href="/onboarding/identity" className="hover:text-[#0F0F0F] transition-colors">Launch Your Shop</Link></li>
                <li><Link href="/admin/live" className="hover:text-[#0F0F0F] transition-colors">Merchant Dashboard</Link></li>
              </ul>
            </div>

            <div>
              <h5 className="text-[#0F0F0F] font-bold text-xs uppercase tracking-wider mb-3">Merchant Platform</h5>
              <ul className="flex flex-col gap-2 font-medium">
                <li><Link href="/auth/signup" className="hover:text-[#0F0F0F] transition-colors">Merchant Signup</Link></li>
                <li><Link href="/admin/live" className="hover:text-[#0F0F0F] transition-colors">Live Operations Queue</Link></li>
                <li><Link href="/admin/marketing" className="hover:text-[#0F0F0F] transition-colors">Web Push &amp; Loyalty</Link></li>
                <li><Link href="/dashboard/publish" className="hover:text-[#0F0F0F] transition-colors">Printable QR Tent Generator</Link></li>
              </ul>
            </div>

            <div>
              <h5 className="text-[#0F0F0F] font-bold text-xs uppercase tracking-wider mb-3">Cross-Platform PWA</h5>
              <p className="text-[#55554F] text-xs leading-relaxed mb-3">
                Install Snap Shopp on any desktop or mobile operating system:
              </p>
              <div className="flex flex-col gap-1.5 font-medium text-[#0F0F0F]">
                <span className="inline-flex items-center gap-1.5">
                  <Laptop className="w-3.5 h-3.5" /> Windows &amp; macOS Standalone
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5" /> Android &amp; iOS PWA
                </span>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-[#CFC7B4] flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#55554F]">
            <span>© 2026 Snap Shopp. Shop in a snap • Get a ready to use live site in just 67 seconds.</span>
            <div className="flex items-center gap-4">
              <a href="/manifest.json" className="hover:text-[#0F0F0F] transition-colors font-semibold">Web App Manifest</a>
              <span>•</span>
              <a href="/sw.js" className="hover:text-[#0F0F0F] transition-colors font-semibold">Service Worker</a>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
