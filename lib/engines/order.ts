// ============================================================
// LocalLink — Cart and Order Engine (lib/engines/order.ts)
// Manages immutable item snapshots, quantity mutations,
// and order construction.
// ============================================================

import { CartLineItem, Order, OrderItem, Product, Resource } from '@/types';
import { calculatePricing } from './pricing';

export function createCartBookingItem(params: {
  resource: Resource;
  date: string;
  timeSlot: string;
  durationHours?: number;
  addons?: { id: string; name: string; price: number }[];
}): CartLineItem {
  const { resource, date, timeSlot, durationHours = 1, addons = [] } = params;
  const basePrice = resource.rate * durationHours;

  return {
    id: `booking-${resource.id}-${date}-${timeSlot}`,
    type: 'booking',
    reference_id: resource.id,
    name: `${resource.name} (${durationHours} hr)`,
    unit_price: basePrice,
    quantity: 1,
    details: {
      resource_id: resource.id,
      resource_name: resource.name,
      date,
      time_slot: timeSlot,
      duration_hours: durationHours,
      addons,
    },
  };
}

export function createCartProductItem(product: Product, quantity = 1): CartLineItem {
  return {
    id: `prod-${product.id}`,
    type: 'product',
    reference_id: product.id,
    name: product.name,
    unit_price: product.price,
    quantity,
  };
}

export function buildOrderSnapshots(params: {
  tenantId: string;
  customerName: string;
  customerPhone: string;
  cartItems: CartLineItem[];
  tableLabel?: string;
  note?: string;
  depositPercent?: number;
  taxConfig?: { ratePercent: number; inclusive: boolean; taxName?: string };
}): { order: Omit<Order, 'id' | 'created_at' | 'updated_at'>; items: Omit<OrderItem, 'id' | 'order_id' | 'created_at'>[] } {
  const {
    tenantId,
    customerName,
    customerPhone,
    cartItems,
    tableLabel,
    note,
    depositPercent = 0,
    taxConfig,
  } = params;

  // Snapshot pricing items
  const pricingItems = cartItems.map((item) => ({
    name: item.name,
    unitPrice: item.unit_price,
    quantity: item.quantity,
    addons: item.details?.addons?.map((a) => ({ name: a.name, price: a.price })),
  }));

  const pricing = calculatePricing({
    items: pricingItems,
    depositPercent,
    taxConfig,
  });

  // Generate unguessable public order token
  const randomHex = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  const publicToken = `ord_${randomHex}`;

  const order: Omit<Order, 'id' | 'created_at' | 'updated_at'> = {
    tenant_id: tenantId,
    customer_name: customerName,
    customer_phone: customerPhone,
    status: 'pending',
    subtotal: pricing.grossSubtotal,
    deposit_due: pricing.depositDue,
    deposit_paid: 0,
    total: pricing.total,
    payment_status: 'unpaid',
    table_label: tableLabel,
    note,
    public_token: publicToken,
  };

  const items: Omit<OrderItem, 'id' | 'order_id' | 'created_at'>[] = [];

  for (const item of cartItems) {
    items.push({
      item_type: item.type,
      reference_id: item.reference_id,
      name_snapshot: item.name,
      unit_price_snapshot: item.unit_price,
      quantity: item.quantity,
    });

    // Also snapshot individual addons as line items
    if (item.details?.addons) {
      for (const addon of item.details.addons) {
        items.push({
          item_type: 'addon',
          reference_id: addon.id,
          name_snapshot: `${addon.name} (Add-on for ${item.name})`,
          unit_price_snapshot: addon.price,
          quantity: item.quantity,
        });
      }
    }
  }

  return { order, items };
}
