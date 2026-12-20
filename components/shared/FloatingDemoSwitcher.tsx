'use client';

// ============================================================
// Snap Shopp — Floating Demo Screen Switcher
// Rendered ONLY when explicitly on /demo route or with ?demo=true
// ============================================================

import React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const SCREENS = [
  { index: 1, name: 'Signup', path: '/auth/signup' },
  { index: 2, name: 'Identity', path: '/onboarding/identity' },
  { index: 3, name: 'Modules', path: '/onboarding/modules' },
  { index: 4, name: 'Catalog', path: '/onboarding/catalog' },
  { index: 5, name: 'Published', path: '/dashboard/publish' },
  { index: 6, name: 'Marketplace', path: '/' },
  { index: 7, name: 'Admin Live', path: '/admin/live' },
  { index: 8, name: 'Approvals', path: '/admin/approvals' },
  { index: 9, name: 'Admin Live', path: '/admin/live' },
  { index: 10, name: 'Marketing', path: '/admin/marketing' },
];

export function FloatingDemoSwitcher() {
  const router = useRouter();
  const pathname = usePathname();

  // Hide completely unless user is specifically on /demo route
  const isDemoRoute = pathname === '/demo';
  if (!isDemoRoute) {
    return null;
  }

  const currentScreen = SCREENS.find((s) => {
    if (s.path.includes('/order-status/')) {
      return pathname.includes('/order-status/');
    }
    return pathname === s.path;
  }) || SCREENS[0];

  const handlePrev = () => {
    const prevIdx = currentScreen.index > 1 ? currentScreen.index - 2 : SCREENS.length - 1;
    router.push(SCREENS[prevIdx].path);
  };

  const handleNext = () => {
    const nextIdx = currentScreen.index < SCREENS.length ? currentScreen.index : 0;
    router.push(SCREENS[nextIdx].path);
  };

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const chosen = SCREENS.find((s) => s.index === Number(e.target.value));
    if (chosen) {
      router.push(chosen.path);
    }
  };

  return (
    <div className="sticky top-2 z-50 flex justify-center w-full px-2 pointer-events-none mb-2">
      <div className="pointer-events-auto bg-[#0F0F0F] border-[1.5px] border-[#0F0F0F] shadow-md rounded-full px-2.5 py-1 flex items-center gap-1.5 text-xs font-semibold text-[#F5F3EE]">
        <button
          onClick={handlePrev}
          aria-label="Previous screen"
          className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-white/10 text-[#C8F53C] active:scale-95 transition-all"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <select
          value={currentScreen.index}
          onChange={handleChange}
          aria-label="Select screen"
          className="bg-transparent text-xs font-bold text-[#F5F3EE] border-none outline-none cursor-pointer py-0.5 px-1 pr-2 [&>option]:text-[#0F0F0F]"
        >
          {SCREENS.map((s) => (
            <option key={s.index} value={s.index}>
              Screen {s.index} of 10 · {s.name}
            </option>
          ))}
        </select>

        <button
          onClick={handleNext}
          aria-label="Next screen"
          className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-white/10 text-[#C8F53C] active:scale-95 transition-all"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
