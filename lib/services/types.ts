// ============================================================
// LocalLink — Service Interfaces (lib/services/types.ts)
// Unified contracts implemented by both Demo and Live layers.
// ============================================================

import {
  CartLineItem,
  Order,
  Product,
  Resource,
  Review,
  Tenant,
  TenantModule,
} from '@/types';
import { TimeSlot } from '@/lib/engines/availability';

export interface AuthService {
  sendOTP(phone: string): Promise<{
    success: boolean;
    resendSeconds: number;
    error?: string;
    previewCode?: string;
    mode?: 'supabase-sms' | 'twilio-sms' | 'sandbox';
    smsSentToPhone?: boolean;
    smsError?: string;
  }>;
  verifyOTP(phone: string, code: string): Promise<{ success: boolean; userId?: string; error?: string }>;
  signInWithGoogle(nextPath?: string): Promise<{
    success: boolean;
    providerDisabled?: boolean;
    redirected?: boolean;
    error?: string;
  }>;
}

export interface TenantService {
  getTenantBySlug(slug: string): Promise<Tenant | null>;
  isSlugAvailable(slug: string): Promise<boolean>;
  createTenant(data: Partial<Tenant>): Promise<Tenant>;
  updateTenant(id: string, data: Partial<Tenant>): Promise<Tenant>;
  getTenantModules(tenantId: string): Promise<TenantModule[]>;
  setTenantModules(tenantId: string, moduleIds: string[]): Promise<void>;
  updateModuleConfig(tenantId: string, moduleId: string, config: Record<string, any>): Promise<void>;
}

export interface BookingService {
  getResources(tenantId: string): Promise<Resource[]>;
  getAvailableSlots(params: {
    tenantId: string;
    resourceId?: string;
    date: string;
    durationHours?: number;
  }): Promise<TimeSlot[]>;
}

export interface OrderService {
  getProducts(tenantId: string): Promise<Product[]>;
  createOrder(params: {
    tenantId: string;
    customerName: string;
    customerPhone: string;
    items: CartLineItem[];
    tableLabel?: string;
    note?: string;
    paymentMode?: string;
  }): Promise<{ order: Order; razorpayOrderId?: string }>;
  getOrderByToken(token: string): Promise<Order | null>;
  updateOrderStatus(orderId: string, status: Order['status']): Promise<Order>;
  getActiveOrders(tenantId: string): Promise<Order[]>;
}

export interface PaymentService {
  verifyPayment(params: {
    orderId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }): Promise<{ success: boolean; order: Order }>;
}

export interface PushService {
  subscribe(fcmToken: string, tenantId: string): Promise<{ success: boolean }>;
  broadcast(params: { tenantId: string; title: string; body: string; scheduledFor?: string }): Promise<{
    success: boolean;
    sentCount: number;
  }>;
}

export interface StorageService {
  getPresignedUploadUrl(filename: string, contentType: string): Promise<{ uploadUrl: string; publicUrl: string }>;
}
