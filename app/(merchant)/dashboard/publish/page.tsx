'use client';

// ============================================================
// Snap Shopp — Screen 5: Published & QR Kit (/dashboard/publish)
// ============================================================

import React, { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import confetti from 'canvas-confetti';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { generateTableTentPdf } from '@/lib/utils/pdf';
import { toast } from '@/stores/toastStore';
import {
  Copy,
  Download,
  Printer,
  ExternalLink,
  ShieldCheck,
  Check,
  Smartphone,
  Share2,
} from 'lucide-react';

export default function PublishPage() {
  const router = useRouter();
  const store = useOnboardingStore();

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [liveStoreUrl, setLiveStoreUrl] = useState('');

  const [slug, setSlug] = useState(store.slug || '');
  const [storeName, setStoreName] = useState(store.storeName || 'Your Shop');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedSlug = localStorage.getItem('locallink_last_slug');
      const savedName = localStorage.getItem('locallink_last_name');
      const activeSlug = store.slug || savedSlug || '';
      const activeName = store.storeName || savedName || 'Your Shop';
      setSlug(activeSlug);
      setStoreName(activeName);
      setLiveStoreUrl(activeSlug ? `${window.location.origin}/store/${activeSlug}` : '');
    }
  }, [store.slug, store.storeName]);

  const storefrontUrl = liveStoreUrl || (slug ? `https://${slug}.snapshopp.app` : '');

  // Confetti on mount (respecting prefers-reduced-motion, solid colors only)
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReducedMotion) {
      confetti({
        particleCount: 45,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#C8F53C', '#0F0F0F', '#D9D2FF', '#FFD3C2'],
        disableForReducedMotion: true,
      });
    }

    // Generate real scannable QR Code with Level H
    QRCode.toDataURL(storefrontUrl, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 320,
      color: {
        dark: '#0F0F0F',
        light: '#FFFFFF',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error(err));
  }, [storefrontUrl]);

  // Robust Copy Link handler
  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(storefrontUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = storefrontUrl;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      toast.success('Storefront link copied to clipboard!');
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      toast.error('Could not copy link to clipboard');
    }
  };

  // Download PDF Table Tent
  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      const pdfBytes = await generateTableTentPdf({
        storeName,
        qrDataUrl,
        subdomainUrl: storefrontUrl,
      });

      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `${slug}-table-tent.pdf`;
      link.click();
      URL.revokeObjectURL(downloadUrl);
      toast.success('Downloaded printable A5 Table Tent PDF!');
    } catch (err: any) {
      toast.error('Failed to create PDF');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrintStickers = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#0F0F0F]">
      <header className="sticky top-0 z-30 bg-[#F5F3EE]/95 backdrop-blur border-b-[1.5px] border-[#0F0F0F]/15 px-4 sm:px-6 h-14 flex items-center justify-between">
        <Link href="/">
          <SnapShoppLogo size="sm" />
        </Link>
        <span className="px-3 py-1 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[11px] font-bold">
          Storefront Published ✓
        </span>
      </header>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {/* Celebration Header */}
        <div className="flex flex-col items-center text-center gap-1.5 mt-2">
          <span className="text-3xl select-none">🎉</span>
          <h1 className="font-display font-bold text-3xl text-[#0F0F0F] tracking-tight">
            You Are Live on Snap Shopp!
          </h1>
          <p className="text-xs sm:text-sm text-[#5E5C56] font-medium">
            Your direct white-label PWA is deployed and ready for customers.
          </p>
        </div>

        {/* Domain Box & Copy Link */}
        <div className="p-5 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#5E5C56] uppercase tracking-wider">
              Live Production Domain
            </span>
            <Badge variant="emerald" hasDot>
              Free SSL Active 🔒
            </Badge>
          </div>

          <div className="flex items-center justify-between p-2.5 pl-4 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/25 rounded-full">
            <span className="text-xs font-mono font-bold text-[#0F0F0F] truncate pr-2">
              {storefrontUrl}
            </span>
            <button
              onClick={handleCopyLink}
              className="flex items-center gap-1 px-3.5 py-1.5 bg-white border-[1.5px] border-[#0F0F0F] rounded-full text-xs font-bold text-[#0F0F0F] hover:bg-[#C8F53C] active:scale-95 transition-all shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#0F0F0F]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Scannable QR Code Card */}
        <div className="p-6 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col items-center gap-4 text-center">
          <div className="relative p-3 bg-white border-[1.5px] border-[#0F0F0F] rounded-2xl">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR Code for ${storeName}`}
                className="w-48 h-48 object-contain"
              />
            ) : (
              <div className="w-48 h-48 bg-[#EDE9DE] animate-pulse rounded-xl" />
            )}
            {/* Logo badge in center */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-10 h-10 bg-[#0F0F0F] rounded-xl border-2 border-white shadow-md flex items-center justify-center text-[#C8F53C] font-extrabold text-sm">
                S
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold text-[#0F0F0F]">Scan to Book &amp; Order</h2>
            <p className="text-[11px] text-[#5E5C56] mt-0.5">
              Place this QR at counters, tables, or storefront windows.
            </p>
          </div>

          {/* Action Buttons: Table Tent & Stickers */}
          <div className="w-full grid grid-cols-2 gap-2.5">
            <Button
              onClick={handleDownloadPdf}
              isLoading={isGeneratingPdf}
              variant="outline"
              size="sm"
              className="w-full text-xs"
            >
              <Download className="w-3.5 h-3.5 mr-1.5" />
              <span>Table Tent PDF</span>
            </Button>

            <Button
              onClick={handlePrintStickers}
              variant="outline"
              size="sm"
              className="w-full text-xs"
            >
              <Printer className="w-3.5 h-3.5 mr-1.5" />
              <span>Print Stickers</span>
            </Button>
          </div>
        </div>

        {/* Phone Mockup: Installed App on Home Screen */}
        <div className="p-4 bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-[24px] flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#0F0F0F] flex items-center justify-center text-[#C8F53C] font-bold text-lg flex-shrink-0">
            S
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-xs font-bold text-[#0F0F0F] block truncate">
              {storeName}
            </span>
            <span className="text-[11px] text-[#0F0F0F]/75 block">
              Installs directly to iOS &amp; Android home screens
            </span>
          </div>
          <Badge variant="indigo">PWA Ready</Badge>
        </div>

        {/* Split Primary Actions */}
        <div className="flex flex-col gap-2.5 pt-2">
          <Button
            onClick={() => router.push(slug ? `/store/${slug}` : '/admin/live')}
            variant="primary"
            className="w-full min-h-[50px] justify-between"
          >
            <span className="flex items-center gap-2">
              <ExternalLink className="w-4 h-4" />
              <span>Open Complete Storefront</span>
            </span>
            <span>Visit Shop →</span>
          </Button>

          <Button
            onClick={() => router.push(`/admin/live?slug=${slug}&tab=payments`)}
            variant="secondary"
            className="w-full min-h-[46px] justify-between"
          >
            <span>Connect Your Razorpay / UPI Payouts</span>
            <span>Setup Payments →</span>
          </Button>

          <Button
            onClick={() => router.push(`/admin/live?slug=${slug}`)}
            variant="outline"
            className="w-full min-h-[46px] justify-between"
          >
            <span>Open Merchant Dashboard</span>
            <span>Dashboard →</span>
          </Button>
        </div>

        {/* Print-Only Layout for Stickers */}
        <div className="hidden print:block fixed inset-0 bg-white p-8 z-50">
          <h1 className="text-xl font-bold mb-4">{storeName} — Snap Shopp QR Sticker Sheet</h1>
          <div className="grid grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="p-4 border-2 border-dashed border-[#0F0F0F] rounded-xl flex flex-col items-center text-center">
                {qrDataUrl && <img src={qrDataUrl} alt="Sticker QR" className="w-36 h-36" />}
                <span className="text-xs font-bold mt-2">{storeName}</span>
                <span className="text-[10px] text-[#5E5C56]">{storefrontUrl}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
