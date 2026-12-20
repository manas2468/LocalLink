// ============================================================
// LocalLink — Pricing Engine (lib/engines/pricing.ts)
// The single source of truth for all monetary calculations.
// All values in integer minor units (paise or cents).
// ============================================================

export interface PricingInputItem {
  name: string;
  unitPrice: number; // minor units
  quantity: number;
  addons?: { name: string; price: number }[];
}

export interface PricingCoupon {
  code: string;
  type: 'percent' | 'flat' | 'free_item';
  value: number; // percent (e.g. 10 for 10%) or flat minor units
  minOrder?: number;
}

export interface PricingTaxConfig {
  taxId?: string | null;
  taxName?: string;
  ratePercent: number; // e.g. 5 for 5%
  inclusive: boolean;
}

export interface PricingCalculationParams {
  items: PricingInputItem[];
  coupon?: PricingCoupon | null;
  deliveryFee?: number; // minor units
  taxConfig?: PricingTaxConfig;
  depositPercent?: number; // e.g. 50 for 50%
  walletCreditAvailable?: number; // minor units
  giftCardAvailable?: number; // minor units
}

export interface PricingBreakdown {
  itemsSubtotal: number;
  addonsSubtotal: number;
  grossSubtotal: number;
  discountAmount: number;
  netSubtotal: number;
  taxAmount: number;
  taxName: string;
  isTaxInclusive: boolean;
  deliveryFee: number;
  total: number;
  depositDue: number;
  balancePayableVenue: number;
  walletApplied: number;
  giftCardApplied: number;
  finalOnlinePayable: number;
}

/**
 * Pure calculation function executed both on server (checkout validation)
 * and client (for deterministic live display).
 */
export function calculatePricing(params: PricingCalculationParams): PricingBreakdown {
  const {
    items = [],
    coupon = null,
    deliveryFee = 0,
    taxConfig = { ratePercent: 0, inclusive: true, taxName: 'Tax' },
    depositPercent = 0,
    walletCreditAvailable = 0,
    giftCardAvailable = 0,
  } = params;

  // 1. Compute Base Item Subtotal and Add-ons Subtotal
  let itemsSubtotal = 0;
  let addonsSubtotal = 0;

  for (const item of items) {
    const qty = Math.max(1, Math.floor(item.quantity || 1));
    itemsSubtotal += Math.round(item.unitPrice * qty);

    if (item.addons && Array.isArray(item.addons)) {
      for (const addon of item.addons) {
        addonsSubtotal += Math.round(addon.price * qty);
      }
    }
  }

  const grossSubtotal = itemsSubtotal + addonsSubtotal;

  // 2. Coupon Discount Application
  let discountAmount = 0;
  if (coupon && grossSubtotal >= (coupon.minOrder || 0)) {
    if (coupon.type === 'percent') {
      discountAmount = Math.round((grossSubtotal * coupon.value) / 100);
    } else if (coupon.type === 'flat') {
      discountAmount = Math.min(grossSubtotal, Math.round(coupon.value));
    }
    // Cap discount to not exceed grossSubtotal
    discountAmount = Math.max(0, Math.min(discountAmount, grossSubtotal));
  }

  const netSubtotal = grossSubtotal - discountAmount;

  // 3. Tax Calculation (Inclusive or Exclusive)
  let taxAmount = 0;
  const taxRate = Math.max(0, taxConfig.ratePercent || 0);

  if (taxRate > 0) {
    if (taxConfig.inclusive) {
      // Inclusive: netSubtotal already contains tax.
      // taxAmount = netSubtotal - (netSubtotal / (1 + rate/100))
      taxAmount = Math.round(netSubtotal - (netSubtotal * 10000) / (10000 + taxRate * 100));
    } else {
      // Exclusive: tax added on top
      taxAmount = Math.round((netSubtotal * taxRate) / 100);
    }
  }

  // 4. Delivery Fee & Total Calculation
  const finalDeliveryFee = Math.max(0, Math.round(deliveryFee));
  const total = taxConfig.inclusive
    ? netSubtotal + finalDeliveryFee
    : netSubtotal + taxAmount + finalDeliveryFee;

  // 5. Deposit calculation
  let depositDue = total;
  let balancePayableVenue = 0;

  if (depositPercent > 0 && depositPercent < 100) {
    depositDue = Math.round((total * depositPercent) / 100);
    balancePayableVenue = total - depositDue;
  }

  // 6. Wallet Credit & Gift Card Deductions (applied to the amount due now)
  let remainingDue = depositDue;
  let walletApplied = 0;
  let giftCardApplied = 0;

  if (walletCreditAvailable > 0 && remainingDue > 0) {
    walletApplied = Math.min(walletCreditAvailable, remainingDue);
    remainingDue -= walletApplied;
  }

  if (giftCardAvailable > 0 && remainingDue > 0) {
    giftCardApplied = Math.min(giftCardAvailable, remainingDue);
    remainingDue -= giftCardApplied;
  }

  return {
    itemsSubtotal,
    addonsSubtotal,
    grossSubtotal,
    discountAmount,
    netSubtotal,
    taxAmount,
    taxName: taxConfig.taxName || 'GST',
    isTaxInclusive: taxConfig.inclusive,
    deliveryFee: finalDeliveryFee,
    total,
    depositDue,
    balancePayableVenue,
    walletApplied,
    giftCardApplied,
    finalOnlinePayable: Math.max(0, remainingDue),
  };
}
