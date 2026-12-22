// ============================================================
// Snap Shopp — Runtime Empty Store State (No Hardcoded Demo Data)
// ============================================================

import {
  Addon,
  CustomCollection,
  LoyaltyCard,
  LoyaltyProgram,
  Order,
  OrderItem,
  Product,
  QueueToken,
  Reservation,
  Resource,
  Review,
  Tenant,
  TenantModule,
} from '@/types';

export interface DemoDatabaseState {
  tenants: Tenant[];
  tenantModules: Record<string, TenantModule[]>;
  resources: Record<string, Resource[]>;
  products: Record<string, Product[]>;
  addons: Record<string, Addon[]>;
  orders: Record<string, Order[]>;
  orderItems: Record<string, OrderItem[]>;
  reservations: Record<string, Reservation[]>;
  reviews: Record<string, Review[]>;
  queueTokens: Record<string, QueueToken[]>;
  loyaltyPrograms: Record<string, LoyaltyProgram>;
  loyaltyCards: Record<string, LoyaltyCard[]>;
  collections: Record<string, CustomCollection[]>;
  pushSubscribersCount: Record<string, number>;
  sentCampaignsCount: Record<string, number>;
}

export const initialDemoDatabase: DemoDatabaseState = {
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
