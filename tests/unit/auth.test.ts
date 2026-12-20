import { describe, it, expect } from 'vitest';
import {
  isTenantOwnedBySession,
  signSession,
  verifySessionToken,
} from '@/lib/services/auth-server';

describe('Signed Merchant Sessions & Ownership Isolation', () => {
  it('signs and verifies session tokens and rejects tampered tokens', () => {
    const token = signSession({
      userId: 'user-1',
      email: 'owner@gmail.com',
      role: 'merchant',
    });

    const verified = verifySessionToken(token);
    expect(verified?.userId).toBe('user-1');
    expect(verified?.email).toBe('owner@gmail.com');

    const tampered = `${token.slice(0, -4)}xxxx`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it('matches tenants only for the owning userId, email, or phone', () => {
    const sessionA = {
      userId: 'uid-a',
      email: 'alice@gmail.com',
      role: 'merchant' as const,
      iat: Date.now(),
    };
    const sessionB = {
      userId: 'uid-b',
      phone: '+919988776655',
      role: 'merchant' as const,
      iat: Date.now(),
    };

    const storeA = { owner_id: 'uid-a', email: 'alice@gmail.com', phone: '+91 90000 11111' };
    const storeB = { owner_id: 'uid-b', email: 'hello@storeb.in', phone: '+91 99887 76655' };

    expect(isTenantOwnedBySession(storeA, sessionA)).toBe(true);
    expect(isTenantOwnedBySession(storeA, sessionB)).toBe(false);
    expect(isTenantOwnedBySession(storeB, sessionB)).toBe(true);
    expect(isTenantOwnedBySession(storeB, sessionA)).toBe(false);
  });
});
