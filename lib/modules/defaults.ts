// ============================================================
// LocalLink — Universal Module Config Defaults & Resolver
// Single source of truth shared between Customer Storefront
// (/store/[slug]) and Merchant Admin Panel (/admin/live).
// ============================================================

import { Tenant, TenantModule } from '@/types';
import { MODULE_REGISTRY } from './registry';

export interface StaffMemberItem {
  id: string;
  name: string;
  role: string;
  exp: string;
  rateInr: number;
}

export interface RentalItemConfig {
  id: string;
  name: string;
  description: string;
  unit: string;
  rateInr: number;
}

export interface ClassBatchConfig {
  id: string;
  name: string;
  schedule: string;
  seatsLeft: number;
  priceInr: number;
}

export interface PassTicketConfig {
  id: string;
  name: string;
  perks: string;
  priceInr: number;
}

export interface MembershipPlanConfig {
  id: string;
  name: string;
  billingCycle: string;
  perks: string;
  priceInr: number;
}

export interface DigitalProductConfig {
  id: string;
  name: string;
  description: string;
  priceInr: number;
  fileUrl?: string;
}

export interface CouponConfigItem {
  id: string;
  code: string;
  percentOff: number;
  description: string;
}

export interface GiftCardConfigItem {
  id: string;
  name: string;
  amountInr: number;
}

export interface WalletPackConfig {
  id: string;
  name: string;
  payInr: number;
  creditInr: number;
}

export interface ListingShowcaseConfig {
  id: string;
  title: string;
  tag: string;
  priceInr: number;
  details?: string;
}

export interface PortfolioItemConfig {
  id: string;
  title: string;
  imageUrl: string;
}

export interface BranchItemConfig {
  id: string;
  name: string;
  address: string;
  phone?: string;
}

export interface CustomCollectionItemConfig {
  id: string;
  name: string;
  note: string;
  priceInr: number;
}

export interface TeamRoleMemberConfig {
  id: string;
  name: string;
  role: string;
}

export interface FaqItemConfig {
  id: string;
  q: string;
  a: string;
}

export function getDefaultModuleConfig(moduleId: string, tenant?: Partial<Tenant> | null): Record<string, any> {
  const storeName = tenant?.name || 'Our Store';
  const city = tenant?.city || 'Local';
  const address = tenant?.address || 'Main Street';
  const phone = tenant?.phone || '+91 98765 00000';
  const baseDef = MODULE_REGISTRY[moduleId]?.defaultConfig || {};

  switch (moduleId) {
    case 'bookings':
      return {
        slot_duration_minutes: baseDef.slot_duration_minutes ?? 60,
        buffer_minutes: baseDef.buffer_minutes ?? 15,
        advance_days: baseDef.advance_days ?? 14,
        durations: [1, 2, 3, 4],
      };

    case 'staff_services':
      return {
        allow_any_staff: true,
        badge_text: 'Instant Slot',
        slots: ['10:00 AM', '11:30 AM', '02:00 PM', '04:30 PM', '06:00 PM'],
        staff: [] satisfies StaffMemberItem[],
      };

    case 'table_reservations':
      return {
        heading: 'Table Reservations',
        badge_text: 'Free Table Hold',
        max_party_size: 12,
        turn_time_minutes: 90,
        seating_zones: ['Indoor AC', 'Outdoor Patio', 'Window Booth'],
        slots: ['01:00 PM', '07:30 PM', '08:30 PM', '09:30 PM'],
      };

    case 'rentals':
      return {
        heading: 'Equipment & Item Rentals',
        badge_text: 'Refundable Deposit',
        subtitle: '',
        security_deposit_required: true,
        items: [] satisfies RentalItemConfig[],
      };

    case 'classes':
      return {
        heading: 'Classes & Batches',
        max_capacity: 25,
        items: [] satisfies ClassBatchConfig[],
      };

    case 'passes':
      return {
        heading: 'Event Passes & QR Tickets',
        badge_text: 'Gate QR Included',
        subtitle: '',
        gate_scan_enabled: true,
        items: [] satisfies PassTicketConfig[],
      };

    case 'memberships':
      return {
        heading: 'Memberships & Plans',
        badge_text: 'Membership',
        allow_freeze: true,
        plans: [] satisfies MembershipPlanConfig[],
      };

    case 'queue_tokens':
      return {
        heading: 'Walk-In Queue Tokens',
        initial_ahead_count: 0,
        avg_wait_per_token_min: 10,
        token_prefix: 'Q-',
      };

    case 'catalog':
      return {
        show_prices: true,
        subtitle: '',
        categories: Array.isArray(baseDef.categories) ? baseDef.categories : ['Menu'],
      };

    case 'ordering':
      return {
        allow_notes: true,
        table_ordering: true,
        min_order_inr: 0,
        order_cta_label: tenant?.terminology?.order_cta || '+ Add',
      };

    case 'delivery':
      return {
        badge_text: 'Local Delivery Available',
        default_fee_inr: 0,
        free_over_inr: 0,
        eta_text: '30–45 mins',
        delivery_zones: city ? `${city}` : '',
      };

    case 'custom_orders':
      return {
        heading: `Request Custom ${tenant?.terminology?.enquiry || 'Order'}`,
        badge_text: 'Fast Reply',
        placeholder: 'Describe your custom order, date, size, and budget...',
        require_deposit: true,
      };

    case 'digital_products':
      return {
        heading: 'Digital Downloads',
        link_expiry_hours: 48,
        items: [] satisfies DigitalProductConfig[],
      };

    case 'gift_coupons':
      return {
        heading: 'Coupons & Gift Vouchers',
        coupons: [] satisfies CouponConfigItem[],
        gift_cards: [] satisfies GiftCardConfigItem[],
      };

    case 'addons':
      return {
        section_title: 'Optional Add-ons',
      };

    case 'quotes_leads':
      return {
        heading: `Request Custom Quote / ${tenant?.terminology?.enquiry || 'Enquiry'}`,
        badge_text: 'Fast Reply',
        placeholder: 'Describe what you need (date, budget, custom requirements)...',
      };

    case 'home_service_dispatch':
      return {
        heading: 'Home Service Visit & Dispatch',
        badge_text: 'Doorstep Visit',
        service_areas: city ? `${city}` : '',
        dispatch_hours: '9:00 AM – 8:00 PM',
        visit_fee_inr: 0,
      };

    case 'intake_forms':
      return {
        title: 'Digital Intake & Consent Form',
        description: '',
        field_placeholder: 'Allergies, preferences, or notes...',
        consent_text: 'I confirm details are accurate & accept service guidelines.',
      };

    case 'listings':
      return {
        heading: 'Featured Showcase Listings',
        badge_text: 'Featured',
        items: [] satisfies ListingShowcaseConfig[],
      };

    case 'portfolio':
      return {
        heading: 'Portfolio & Work Gallery',
        items: [] satisfies PortfolioItemConfig[],
      };

    case 'payments':
      return {
        payout_provider: 'demo_sandbox',
        deposit_required: true,
        deposit_percent: 50,
        mode: 'online_deposit',
        razorpay_key_id: '',
        razorpay_account_id: '',
        upi_id: '',
        upi_payee_name: storeName,
        has_razorpay_secret: false,
        secret_preview: '',
      };

    case 'invoicing_tax':
      return {
        tax_name: tenant?.tax_settings?.tax_name || 'GST',
        rate_percent: tenant?.tax_settings?.rate_percent ?? 5,
        inclusive: tenant?.tax_settings?.inclusive ?? true,
        tax_id: tenant?.tax_settings?.tax_id || '',
      };

    case 'donations':
      return {
        campaign_title: 'Community Fund Campaign',
        goal_inr: 0,
        raised_inr: 0,
        presets: [100, 500, 1000],
      };

    case 'wallet_credits':
      return {
        heading: 'Customer Prepaid Wallet',
        subtitle: '',
        packs: [] satisfies WalletPackConfig[],
      };

    case 'loyalty':
      return {
        heading: 'Digital Loyalty Stamp Card',
        required_count: 5,
        rule_text: 'Complete 5 Visits & Unlock 1 Free Reward',
        reward_text: '1 Free Reward',
      };

    case 'reviews':
      return {
        allow_photos: true,
        heading: 'Customer Reviews',
      };

    case 'push_campaigns':
      return {
        headline: 'Store Alerts',
        subtitle: `Get updates and openings from ${storeName}.`,
        button_text: 'Notify Me',
      };

    case 'announcements':
      return {
        banner_text: '',
      };

    case 'contact_chat':
      return {
        whatsapp_number: tenant?.whatsapp_number || phone,
        hours_label: '',
        faqs: [] satisfies FaqItemConfig[],
      };

    case 'inventory':
      return {
        low_stock_threshold: 5,
        show_stock_badge: true,
      };

    case 'team_roles':
      return {
        heading: 'Our Team & Specialists',
        members: [] satisfies TeamRoleMemberConfig[],
      };

    case 'multi_location':
      return {
        heading: 'Select Store Branch / Outlet',
        branches: [] satisfies BranchItemConfig[],
      };

    case 'analytics':
      return {
        daily_target_inr: 5000,
        track_conversions: true,
      };

    case 'multilingual':
      return {
        supported_languages: ['en', 'hi'],
        tagline_hi: '',
      };

    case 'custom_collections':
      return {
        heading: 'Custom Collections',
        badge_text: 'Updated',
        items: [] satisfies CustomCollectionItemConfig[],
      };

    default:
      return { ...baseDef };
  }
}

export function resolveModuleConfig<T extends Record<string, any> = Record<string, any>>(
  modules: TenantModule[] | undefined,
  moduleId: string,
  tenant?: Partial<Tenant> | null
): T {
  const defaults = getDefaultModuleConfig(moduleId, tenant);
  const found = modules?.find((m) => m.module_id === moduleId);
  const stored = found?.config && typeof found.config === 'object' ? found.config : {};
  return { ...defaults, ...stored } as T;
}
