'use client';

import React from 'react';
import Link from 'next/link';
import { Store, Star, MapPin, ArrowRight, Copy, Navigation } from 'lucide-react';
import { toast } from '@/stores/toastStore';

export interface BusinessItem {
  name: string;
  slug: string;
  category: string;
  categoryKey: string;
  icon: string;
  address: string;
  rating: number;
  reviewsCount: number;
  openStatus: string;
  highlights: string[];
  coverUrl: string;
  priceStarting: string;
}

interface BusinessDirectoryProps {
  businesses: BusinessItem[];
  onFocusOnMap?: (slug: string) => void;
}

const FALLBACK_TINTS = ['bg-[#C8F53C]', 'bg-[#D9D2FF]', 'bg-[#FFD3C2]', 'bg-[#BFF0D4]'];

export function BusinessDirectory({ businesses, onFocusOnMap }: BusinessDirectoryProps) {
  const copyStoreLink = (slug: string, name: string) => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(`${window.location.origin}/store/${slug}`);
      toast.success(`Copied ${name} storefront link!`);
    }
  };

  return (
    <section id="directory" className="py-12 sm:py-16 bg-white border-y-[1.5px] border-[#0F0F0F]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[#0F0F0F] text-xs font-bold uppercase tracking-wider">
              <Store className="w-4 h-4" />
              <span>Snap Shopp Directory</span>
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-4xl text-[#0F0F0F] tracking-[-0.035em] mt-1">
              Local shops right now ({businesses.length})
            </h2>
            <p className="text-xs sm:text-sm text-[#55554F] mt-0.5">
              Direct booking and order placement with zero middleman commissions.
            </p>
          </div>

          <span className="text-xs font-bold text-[#0F0F0F] bg-[#C8F53C] px-3.5 py-1.5 rounded-full border-[1.5px] border-[#0F0F0F] w-fit flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#0F0F0F]"></span>
            Direct Storefronts Open
          </span>
        </div>

        {businesses.length === 0 && (
          <div className="p-8 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] rounded-[24px] text-center flex flex-col items-center gap-3">
            <p className="text-sm font-bold text-[#0F0F0F]">No storefronts published yet</p>
            <p className="text-xs text-[#55554F] max-w-md">
              Launch your own local business storefront to appear in this neighborhood directory.
            </p>
          </div>
        )}

        {/* Directory Cards Grid (Explore.dc.html style) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {businesses.map((b, idx) => (
            <div
              key={b.slug}
              className="bg-[#FFFFFF] border-[1.5px] border-[#0F0F0F] rounded-[22px] overflow-hidden hover:-translate-y-1 transition-transform flex flex-col group"
            >
              {/* Cover Banner */}
              <div className={`relative h-44 w-full overflow-hidden border-b-[1.5px] border-[#0F0F0F] ${FALLBACK_TINTS[idx % FALLBACK_TINTS.length]}`}>
                <img
                  src={b.coverUrl}
                  alt={b.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-[#0F0F0F]/20" />

                {/* Top Badges */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                  <span className="px-3 py-1 rounded-full bg-white border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-xs font-bold flex items-center gap-1">
                    <span>{b.icon}</span>
                    <span>{b.category}</span>
                  </span>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      copyStoreLink(b.slug, b.name);
                    }}
                    className="p-2 rounded-full bg-white border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] hover:bg-[#C8F53C] transition-all"
                    title="Copy Storefront Link"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Rating & Price */}
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                  {b.reviewsCount > 0 ? (
                    <div className="flex items-center gap-1 text-xs font-bold bg-white border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] px-2.5 py-0.5 rounded-full">
                      <Star className="w-3.5 h-3.5 text-[#0F0F0F] fill-[#C8F53C]" />
                      <span>{b.rating}</span>
                      <span className="text-[#55554F]">({b.reviewsCount})</span>
                    </div>
                  ) : (
                    <div className="text-xs font-bold bg-white border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] px-2.5 py-0.5 rounded-full">
                      New Shop
                    </div>
                  )}
                  <span className="text-xs font-bold bg-[#0F0F0F] text-[#C8F53C] px-2.5 py-1 rounded-full">
                    {b.priceStarting}
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                <div>
                  <h3 className="font-display font-bold text-lg text-[#0F0F0F] leading-snug">
                    {b.name}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-[#55554F] mt-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0F0F0F] shrink-0" />
                    <span>{b.address}</span>
                  </div>

                  {/* Highlights */}
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {b.highlights.map((h, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-0.5 bg-[#F5F3EE] border border-[#0F0F0F]/20 text-[#0F0F0F] rounded-full text-xs font-semibold"
                      >
                        • {h}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="pt-3 border-t border-[#E4E1D8] flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[11px] font-bold text-[#0F0F0F]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0F0F0F]" />
                    {b.openStatus}
                  </span>

                  <div className="flex items-center gap-2">
                    {onFocusOnMap && (
                      <button
                        type="button"
                        onClick={() => onFocusOnMap(b.slug)}
                        className="p-2 rounded-full border-[1.5px] border-[#0F0F0F] bg-white text-[#0F0F0F] hover:bg-[#F5F3EE] transition-all"
                        title="Locate on Discovery Map"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <Link
                      href={`/store/${b.slug}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F0F0F] text-[#C8F53C] rounded-full text-xs font-bold hover:bg-[#232320] active:scale-95 transition-all"
                    >
                      <span>Visit Store</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
