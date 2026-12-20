'use client';

// ============================================================
// LocalLink — Production Marketplace & Landing Page (app/page.tsx)
// Fully Responsive: Native Laptop/Desktop (Wide) & Mobile (Touch)
// Installable PWA with AI Local Finder, Discovery Map & Directory
// ============================================================

import React, { useState, useEffect } from 'react';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { LandingHero } from '@/components/landing/LandingHero';
import { AiLocalFinder } from '@/components/landing/AiLocalFinder';
import { LocalDiscoveryMap } from '@/components/landing/LocalDiscoveryMap';
import { PwaShowcase } from '@/components/landing/PwaShowcase';
import { BusinessDirectory } from '@/components/landing/BusinessDirectory';
import { OrderLookup } from '@/components/landing/OrderLookup';
import { ComparisonTable } from '@/components/landing/ComparisonTable';
import { ModuleGrid } from '@/components/landing/ModuleGrid';
import { FaqSection } from '@/components/landing/FaqSection';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { DiscoveryBusiness } from '@/lib/services/discovery';

const BASE_CATEGORIES = [
  { key: 'all', label: 'All Businesses', icon: '🏪' },
  { key: 'studio', label: 'Studios & Creative', icon: '🎙️' },
  { key: 'health', label: 'Clinics & Care', icon: '🦷' },
  { key: 'fitness', label: 'Fitness & Gyms', icon: '🏋️' },
  { key: 'service', label: 'Home Services', icon: '🔧' },
  { key: 'property', label: 'Real Estate', icon: '🏢' },
  { key: 'salon', label: 'Salons & Grooming', icon: '💇' },
];

export default function HomePage() {
  const [businesses, setBusinesses] = useState<DiscoveryBusiness[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');
  const [selectedMapSlug, setSelectedMapSlug] = useState<string | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsInstalled(
        window.matchMedia('(display-mode: standalone)').matches ||
          (window.navigator as unknown as { standalone?: boolean }).standalone === true
      );
    }

    fetch('/api/businesses')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.businesses && Array.isArray(data.businesses)) {
          setBusinesses(data.businesses);
          setSelectedMapSlug((prev) => prev || data.businesses[0]?.slug || '');
        }
      })
      .catch(() => {
        setBusinesses([]);
      });
  }, []);

  const filteredBusinesses = businesses.filter((b) => {
    const matchesCat = selectedCat === 'all' || b.categoryKey === selectedCat;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      b.name.toLowerCase().includes(q) ||
      b.category.toLowerCase().includes(q) ||
      b.address.toLowerCase().includes(q) ||
      b.highlights.some((h) => h.toLowerCase().includes(q));
    return matchesCat && matchesSearch;
  });

  const handleFocusOnMap = (slug: string) => {
    setSelectedMapSlug(slug);
    const mapEl = document.getElementById('discovery-map');
    if (mapEl) {
      mapEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#F5F3EE] flex flex-col text-[#0F0F0F] font-sans">
      <LandingHeader isInstalled={isInstalled} />
      <LandingHero
        search={search}
        onSearchChange={setSearch}
        selectedCat={selectedCat}
        onSelectCat={setSelectedCat}
        categories={BASE_CATEGORIES}
      />
      <AiLocalFinder onFocusOnMap={handleFocusOnMap} />
      <LocalDiscoveryMap
        businesses={filteredBusinesses}
        selectedSlug={selectedMapSlug}
        onSelectBusiness={setSelectedMapSlug}
      />
      <BusinessDirectory businesses={filteredBusinesses} onFocusOnMap={handleFocusOnMap} />
      <PwaShowcase />
      <OrderLookup />
      <ComparisonTable />
      <ModuleGrid />
      <FaqSection />
      <LandingFooter />
    </div>
  );
}
