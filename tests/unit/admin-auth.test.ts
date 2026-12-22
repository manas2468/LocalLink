import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isSuperAdminEmail,
  signSuperAdminToken,
  verifySuperAdminPin,
  verifySuperAdminToken,
} from '@/lib/services/admin-auth';

describe('Platform Super Admin Auth', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.useRealTimers();
  });

  it('recognizes configured owner emails and rejects others', () => {
    delete process.env.PLATFORM_ADMIN_EMAILS;
    expect(isSuperAdminEmail('manaskhadke04@gmail.com')).toBe(true);
    expect(isSuperAdminEmail(' MANASKHADKE04@GMAIL.COM ')).toBe(true);
    expect(isSuperAdminEmail('manasdipakkhadke@gmail.com')).toBe(false);
    expect(isSuperAdminEmail('random.merchant@gmail.com')).toBe(false);
    expect(isSuperAdminEmail(null)).toBe(false);

    process.env.PLATFORM_ADMIN_EMAILS = 'boss@snapshopp.in, ops@snapshopp.in';
    expect(isSuperAdminEmail('BOSS@snapshopp.in')).toBe(true);
    expect(isSuperAdminEmail('ops@snapshopp.in')).toBe(true);
    expect(isSuperAdminEmail('manaskhadke04@gmail.com')).toBe(false);
  });

  it('verifies PLATFORM_ADMIN_PIN safely and rejects invalid or short secrets', () => {
    process.env.PLATFORM_ADMIN_PIN = 'SNAP-8842';
    expect(verifySuperAdminPin('SNAP-8842')).toBe(true);
    expect(verifySuperAdminPin(' SNAP-8842 ')).toBe(true);
    expect(verifySuperAdminPin('SNAP-9999')).toBe(false);
    expect(verifySuperAdminPin('short')).toBe(false);
    expect(verifySuperAdminPin('')).toBe(false);

    process.env.PLATFORM_ADMIN_PIN = '123';
    expect(verifySuperAdminPin('123')).toBe(false);
  });

  it('signs, verifies, rejects tampered tokens, and enforces 7-day expiry', () => {
    vi.useFakeTimers();
    const start = new Date('2026-12-22T12:00:00Z');
    vi.setSystemTime(start);

    const token = signSuperAdminToken('owner');
    expect(verifySuperAdminToken(token)).toBe(true);
    expect(verifySuperAdminToken(undefined)).toBe(false);
    expect(verifySuperAdminToken('invalid-token')).toBe(false);

    const tampered = `${token.slice(0, -4)}xxxx`;
    expect(verifySuperAdminToken(tampered)).toBe(false);

    // Just before 7 days -> still valid
    vi.advanceTimersByTime(7 * 24 * 60 * 60 * 1000 - 1000);
    expect(verifySuperAdminToken(token)).toBe(true);

    // Past 7 days -> expired
    vi.advanceTimersByTime(2000);
    expect(verifySuperAdminToken(token)).toBe(false);
  });
});
