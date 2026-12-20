'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { toast } from '@/stores/toastStore';

export function OrderLookup() {
  const router = useRouter();
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = token.trim();
    if (!clean) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(clean)}`);
      if (res.ok) {
        const data = await res.json();
        const slug = data?.tenant?.slug;
        if (slug) {
          router.push(`/store/${slug}/order-status/${encodeURIComponent(clean)}`);
          return;
        }
      }
      toast.error('Order ticket not found. Double check your token (e.g. ord_...).');
    } catch {
      toast.error('Could not look up that order ticket. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="track-order" className="py-12 bg-[#F5F3EE] border-b-[1.5px] border-[#0F0F0F]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex flex-col gap-2 max-w-md">
            <div className="flex items-center gap-2 text-[#0F0F0F] text-xs font-bold uppercase tracking-wider">
              <Clock className="w-4 h-4" />
              <span>Customer Self-Service</span>
            </div>
            <h3 className="font-display font-bold text-xl sm:text-2xl text-[#0F0F0F]">
              Track Order or Booking Ticket
            </h3>
            <p className="text-xs text-[#55554F] leading-relaxed">
              Enter your order token or ticket ID to view check-in PINs, live status alerts, and calendar passes:
            </p>
          </div>

          <form onSubmit={handleTrack} className="w-full md:w-auto flex-1 max-w-md flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder="Enter order token (e.g. ord_...)"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="flex-1 min-h-[46px] px-4 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] rounded-full text-xs font-mono font-semibold text-[#0F0F0F] outline-none focus:bg-white focus:ring-2 focus:ring-[#C8F53C]"
            />
            <Button type="submit" variant="primary" size="md" isLoading={loading} className="shrink-0">
              Track Ticket
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
}
