// ============================================================
// LocalLink — Demo Service Implementations (lib/services/demo/index.ts)
// In-Memory, fully reactive, zero-key service layer for review.
// ============================================================

import {
  AuthService,
  BookingService,
  OrderService,
  PaymentService,
  PushService,
  StorageService,
  TenantService,
} from '../types';
import { initialDemoDatabase, DemoDatabaseState } from './data';
import { generateDaySlots } from '@/lib/engines/availability';
import { buildOrderSnapshots } from '@/lib/engines/order';
import { CartLineItem, Order, Product, Reservation, Resource, Tenant, TenantModule } from '@/types';
import { MODULE_REGISTRY } from '@/lib/modules/registry';

function createEmptyDemoDatabase(): DemoDatabaseState {
  return {
    tenants: [],
    tenantModules: {},
    resources: {},
    products: {},
    addons: {},
    orders: {},
    orderItems: {},
    reservations: {},
    reviews: {},
    queueTokens: {},
    loyaltyPrograms: {},
    loyaltyCards: {},
    collections: {},
    pushSubscribersCount: {},
    sentCampaignsCount: {},
  };
}

function getInitialDbState(): DemoDatabaseState {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') {
    return createEmptyDemoDatabase();
  }
  return JSON.parse(JSON.stringify(initialDemoDatabase));
}

// Global singleton in-memory database across requests & Next.js HMR reloads
const globalForDemo = globalThis as unknown as { __localLinkDemoDb?: DemoDatabaseState };
let db: DemoDatabaseState =
  globalForDemo.__localLinkDemoDb || (globalForDemo.__localLinkDemoDb = getInitialDbState());

export function resetDemoDatabase() {
  db = getInitialDbState();
  globalForDemo.__localLinkDemoDb = db;
}

export function getDemoDatabase() {
  return db;
}

export const demoAuthService: AuthService = {
  async sendOTP(phone: string) {
    if (!phone || phone.replace(/\D/g, '').length < 10) {
      return { success: false, resendSeconds: 0, error: 'Please enter a valid 10-digit phone number' };
    }
    return { success: true, resendSeconds: 30 };
  },

  async verifyOTP(phone: string, code: string) {
    if (code === '123456') {
      return { success: true, userId: 'demo-user-123' };
    }
    return { success: false, error: 'Invalid verification code. Enter 123456 for demo' };
  },

  async signInWithGoogle() {
    return { success: true };
  },
};

export const demoTenantService: TenantService = {
  async getTenantBySlug(slug: string): Promise<Tenant | null> {
    const found = db.tenants.find((t) => t.slug.toLowerCase() === slug.toLowerCase());
    return found ? { ...found } : null;
  },

  async isSlugAvailable(slug: string): Promise<boolean> {
    const reserved = ['www', 'app', 'admin', 'api', 'auth', 'store', 'demo', 'login', 'signup'];
    if (reserved.includes(slug.toLowerCase())) return false;
    const exists = db.tenants.some((t) => t.slug.toLowerCase() === slug.toLowerCase());
    return !exists;
  },

  async createTenant(data: Partial<Tenant>): Promise<Tenant> {
    const id = data.id || `tenant-${Date.now()}`;
    const newTenant: Tenant = {
      id,
      name: data.name || 'New Business',
      slug: data.slug || `biz-${Date.now()}`,
      category: data.category || 'Retail',
      address: data.address || 'Local Street',
      city: data.city || 'Bengaluru',
      country: data.country || 'IN',
      phone: data.phone || '+91 99999 00000',
      email: data.email || 'contact@locallink.in',
      timezone: data.timezone || 'Asia/Kolkata',
      currency: data.currency || 'INR',
      default_language: 'en',
      languages: ['en'],
      brand_color: data.brand_color || '#4F46E5',
      opening_hours: data.opening_hours || {
        mon: [{ open: '09:00', close: '21:00' }],
        tue: [{ open: '09:00', close: '21:00' }],
        wed: [{ open: '09:00', close: '21:00' }],
        thu: [{ open: '09:00', close: '21:00' }],
        fri: [{ open: '09:00', close: '21:00' }],
        sat: [{ open: '09:00', close: '22:00' }],
        sun: [{ open: '10:00', close: '20:00' }],
      },
      terminology: data.terminology || {
        customer: 'Customer',
        booking: 'Booking',
        bookings: 'Bookings',
        resource: 'Space',
        service: 'Service',
        staff: 'Staff',
        order: 'Order',
        item: 'Item',
        menu: 'Catalog',
        class: 'Class',
        member: 'Member',
        enquiry: 'Enquiry',
        appointment: 'Appointment',
        checkout_button: 'Pay & Confirm',
        book_cta: 'Book Now',
        order_cta: 'Add to Order',
        session: 'Session',
      },
      layout: ['announcements', 'bookables', 'catalog', 'reviews', 'contact'],
      tax_settings: { tax_id: null, tax_name: 'GST', rate_percent: 5, inclusive: true },
      is_live: data.is_live ?? true,
      is_published: data.is_published ?? data.approval_status === 'approved',
      approval_status: data.approval_status ?? 'pending',
      lat: data.lat ?? 12.9716,
      lng: data.lng ?? 77.6412,
      cover_url:
        data.cover_url ||
        'https://images.unsplash.com/photo-1556740738-b6a63e27c4df?w=800&auto=format&fit=crop',
      price_starting: data.price_starting || 'Enquire for rates',
      min_price_inr: data.min_price_inr ?? 500,
      rating: data.rating ?? 4.8,
      reviews_count: data.reviews_count ?? 12,
      highlights: data.highlights || ['Verified Local Business', 'Direct Booking', '0% Commission'],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...data,
    };

    db.tenants.push(newTenant);
    return { ...newTenant };
  },

  async updateTenant(id: string, data: Partial<Tenant>): Promise<Tenant> {
    const idx = db.tenants.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error('Tenant not found');
    db.tenants[idx] = { ...db.tenants[idx], ...data, updated_at: new Date().toISOString() };
    return { ...db.tenants[idx] };
  },

  async getTenantModules(tenantId: string): Promise<TenantModule[]> {
    return db.tenantModules[tenantId] ? [...db.tenantModules[tenantId]] : [];
  },

  async setTenantModules(tenantId: string, moduleIds: string[]): Promise<void> {
    const resolvedTenant = db.tenants.find((t) => t.id === tenantId || t.slug === tenantId);
    const key = resolvedTenant?.id || tenantId;
    db.tenantModules[key] = moduleIds.map((mid, idx) => ({
      id: `tm-${key}-${mid}`,
      tenant_id: key,
      module_id: mid,
      enabled: true,
      config: MODULE_REGISTRY[mid]?.defaultConfig || {},
      sort_order: idx + 1,
    }));
  },

  async updateModuleConfig(tenantId: string, moduleId: string, config: Record<string, any>): Promise<void> {
    const list = db.tenantModules[tenantId] || [];
    const item = list.find((m) => m.module_id === moduleId);
    if (item) {
      item.config = { ...item.config, ...config };
    }
  },
};

export const demoBookingService: BookingService = {
  async getResources(tenantId: string): Promise<Resource[]> {
    return db.resources[tenantId] ? [...db.resources[tenantId]] : [];
  },

  async getAvailableSlots(params: {
    tenantId: string;
    resourceId?: string;
    date: string;
    durationHours?: number;
  }) {
    const tenant = db.tenants.find((t) => t.id === params.tenantId) || db.tenants[0];
    const resource = db.resources[params.tenantId]?.find((r) => r.id === params.resourceId) ||
      db.resources[params.tenantId]?.[0];

    // Determine day of week
    const dayOfWeek = new Date(params.date).toLocaleDateString('en-US', { weekday: 'short' }).toLowerCase();
    const dayHours = tenant.opening_hours[dayOfWeek] || [{ open: '09:00', close: '21:00' }];

    const existing = db.reservations[params.tenantId] || [];
    const resourceBookings = existing
      .filter((r) => !params.resourceId || r.resource_id === params.resourceId)
      .map((r) => ({ startsAt: r.starts_at, endsAt: r.ends_at, quantity: 1 }));

    return generateDaySlots({
      dateStr: params.date,
      openingHours: dayHours,
      slotDurationMinutes: (params.durationHours || 1) * 60,
      bufferMinutes: resource?.buffer_minutes || 15,
      existingBookings: resourceBookings,
      resourceCapacity: resource?.capacity || 1,
    });
  },
};

export const demoOrderService: OrderService = {
  async getProducts(tenantId: string): Promise<Product[]> {
    return db.products[tenantId] ? [...db.products[tenantId]] : [];
  },

  async createOrder(params: {
    tenantId: string;
    customerName: string;
    customerPhone: string;
    items: CartLineItem[];
    tableLabel?: string;
    note?: string;
    paymentMode?: string;
  }) {
    const tenant = db.tenants.find((t) => t.id === params.tenantId) || db.tenants[0];
    const depositPercent = tenant.tax_settings ? 50 : 0;

    const { order, items } = buildOrderSnapshots({
      tenantId: params.tenantId,
      customerName: params.customerName,
      customerPhone: params.customerPhone,
      cartItems: params.items,
      tableLabel: params.tableLabel,
      note: params.note,
      depositPercent,
    });

    const orderId = `order-${Date.now()}`;
    const fullOrder: Order = {
      ...order,
      id: orderId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (!db.orders[params.tenantId]) db.orders[params.tenantId] = [];
    db.orders[params.tenantId].unshift(fullOrder);

    db.orderItems[orderId] = items.map((it, idx) => ({
      ...it,
      id: `oi-${orderId}-${idx}`,
      order_id: orderId,
      created_at: new Date().toISOString(),
    }));

    // If order includes booking, also create reservation record
    const bookingItem = params.items.find((it) => it.type === 'booking');
    if (bookingItem && bookingItem.details) {
      const startsAt = `${bookingItem.details.date}T${bookingItem.details.time_slot || '11:30'}:00.000Z`;
      const endsAt = `${bookingItem.details.date}T${
        parseInt(bookingItem.details.time_slot?.slice(0, 2) || '11', 10) +
        (bookingItem.details.duration_hours || 1)
      }:30:00.000Z`;

      const newRes: Reservation = {
        id: `res-${Date.now()}`,
        tenant_id: params.tenantId,
        kind: 'booking',
        resource_id: bookingItem.details.resource_id,
        customer_name: params.customerName,
        customer_phone: params.customerPhone,
        starts_at: startsAt,
        ends_at: endsAt,
        party_size: 1,
        status: 'confirmed',
        total: fullOrder.total,
        deposit_paid: fullOrder.deposit_due,
        access_pin: '4821',
        order_id: orderId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (!db.reservations[params.tenantId]) db.reservations[params.tenantId] = [];
      db.reservations[params.tenantId].unshift(newRes);
    }

    return { order: fullOrder, razorpayOrderId: `rzp_order_demo_${Date.now()}` };
  },

  async getOrderByToken(token: string): Promise<Order | null> {
    for (const tenantOrders of Object.values(db.orders)) {
      const found = tenantOrders.find((o) => o.public_token === token || o.id === token);
      if (found) {
        return {
          ...found,
          items: db.orderItems[found.id] || [],
        };
      }
    }
    return null;
  },

  async updateOrderStatus(orderId: string, status: Order['status']): Promise<Order> {
    for (const tenantOrders of Object.values(db.orders)) {
      const idx = tenantOrders.findIndex((o) => o.id === orderId || o.public_token === orderId);
      if (idx !== -1) {
        tenantOrders[idx].status = status;
        tenantOrders[idx].updated_at = new Date().toISOString();

        // If completed, automatically punch loyalty cards
        if (status === 'completed') {
          const tenantId = tenantOrders[idx].tenant_id;
          const phone = tenantOrders[idx].customer_phone;
          const card = db.loyaltyCards[tenantId]?.find((c) => c.customer_phone === phone);
          if (card) {
            card.punches += 1;
          }
        }

        return { ...tenantOrders[idx] };
      }
    }
    throw new Error('Order not found');
  },

  async getActiveOrders(tenantId: string): Promise<Order[]> {
    const list = db.orders[tenantId] || [];
    return list.map((o) => ({
      ...o,
      items: db.orderItems[o.id] || [],
    }));
  },
};

export const demoPaymentService: PaymentService = {
  async verifyPayment(params) {
    const order = await demoOrderService.getOrderByToken(params.orderId);
    if (!order) throw new Error('Order not found');

    order.payment_status = 'paid';
    order.deposit_paid = order.deposit_due;
    return { success: true, order };
  },
};

export const demoPushService: PushService = {
  async subscribe(fcmToken: string, tenantId: string) {
    db.pushSubscribersCount[tenantId] = (db.pushSubscribersCount[tenantId] || 1240) + 1;
    return { success: true };
  },

  async broadcast(params) {
    const count = db.pushSubscribersCount[params.tenantId] || 1240;
    db.sentCampaignsCount[params.tenantId] = (db.sentCampaignsCount[params.tenantId] || 0) + 1;
    return { success: true, sentCount: count };
  },
};

export const demoStorageService: StorageService = {
  async getPresignedUploadUrl(filename: string, contentType: string) {
    return {
      uploadUrl: `https://demo-upload.locallink.in/${filename}`,
      publicUrl: `https://images.unsplash.com/photo-1590602847861-f357a9332bbc?w=800&auto=format&fit=crop`,
    };
  },
};
