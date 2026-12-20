'use client';

// ============================================================
// LocalLink — Merchant Portal Login (/auth/login)
// Sign in with Google (Gmail) or Phone Number + OTP to manage
// only the businesses connected to your account.
// ============================================================

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';
import { getAuthService } from '@/lib/services/factory';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { toast } from '@/stores/toastStore';
import { ArrowRight, Mail, ShieldCheck } from 'lucide-react';

const COUNTRIES = [
  { code: '+91', name: 'India', flag: '🇮🇳' },
  { code: '+1', name: 'United States', flag: '🇺🇸' },
  { code: '+44', name: 'United Kingdom', flag: '🇬🇧' },
  { code: '+971', name: 'United Arab Emirates', flag: '🇦🇪' },
  { code: '+65', name: 'Singapore', flag: '🇸🇬' },
  { code: '+61', name: 'Australia', flag: '🇦🇺' },
];

export default function MerchantLoginPage() {
  const router = useRouter();
  const authService = getAuthService();
  const { setAuthUser, setPhone, setVerified } = useOnboardingStore();

  const [nextPath, setNextPath] = useState('/admin/live');
  const [rawPhone, setRawPhone] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('+91');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [previewOtpCode, setPreviewOtpCode] = useState<string | null>(null);
  const [smsNotice, setSmsNotice] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [otpError, setOtpError] = useState('');

  const [showEmailPanel, setShowEmailPanel] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [isEmailSigningIn, setIsEmailSigningIn] = useState(false);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const n = params.get('next');
      if (n && n.startsWith('/') && !n.startsWith('//')) {
        setNextPath(n);
      }
      const err = params.get('google_error');
      if (err) toast.error(`Google sign-in error: ${err}`);
    }
  }, []);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setInterval(() => setResendTimer((p) => p - 1), 1000);
    return () => clearInterval(t);
  }, [resendTimer]);

  const handleGoogleLogin = async () => {
    setIsVerifying(true);
    try {
      const res = await authService.signInWithGoogle(nextPath);
      if (res.redirected) return;
      if (res.success) {
        setVerified(true);
        router.push(nextPath);
        return;
      }
      setShowEmailPanel(true);
      toast.info('Enter your Gmail / Email to sign into your Merchant Portal.');
    } catch {
      setShowEmailPanel(true);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setIsEmailSigningIn(true);
    try {
      const res = await fetch('/api/auth/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || 'Could not sign in');
        return;
      }
      setAuthUser({ userId: data.userId, email: data.email });
      setVerified(true);
      toast.success(`Signed in as ${data.email}`);
      router.push(nextPath);
    } catch {
      toast.error('Network error signing in');
    } finally {
      setIsEmailSigningIn(false);
    }
  };

  const handleSendOTP = async () => {
    if (rawPhone.length < 10) {
      toast.error('Please enter your 10-digit registered mobile number');
      return;
    }
    setIsSendingOtp(true);
    setOtpError('');
    try {
      const res = await authService.sendOTP(`${selectedCountry}${rawPhone}`);
      if (res.success) {
        setOtpSent(true);
        setResendTimer(res.resendSeconds || 30);
        setPreviewOtpCode(res.previewCode || null);
        if (res.smsSentToPhone) {
          setSmsNotice(`SMS sent to ${selectedCountry} ${rawPhone}`);
          toast.success('Verification code sent!');
        } else {
          setSmsNotice(
            'SMS delivery is not active yet — tap the instant code below.'
          );
        }
        setTimeout(() => inputRefs.current[0]?.focus(), 100);
      } else {
        toast.error(res.error || 'Failed to send code');
      }
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    const code = otp.join('');
    if (code.length !== 6) return;
    setIsVerifying(true);
    try {
      const res = await authService.verifyOTP(`${selectedCountry}${rawPhone}`, code);
      if (res.success) {
        setPhone(rawPhone, selectedCountry);
        setAuthUser({ userId: res.userId || null });
        setVerified(true);
        toast.success('Signed in to Merchant Portal!');
        router.push(nextPath);
      } else {
        setOtpError(res.error || 'Invalid verification code');
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const isOtpComplete = otp.every((d) => d !== '');

  return (
    <div className="min-h-screen bg-[#F5F3EE] px-4 py-8 sm:py-12 flex flex-col items-center justify-center">
      <div className="w-full max-w-md bg-white border-[1.5px] border-[#0F0F0F] rounded-[28px] p-6 sm:p-8 flex flex-col gap-5">
      <div className="flex flex-col items-center text-center gap-2">
        <Link href="/">
          <SnapShoppLogo size="lg" />
        </Link>
        <h1 className="font-display font-bold text-2xl text-[#0F0F0F] tracking-[-0.03em] mt-2">
          Merchant Portal Sign In
        </h1>
        <p className="text-xs text-[#55554F] font-medium max-w-xs">
          Sign in with the Gmail or Phone Number linked to your store to manage orders, QR codes, and site updates.
        </p>
      </div>

      {/* Google Login */}
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={isVerifying}
        className="w-full min-h-[48px] bg-white border-[1.5px] border-[#0F0F0F] rounded-full flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-semibold text-[#0F0F0F] hover:bg-[#F5F3EE] active:scale-[0.99] transition-all"
      >
        <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
        </svg>
        <span>Continue with Google</span>
      </button>

      {showEmailPanel && (
        <form
          onSubmit={handleEmailLogin}
          className="bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-[20px] p-4 flex flex-col gap-3"
        >
          <p className="text-xs font-bold text-[#0F0F0F] flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5" />
            <span>Sign In with Registered Gmail / Email</span>
          </p>
          <input
            type="email"
            required
            placeholder="yourname@gmail.com"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            className="w-full h-[44px] bg-white border-[1.5px] border-[#0F0F0F] rounded-2xl px-3.5 text-xs font-semibold text-[#0F0F0F] outline-none"
          />
          <Button type="submit" variant="primary" isLoading={isEmailSigningIn} className="w-full min-h-[44px]">
            <span>Sign In &amp; Open Portal</span>
            <ArrowRight className="w-4 h-4 ml-1" />
          </Button>
        </form>
      )}

      {/* Divider */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-[#CFC7B4]" />
        <span className="text-xs font-bold text-[#55554F] uppercase tracking-wider">
          or sign in with phone
        </span>
        <div className="flex-1 h-px bg-[#CFC7B4]" />
      </div>

      {/* Phone Input */}
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-bold text-[#0F0F0F]">Registered Mobile Number</label>
        <div className="flex gap-2">
          <select
            value={selectedCountry}
            onChange={(e) => setSelectedCountry(e.target.value)}
            disabled={otpSent}
            aria-label="Country Code"
            className="h-[48px] bg-white border-[1.5px] border-[#0F0F0F] rounded-2xl px-2.5 text-xs font-semibold text-[#0F0F0F] outline-none"
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.code}
              </option>
            ))}
          </select>
          <input
            type="tel"
            inputMode="numeric"
            placeholder="9876543210"
            value={rawPhone}
            onChange={(e) => setRawPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            disabled={otpSent}
            className="flex-1 h-[48px] bg-white border-[1.5px] border-[#0F0F0F] rounded-2xl px-4 text-sm font-semibold text-[#0F0F0F] outline-none focus:ring-2 focus:ring-[#C8F53C]"
          />
        </div>
      </div>

      {!otpSent ? (
        <Button type="button" onClick={handleSendOTP} isLoading={isSendingOtp} variant="primary" className="w-full min-h-[48px]">
          Send Verification Code →
        </Button>
      ) : (
        <div className="flex flex-col gap-3 p-4 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] rounded-[20px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#0F0F0F]">Enter 6-Digit Code</span>
            <button
              type="button"
              onClick={() => {
                setOtpSent(false);
                setPreviewOtpCode(null);
                setOtp(['', '', '', '', '', '']);
              }}
              className="text-xs font-bold text-[#0F0F0F] underline"
            >
              Change Phone
            </button>
          </div>

          {smsNotice && <p className="text-[11px] text-[#55554F]">{smsNotice}</p>}

          {previewOtpCode && (
            <div className="bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] rounded-xl px-3 py-2 flex items-center justify-between text-xs">
              <span className="text-[#0F0F0F] font-semibold">Verification Code:</span>
              <button
                type="button"
                onClick={() => setOtp(previewOtpCode.split(''))}
                className="font-mono font-bold text-[#0F0F0F] underline"
              >
                {previewOtpCode} (Tap to fill)
              </button>
            </div>
          )}

          <div className="flex justify-between gap-1.5">
            {otp.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => {
                  const d = e.target.value.replace(/\D/g, '').slice(-1);
                  const next = [...otp];
                  next[idx] = d;
                  setOtp(next);
                  setOtpError('');
                  if (d && idx < 5) inputRefs.current[idx + 1]?.focus();
                }}
                className="w-11 h-12 text-center text-lg font-mono font-bold bg-white border-[1.5px] border-[#0F0F0F] rounded-xl focus:ring-2 focus:ring-[#C8F53C] outline-none"
              />
            ))}
          </div>

          {otpError && <div className="text-xs font-semibold text-red-700">{otpError}</div>}

          <Button
            type="button"
            onClick={handleVerifyOtp}
            isLoading={isVerifying}
            disabled={!isOtpComplete}
            variant="primary"
            className="w-full min-h-[48px]"
          >
            Sign In to Merchant Portal →
          </Button>
        </div>
      )}

      <div className="pt-3 border-t border-[#E4E1D8] flex flex-col items-center gap-2 text-xs text-[#55554F]">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#0F0F0F]" />
          <span>Strict Store Ownership Isolation Enabled</span>
        </div>
        <Link href="/auth/signup" className="font-bold text-[#0F0F0F] underline">
          New business? Launch your free store →
        </Link>
      </div>
      </div>
    </div>
  );
}
