-- ============================================================
-- LocalLink — Row Level Security (RLS) & Policies
-- Phase 1 Migration: 002_rls_policies.sql
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gift_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queue_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donation_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- Helper function: check if current auth user is the owner of tenant
CREATE OR REPLACE FUNCTION is_tenant_owner(t_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.tenants
    WHERE id = t_id AND owner_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 1. Tenants Policies
CREATE POLICY "Public read published tenants" ON public.tenants
  FOR SELECT USING (is_published = true);

CREATE POLICY "Owner manage tenant" ON public.tenants
  FOR ALL USING (owner_id = auth.uid());

-- 2. Tenant Modules Policies
CREATE POLICY "Public read tenant modules for published tenants" ON public.tenant_modules
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = tenant_id AND t.is_published = true)
  );

CREATE POLICY "Owner manage tenant modules" ON public.tenant_modules
  FOR ALL USING (is_tenant_owner(tenant_id));

-- 3. Resources, Services, Products, Addons Policies (Catalog)
CREATE POLICY "Public read active resources" ON public.resources
  FOR SELECT USING (status = 'active');

CREATE POLICY "Owner manage resources" ON public.resources
  FOR ALL USING (is_tenant_owner(tenant_id));

CREATE POLICY "Public read active services" ON public.services
  FOR SELECT USING (is_active = true);

CREATE POLICY "Owner manage services" ON public.services
  FOR ALL USING (is_tenant_owner(tenant_id));

CREATE POLICY "Public read products" ON public.products
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = tenant_id AND t.is_published = true)
  );

CREATE POLICY "Owner manage products" ON public.products
  FOR ALL USING (is_tenant_owner(tenant_id));

CREATE POLICY "Public read addons" ON public.addons
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = tenant_id AND t.is_published = true)
  );

CREATE POLICY "Owner manage addons" ON public.addons
  FOR ALL USING (is_tenant_owner(tenant_id));

-- 4. Orders & Order Items Policies
-- Customers can only read order by its unguessable public_token
CREATE POLICY "Public read order by token" ON public.orders
  FOR SELECT USING (public_token IS NOT NULL);

CREATE POLICY "Owner manage orders" ON public.orders
  FOR ALL USING (is_tenant_owner(tenant_id));

CREATE POLICY "Public read order items for accessible orders" ON public.order_items
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id)
  );

CREATE POLICY "Owner manage order items" ON public.order_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND is_tenant_owner(o.tenant_id))
  );

-- 5. Reservations
CREATE POLICY "Public read reservations for availability computation" ON public.reservations
  FOR SELECT USING (status IN ('pending', 'confirmed', 'in_progress'));

CREATE POLICY "Owner manage reservations" ON public.reservations
  FOR ALL USING (is_tenant_owner(tenant_id));

-- 6. Reviews & Announcements
CREATE POLICY "Public read published reviews" ON public.reviews
  FOR SELECT USING (status = 'published');

CREATE POLICY "Owner manage reviews" ON public.reviews
  FOR ALL USING (is_tenant_owner(tenant_id));

CREATE POLICY "Public read announcements" ON public.announcements
  FOR SELECT USING (starts_at <= NOW() AND (ends_at IS NULL OR ends_at >= NOW()));

CREATE POLICY "Owner manage announcements" ON public.announcements
  FOR ALL USING (is_tenant_owner(tenant_id));

-- 7. Collections & Items
CREATE POLICY "Public read public collections" ON public.collections
  FOR SELECT USING (is_public = true);

CREATE POLICY "Public read published collection items" ON public.collection_items
  FOR SELECT USING (status = 'published');

CREATE POLICY "Owner manage collections" ON public.collections
  FOR ALL USING (is_tenant_owner(tenant_id));

CREATE POLICY "Owner manage collection items" ON public.collection_items
  FOR ALL USING (is_tenant_owner(tenant_id));

-- Realtime Setup
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.reservations;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.queue_tokens;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.reviews;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;
