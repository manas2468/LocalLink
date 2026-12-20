'use client';

// ============================================================
// LocalLink — PWA Installer & Service Worker Controller
// Full Cross-Platform Support for Mobile (Android, iOS) & Laptop/Desktop (Chrome, Edge, Safari)
// ============================================================

import React, { useEffect, useState } from 'react';
import { Laptop, Smartphone, CheckCircle2, X, Share, PlusSquare, Download } from 'lucide-react';
import { toast } from '@/stores/toastStore';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

// Global helper to trigger PWA install from any component/button
export function triggerPwaInstall() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('locallink-pwa-install'));
  }
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [showIosModal, setShowIosModal] = useState(false);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Detect environment
    const ua = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIos(isIosDevice);

    const isDesktopDevice = window.innerWidth >= 768 && !/android|iphone|ipad|ipod/.test(ua);
    setIsDesktop(isDesktopDevice);

    // Check standalone mode
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    // Register Service Worker & purge legacy locallink-v1/v2 caches that caused stale CSS
    if ('caches' in window) {
      Promise.all([caches.delete('locallink-v1'), caches.delete('locallink-v2')]).then(
        (deleted) => {
          if (deleted.some(Boolean) && !sessionStorage.getItem('ll_sw_reloaded')) {
            sessionStorage.setItem('ll_sw_reloaded', '1');
            window.location.reload();
          }
        }
      );
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          reg.update().catch(() => undefined);
          console.log('[PWA] SW registered:', reg.scope);
        })
        .catch((err) => {
          console.warn('[PWA] SW registration failed:', err);
        });
    }

    // Capture install prompt
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowBanner(true);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowBanner(false);
      toast.success('Snap Shopp installed! Launch it anytime from your desktop or home screen.');
    };

    // Custom install trigger event listener
    const handleCustomInstall = () => {
      handlePromptInstall();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('locallink-pwa-install', handleCustomInstall);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('locallink-pwa-install', handleCustomInstall);
    };
  }, [deferredPrompt, isIos, isDesktop, isInstalled]);

  const handlePromptInstall = async () => {
    if (isInstalled) {
      toast.info('Snap Shopp is already installed on this device!');
      return;
    }

    if (isIos) {
      setShowIosModal(true);
      return;
    }

    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          toast.success('Installing Snap Shopp...');
          setDeferredPrompt(null);
          setShowBanner(false);
        } else {
          toast.info('Installation dismissed.');
        }
      } catch (err) {
        console.error('[PWA] Install error:', err);
      }
    } else {
      if (isDesktop) {
        toast.info('Click the Install icon (⊕) in your browser address bar to install on your laptop.');
      } else {
        toast.info('Tap your browser menu (⋮) and select "Add to Home Screen" or "Install App".');
      }
    }
  };

  return (
    <>
      {/* Floating Desktop / Mobile Quick Install Bar (Main.dc.html aesthetic) */}
      {showBanner && !isInstalled && (
        <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:w-96 z-50 animate-in fade-in slide-in-from-bottom duration-300">
          <div className="bg-[#0F0F0F] text-[#F5F3EE] border-[1.5px] border-[#0F0F0F] rounded-[20px] p-4 shadow-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#C8F53C] text-[#0F0F0F] flex items-center justify-center shrink-0">
                {isDesktop ? <Laptop className="w-5 h-5" /> : <Smartphone className="w-5 h-5" />}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-display text-sm font-bold text-[#F5F3EE] flex items-center gap-1.5">
                  Add Snap Shopp to home screen
                </span>
                <span className="text-xs text-[#CFCDC6]">
                  Works offline. No app store. ({isDesktop ? 'Laptop' : 'Mobile'})
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={handlePromptInstall}
                className="px-4 py-2 bg-[#C8F53C] hover:bg-[#b8e62c] text-[#0F0F0F] text-xs font-bold rounded-full transition-all"
              >
                Install
              </button>
              <button
                onClick={() => setShowBanner(false)}
                className="p-1 text-[#CFCDC6] hover:text-white rounded-lg"
                aria-label="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* iOS Safari Instruction Modal */}
      {showIosModal && (
        <div className="fixed inset-0 bg-[#0F0F0F]/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border-[1.5px] border-[#0F0F0F] rounded-[24px] max-w-sm w-full p-6 shadow-2xl flex flex-col gap-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] flex items-center justify-center text-[#0F0F0F] font-bold text-sm">
                  S
                </div>
                <h3 className="font-display font-bold text-[#0F0F0F] text-base">Install Snap Shopp on iPhone</h3>
              </div>
              <button
                onClick={() => setShowIosModal(false)}
                className="p-1.5 text-[#55554F] hover:text-[#0F0F0F] rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#3B3B37] leading-relaxed">
              Apple Safari lets you install Snap Shopp directly to your home screen with zero App Store download:
            </p>

            <div className="flex flex-col gap-3 py-2">
              <div className="flex items-start gap-3 p-2.5 bg-[#F5F3EE] rounded-2xl border-[1.5px] border-[#0F0F0F]">
                <div className="w-7 h-7 rounded-lg bg-[#D9D2FF] border border-[#0F0F0F] flex items-center justify-center text-[#0F0F0F] shrink-0">
                  <Share className="w-4 h-4" />
                </div>
                <div className="text-xs text-[#0F0F0F]">
                  <strong>1. Tap the Share button</strong> at the bottom of your Safari browser bar.
                </div>
              </div>

              <div className="flex items-start gap-3 p-2.5 bg-[#F5F3EE] rounded-2xl border-[1.5px] border-[#0F0F0F]">
                <div className="w-7 h-7 rounded-lg bg-[#FFD3C2] border border-[#0F0F0F] flex items-center justify-center text-[#0F0F0F] shrink-0">
                  <PlusSquare className="w-4 h-4" />
                </div>
                <div className="text-xs text-[#0F0F0F]">
                  <strong>2. Scroll down &amp; tap &ldquo;Add to Home Screen&rdquo;</strong>.
                </div>
              </div>

              <div className="flex items-start gap-3 p-2.5 bg-[#F5F3EE] rounded-2xl border-[1.5px] border-[#0F0F0F]">
                <div className="w-7 h-7 rounded-lg bg-[#C8F53C] border border-[#0F0F0F] flex items-center justify-center text-[#0F0F0F] shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div className="text-xs text-[#0F0F0F]">
                  <strong>3. Tap &ldquo;Add&rdquo;</strong> in the top right. Launch Snap Shopp right from your home screen!
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowIosModal(false)}
              className="w-full py-2.5 bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] font-bold text-xs rounded-full hover:bg-[#b8e62c] transition-colors"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
