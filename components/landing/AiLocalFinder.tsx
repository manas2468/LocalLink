'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Search,
  MapPin,
  Star,
  ArrowRight,
  CheckCircle2,
  SlidersHorizontal,
  Loader2,
  Navigation,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { AiMatchedBusiness, ExtractedSearchFilters } from '@/lib/services/discovery';

interface AiLocalFinderProps {
  onFocusOnMap?: (slug: string) => void;
}

interface AiSearchResponse {
  query: string;
  aiMode: 'gemini' | 'fallback';
  dataSource: 'supabase' | 'demo-fallback';
  geminiConfigured: boolean;
  filters: ExtractedSearchFilters;
  summary: string;
  totalScanned: number;
  matches: AiMatchedBusiness[];
}

const SAMPLE_PROMPTS = [
  'Budget-friendly salon open today',
  'Local boutique near me',
  'Fresh food or dhaba nearby',
  'Shop with express pickup',
];

export function AiLocalFinder({ onFocusOnMap }: AiLocalFinderProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiSearchResponse | null>(null);

  const runSearch = async (inputQuery: string) => {
    const trimmed = inputQuery.trim();
    if (trimmed.length < 2) {
      setError('Enter at least 2 characters to ask the Smart Local Finder.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not process search');
      } else {
        setResult(data);
      }
    } catch {
      setError('Network error while contacting AI Local Finder.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query);
  };

  return (
    <section id="ai-finder" className="py-12 sm:py-16 bg-white border-b-[1.5px] border-[#0F0F0F]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[#0F0F0F] text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>AI Smart Local Finder</span>
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-4xl text-[#0F0F0F] tracking-[-0.035em] mt-1">
              Ask in Plain English, Matched to Real Verified Shops
            </h2>
            <p className="text-xs sm:text-sm text-[#55554F] mt-1 max-w-2xl">
              Extracts your category, area, budget, and timing intent first, then queries only verified database listings—never hallucinating shop names or prices.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Badge variant="emerald" hasDot>
              Grounded DB Search
            </Badge>
          </div>
        </div>

        {/* Search Form */}
        <form onSubmit={handleSubmit} className="bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] rounded-[24px] p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1 flex items-center bg-white border-[1.5px] border-[#0F0F0F] rounded-full px-4 focus-within:ring-2 focus-within:ring-[#C8F53C]">
              <Search className="w-4 h-4 text-[#0F0F0F] shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder='Try: "Find a budget-friendly gym under ₹500 open today"'
                className="w-full px-3 py-3 text-sm font-medium text-[#0F0F0F] placeholder:text-[#8A877D] bg-transparent outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 bg-[#C8F53C] hover:bg-[#b8e62c] disabled:opacity-60 border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] font-bold text-xs sm:text-sm rounded-full flex items-center justify-center gap-2 transition-all active:scale-95 shrink-0 min-h-[46px]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Ask Snap Shopp AI</span>
                </>
              )}
            </button>
          </div>

          {/* Sample Prompt Pills */}
          <div className="flex items-center gap-2 overflow-x-auto sm:flex-wrap no-scrollbar pb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#55554F] shrink-0">
              Try asking:
            </span>
            {SAMPLE_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setQuery(sample);
                  runSearch(sample);
                }}
                className="px-3.5 py-1.5 rounded-full bg-white border-[1.5px] border-[#0F0F0F] hover:bg-[#C8F53C] text-xs font-semibold text-[#0F0F0F] transition-all shrink-0 whitespace-nowrap"
              >
                {sample}
              </button>
            ))}
          </div>

          {error && (
            <div className="text-xs font-semibold text-[#7A1C1C] bg-[#FFD3C2] border-[1.5px] border-[#0F0F0F] rounded-2xl px-3.5 py-2">
              {error}
            </div>
          )}
        </form>

        {/* Results Panel */}
        {result && (
          <div className="bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] rounded-[24px] p-4 sm:p-6 flex flex-col gap-5">
            {/* Status + Extracted Filters */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#CFC7B4]">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border-[1.5px] border-[#0F0F0F] ${
                      result.aiMode === 'gemini'
                        ? 'bg-[#C8F53C] text-[#0F0F0F]'
                        : 'bg-[#D9D2FF] text-[#0F0F0F]'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {result.aiMode === 'gemini'
                      ? 'Gemini AI Intent + Verified DB'
                      : 'Smart Intent Fallback + Verified DB'}
                  </span>
                  <span className="text-[11px] font-semibold text-[#55554F]">
                    Matched from {result.totalScanned} local shop listings
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#0F0F0F] mt-1">{result.summary}</p>
              </div>

              {/* Extracted Filter Chips */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#55554F] mr-1">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Filters:
                </span>
                {result.filters.categoryKey && (
                  <span className="px-2.5 py-1 rounded-full bg-white border border-[#0F0F0F] text-xs font-bold text-[#0F0F0F]">
                    Category: {result.filters.categoryKey}
                  </span>
                )}
                {result.filters.area && (
                  <span className="px-2.5 py-1 rounded-full bg-white border border-[#0F0F0F] text-xs font-bold text-[#0F0F0F]">
                    Area: {result.filters.area}
                  </span>
                )}
                {result.filters.maxPriceInr !== null && (
                  <span className="px-2.5 py-1 rounded-full bg-white border border-[#0F0F0F] text-xs font-bold text-[#0F0F0F]">
                    Budget ≤ ₹{result.filters.maxPriceInr}
                  </span>
                )}
                {result.filters.openNow && (
                  <span className="px-2.5 py-1 rounded-full bg-[#C8F53C] border border-[#0F0F0F] text-xs font-bold text-[#0F0F0F]">
                    Open Today
                  </span>
                )}
                {!result.filters.categoryKey &&
                  !result.filters.area &&
                  result.filters.maxPriceInr === null &&
                  !result.filters.openNow && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-[#0F0F0F] text-xs font-semibold text-[#0F0F0F]">
                      Keyword Match
                    </span>
                  )}
              </div>
            </div>

            {/* Matched Cards */}
            {result.matches.length === 0 ? (
              <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[20px] p-8 text-center flex flex-col items-center gap-2">
                <p className="text-sm font-bold text-[#0F0F0F]">
                  No verified businesses matched all criteria.
                </p>
                <p className="text-xs text-[#55554F] max-w-md">
                  Try removing budget or area constraints, or browse all stores in the directory below.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {result.matches.map((match) => (
                  <div
                    key={match.slug}
                    className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[22px] p-4 flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition-transform"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="w-10 h-10 rounded-2xl bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] flex items-center justify-center text-xl shrink-0">
                            {match.icon}
                          </span>
                          <div>
                            <h3 className="font-display font-bold text-sm text-[#0F0F0F] leading-snug">
                              {match.name}
                            </h3>
                            <p className="text-xs text-[#55554F]">{match.category}</p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F0F0F] bg-[#F5F3EE] border border-[#0F0F0F] px-2 py-0.5 rounded-full shrink-0">
                          <Star className="w-3.5 h-3.5 text-[#0F0F0F] fill-[#C8F53C]" />
                          {match.rating}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs text-[#55554F]">
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="w-3.5 h-3.5 text-[#0F0F0F] shrink-0" />
                          <span className="truncate">{match.address}</span>
                        </span>
                        <span className="font-bold text-[#0F0F0F] shrink-0 ml-2">
                          {match.priceStarting}
                        </span>
                      </div>

                      {/* Grounded Match Reasons */}
                      <div className="bg-[#F5F3EE] border border-[#CFC7B4] rounded-2xl p-3 flex flex-col gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F0F0F]">
                          Why it matches
                        </span>
                        {match.matchReasons.map((reason, idx) => (
                          <div key={idx} className="flex items-start gap-1.5 text-xs text-[#3B3B37]">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#0F0F0F] shrink-0 mt-0.5" />
                            <span>{reason}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E4E1D8] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onFocusOnMap?.(match.slug)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-full border-[1.5px] border-[#0F0F0F] bg-white hover:bg-[#F5F3EE] text-xs font-bold text-[#0F0F0F] transition-all min-h-[36px]"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Map</span>
                      </button>

                      <Link
                        href={`/store/${match.slug}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0F0F0F] hover:bg-[#232320] text-[#C8F53C] text-xs font-bold transition-all min-h-[36px]"
                      >
                        <span>Visit Store</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
