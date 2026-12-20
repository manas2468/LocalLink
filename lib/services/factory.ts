// ============================================================
// LocalLink — Service Factory (lib/services/factory.ts)
// Single source of truth selecting Demo or Live Service implementation.
// UI components interact solely through this factory without branching.
// ============================================================

import {
  AuthService,
  BookingService,
  OrderService,
  PaymentService,
  PushService,
  StorageService,
  TenantService,
} from './types';
import {
  demoAuthService,
  demoBookingService,
  demoOrderService,
  demoPaymentService,
  demoPushService,
  demoStorageService,
  demoTenantService,
} from './demo';
import {
  supabaseAuthService,
  supabaseBookingService,
  supabaseOrderService,
  supabaseTenantService,
} from './supabase';
import { isR2Configured, r2StorageService } from './r2';

const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';

export function getAuthService(): AuthService {
  return isDemo ? demoAuthService : supabaseAuthService;
}

export function getTenantService(): TenantService {
  return isDemo ? demoTenantService : supabaseTenantService;
}

export function getBookingService(): BookingService {
  return isDemo ? demoBookingService : supabaseBookingService;
}

export function getOrderService(): OrderService {
  return isDemo ? demoOrderService : supabaseOrderService;
}

export function getPaymentService(): PaymentService {
  return demoPaymentService;
}

export function getPushService(): PushService {
  return demoPushService;
}

export function getStorageService(): StorageService {
  if (typeof window !== 'undefined') {
    return r2StorageService;
  }
  return !isDemo && isR2Configured() ? r2StorageService : demoStorageService;
}
