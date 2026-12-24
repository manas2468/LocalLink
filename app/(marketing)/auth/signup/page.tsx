'use client';

// ============================================================
// LocalLink — Screen 1: Signup (/auth/signup)
// Supports Google OAuth (with live Supabase Email fallback) &
// Phone OTP Verification (Supabase SMS or live Sandbox OTP).
// ============================================================

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';
import { getAuthService } from '@/lib/services/factory';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { toast } from '@/stores/toastStore';
import Link from 'next/link';
import { ShieldCheck, Mail, ArrowRight } from 'lucide-react';

const COUNTRIES = [
  { code: '+91', name: 'India', flag: '🇮🇳' },
  { code: '+1', name: 'United States', flag: '🇺🇸' },
  { code: '+44', name: 'United Kingdom', flag: '🇬🇧' },
  { code: '+971', name: 'United Arab Emirates', flag: '🇦🇪' },
  { code: '+65', name: 'Singapore', flag: '🇸🇬' },
  { code: '+61', name: 'Australia', flag: '🇦🇺' },
  { code: '+49', name: 'Germany', flag: '🇩🇪' },
  { code: '+33', name: 'France', flag: '🇫🇷' },
  { code: '+81', name: 'Japan', flag: '🇯🇵' },
  { code: '+82', name: 'South Korea', flag: '🇰🇷' },
  { code: '+60', name: 'Malaysia', flag: '🇲🇾' },
  { code: '+62', name: 'Indonesia', flag: '🇮🇩' },
  { code: '+66', name: 'Thailand', flag: '🇹🇭' },
  { code: '+966', name: 'Saudi Arabia', flag: '🇸🇦' },
  { code: '+27', name: 'South Africa', flag: '🇿🇦' },
];

export default function SignupPage() {
  const router = useRouter();
  const authService = getAuthService();
  const { phone, countryCode, setPhone, setVerified, setAuthUser } = useOnboardingStore();

  const [rawPhone, setRawPhone] = useState(phone || '');
  const [selectedCountry, setSelectedCountry] = useState(countryCode || '+91');
  const [nextTarget, setNextTarget] = useState('/subscribe?next=/onboarding/identity');
  const [monthlyInr, setMonthlyInr] = useState(99);
  const [yearlyInr, setYearlyInr] = useState(799);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('next');
      if (p && p.startsWith('/') && !p.startsWith('//')) {
        setNextTarget(p);
      }
    }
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
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [previewOtpCode, setPreviewOtpCode] = useState<string | null>(null);
  const [smsNotice, setSmsNotice] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [isLockedOut, setIsLockedOut] = useState(false);
  const [otpError, setOtpError] = useState('');

  // Google / Email quick sign-in fallback panel when Google OAuth is not enabled in Supabase
  const [showEmailFallback, setShowEmailFallback] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');
  const [isEmailSigningIn, setIsEmailSigningIn] = useState(false);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
    setRawPhone(digits);
    setPhone(digits, selectedCountry);
  };

  const handleSendOTP = async () => {
    if (rawPhone.length < 10) {
      toast.error('Please enter a 10-digit mobile number (e.g. 9876543210)');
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
          setSmsNotice(`Real SMS sent to ${selectedCountry} ${rawPhone}.`);
          toast.success(`SMS verification code sent to ${selectedCountry} ${rawPhone}`);
        } else {
          setSmsNotice(
            res.smsError ||
              'SMS delivery is not active yet. Use the verification code shown below.'
          );
          toast.info(`Verification code: ${res.previewCode}`);
        }
        setTimeout(() => inputRefs.current[0]?.focus(), 100);
      } else {
        toast.error(res.error || 'Failed to send verification code');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error sending code');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleOtpChange = (index: number, val: string) => {
    if (isLockedOut) return;
    const digit = val.replace(/\D/g, '').slice(-1);
    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);
    setOtpError('');

    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length > 0) {
      const newOtp = [...otp];
      for (let i = 0; i < 6; i++) {
        newOtp[i] = pasted[i] || '';
      }
      setOtp(newOtp);
      const nextFocus = Math.min(pasted.length, 5);
      inputRefs.current[nextFocus]?.focus();
    }
  };

  const handleVerify = async () => {
    const fullCode = otp.join('');
    if (fullCode.length !== 6 || isLockedOut) return;

    setIsVerifying(true);
    try {
      const res = await authService.verifyOTP(`${selectedCountry}${rawPhone}`, fullCode);
      if (res.success) {
        setAuthUser({ userId: res.userId || null });
        setVerified(true);
        toast.success('Mobile verified & merchant profile saved!');
        router.push(nextTarget);
      } else {
        const nextAttempts = attempts + 1;
        setAttempts(nextAttempts);
        if (nextAttempts >= 5) {
          setIsLockedOut(true);
          setOtpError('Too many failed attempts. Please request a new code.');
        } else {
          setOtpError(res.error || `Invalid code. ${5 - nextAttempts} attempts remaining.`);
        }
      }
    } catch (err: any) {
      setOtpError(err.message || 'Verification failed');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleGoogleAuth = async () => {
    setIsVerifying(true);
    try {
      const res = await authService.signInWithGoogle(nextTarget);
      if (res.redirected) {
        return; // Browser redirecting to Google OAuth
      }
      if (res.success) {
        setVerified(true);
        toast.success('Signed in with Google!');
        router.push(nextTarget);
        return;
      }
      if (res.providerDisabled) {
        setShowEmailFallback(true);
        toast.info('Sign in with your Google email below!');
      } else {
        toast.error(res.error || 'Google Sign-in failed');
      }
    } catch {
      setShowEmailFallback(true);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleEmail.trim()) {
      toast.error('Enter your Google / Gmail address');
      return;
    }
    setIsEmailSigningIn(true);
    try {
      const res = await fetch('/api/auth/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: googleEmail.trim(),
          displayName: googleName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || 'Could not sign in');
        return;
      }
      setAuthUser({ userId: data.userId, email: data.email });
      setVerified(true);
      toast.success(`Signed in as ${data.email}!`);
      router.push(nextTarget);
    } catch {
      toast.error('Network error during sign-in');
    } finally {
      setIsEmailSigningIn(false);
    }
  };

  const isOtpComplete = otp.every((d) => d !== '');

  return (
    <div className="min-h-screen bg-[#F5F3EE] px-4 py-8 sm:py-12 flex flex-col items-center justify-center">
      <div className="w-full max-w-md bg-white border-[1.5px] border-[#0F0F0F] rounded-[28px] p-6 sm:p-8 flex flex-col gap-5">
      {/* Brand Header */}
      <div className="flex flex-col items-center text-center gap-2">
        <Link href="/">
          <SnapShoppLogo size="lg" />
        </Link>
        <h1 className="font-display font-bold text-xl sm:text-2xl text-[#0F0F0F] tracking-[-0.03em] mt-2">
          Get a ready to use live site in just 67 seconds.
        </h1>
        <p className="text-xs text-[#55554F] font-medium">
          Shop in a snap. Visiting customers browse FREE • Minimal Monthly (₹{monthlyInr}) or Yearly (₹{yearlyInr}) membership for store owners.
        </p>
      </div>

      {/* Google OAuth Button */}
      <button
        type="button"
        onClick={handleGoogleAuth}
        disabled={isVerifying}
        className="w-full min-h-[48px] bg-white border-[1.5px] border-[#0F0F0F] rounded-full flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-semibold text-[#0F0F0F] hover:bg-[#F5F3EE] active:scale-[0.99] transition-all"
      >
        <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
          />
        </svg>
        <span>Continue with Google</span>
      </button>

      {/* Google / Email Live Supabase Panel */}
      {showEmailFallback && (
        <form
          onSubmit={handleEmailSignIn}
          className="bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-[20px] p-4 flex flex-col gap-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#0F0F0F] flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                <span>Sign In with Your Google / Email Account</span>
              </p>
              <p className="text-[11px] text-[#3B3B37] mt-0.5">
                Enter your email below to launch and manage your Snap Shopp storefront securely:
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowEmailFallback(false)}
              className="text-[11px] font-bold text-[#0F0F0F] underline shrink-0"
            >
              Hide
            </button>
          </div>

          <input
            type="text"
            placeholder="Your Name (optional)"
            value={googleName}
            onChange={(e) => setGoogleName(e.target.value)}
            className="w-full h-[44px] bg-white border-[1.5px] border-[#0F0F0F] rounded-2xl px-3.5 text-xs font-semibold text-[#0F0F0F] outline-none"
          />
          <input
            type="email"
            required
            placeholder="yourname@gmail.com"
            value={googleEmail}
            onChange={(e) => setGoogleEmail(e.target.value)}
            className="w-full h-[44px] bg-white border-[1.5px] border-[#0F0F0F] rounded-2xl px-3.5 text-xs font-semibold text-[#0F0F0F] outline-none"
          />
          <Button
            type="submit"
            variant="primary"
            isLoading={isEmailSigningIn}
            className="w-full min-h-[44px]"
          >
            <span>Continue with Email</span>
            <ArrowRight className="w-4 h-4 ml-1" />
          </Button>
        </form>
      )}

      {/* Divider */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-[#CFC7B4]" />
        <span className="text-xs font-bold text-[#55554F] uppercase tracking-wider">
          or sign up with phone
        </span>
        <div className="flex-1 h-px bg-[#CFC7B4]" />
      </div>

      {/* Phone Input Box */}
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-bold text-[#0F0F0F]">Mobile Phone Number</label>
        <div className="flex gap-2">
          <select
            value={selectedCountry}
            onChange={(e) => {
              setSelectedCountry(e.target.value);
              setPhone(rawPhone, e.target.value);
            }}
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

          <div className="flex-1 relative">
            <input
              type="tel"
              inputMode="numeric"
              placeholder="9876543210"
              value={rawPhone}
              onChange={handlePhoneChange}
              disabled={otpSent}
              className="w-full h-[48px] bg-white border-[1.5px] border-[#0F0F0F] rounded-2xl px-4 text-sm font-semibold text-[#0F0F0F] placeholder:text-[#8A877D] outline-none focus:ring-2 focus:ring-[#C8F53C] disabled:bg-[#EDE9DE]"
            />
          </div>
        </div>
        <span className="text-[11px] text-[#55554F]">
          Enter 10 digits ({rawPhone.length}/10) to receive a 6-digit verification code.
        </span>
      </div>

      {/* Send OTP / Verify OTP */}
      {!otpSent ? (
        <Button
          type="button"
          onClick={handleSendOTP}
          isLoading={isSendingOtp}
          variant="primary"
          className="w-full min-h-[48px]"
        >
          Send Verification Code →
        </Button>
      ) : (
        <div className="flex flex-col gap-4 p-4 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] rounded-[20px]">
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

          {smsNotice && (
            <p className="text-[11px] text-[#55554F] leading-relaxed">{smsNotice}</p>
          )}

          {previewOtpCode && (
            <div className="bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] rounded-xl px-3 py-2 flex items-center justify-between text-xs">
              <span className="text-[#0F0F0F] font-semibold">Verification Code:</span>
              <button
                type="button"
                onClick={() => setOtp(previewOtpCode.split(''))}
                className="font-mono font-bold text-[#0F0F0F] underline"
                title="Click to autofill code"
              >
                {previewOtpCode} (Tap to fill)
              </button>
            </div>
          )}

          {/* 6 OTP Boxes */}
          <div className="flex justify-between gap-1.5" onPaste={handlePaste}>
            {otp.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={1}
                value={digit}
                onChange={(e) => handleOtpChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                disabled={isLockedOut}
                aria-label={`Digit ${idx + 1}`}
                className="w-11 h-13 text-center text-lg font-mono font-bold bg-white border-[1.5px] border-[#0F0F0F] rounded-xl focus:ring-2 focus:ring-[#C8F53C] outline-none text-[#0F0F0F]"
              />
            ))}
          </div>

          {otpError && (
            <div className="text-xs font-semibold text-red-700 animate-shake">
              {otpError}
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-[#55554F]">
            <span>Sent to {selectedCountry} {rawPhone}</span>
            {resendTimer > 0 ? (
              <span className="text-[#8A877D] font-medium">Resend in {resendTimer}s</span>
            ) : (
              <button
                type="button"
                onClick={handleSendOTP}
                className="font-bold text-[#0F0F0F] underline"
              >
                Resend Code
              </button>
            )}
          </div>

          <Button
            type="button"
            onClick={handleVerify}
            isLoading={isVerifying}
            disabled={!isOtpComplete || isLockedOut}
            variant="primary"
            className="w-full min-h-[48px] mt-1"
          >
            Verify &amp; Get Started →
          </Button>
        </div>
      )}

      {/* Trust Footer */}
      <div className="pt-3 border-t border-[#E4E1D8] flex flex-col items-center justify-center gap-2 text-xs font-medium text-[#55554F]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#0F0F0F]" />
          <span>100% Free Starter Tier • No Credit Card Required</span>
        </div>
        <Link href="/auth/login" className="font-bold text-[#0F0F0F] underline">
          Already launched a store? Sign in to Merchant Portal →
        </Link>
      </div>
      </div>
    </div>
  );
}
