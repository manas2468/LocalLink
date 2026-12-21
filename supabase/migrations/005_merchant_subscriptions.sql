-- ============================================================
-- Snap Shopp — Phase 5 Migration: Merchant Memberships & Subscriptions
-- Stores platform membership subscriptions and payment intents.
-- Customers browse & buy from storefronts for FREE;
-- business owners activate Monthly or Yearly memberships to create
-- or make a storefront live.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.merchant_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  email TEXT,
  phone TEXT,
  plan_id TEXT NOT NULL CHECK (plan_id IN ('monthly', 'yearly')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled')),
  amount_paise INT NOT NULL CHECK (amount_paise > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  razorpay_order_id TEXT NOT NULL,
  razorpay_payment_id TEXT NOT NULL UNIQUE,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_merchant_subs_user ON public.merchant_subscriptions(user_id, expires_at DESC);
CREATE INDEX IF NOT EXISTS idx_merchant_subs_email ON public.merchant_subscriptions(email, expires_at DESC);

CREATE TABLE IF NOT EXISTS public.subscription_payment_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  plan_id TEXT NOT NULL CHECK (plan_id IN ('monthly', 'yearly')),
  amount_paise INT NOT NULL CHECK (amount_paise > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  razorpay_order_id TEXT NOT NULL UNIQUE,
  integrity_sig TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'paid', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 hours')
);

ALTER TABLE public.merchant_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_payment_intents ENABLE ROW LEVEL SECURITY;

-- Strict server-only access: zero anon/authenticated policies so public/client
-- keys can never read, insert, update, or tamper with subscription state.
DROP TRIGGER IF EXISTS tr_merchant_subscriptions_updated_at ON public.merchant_subscriptions;
CREATE TRIGGER tr_merchant_subscriptions_updated_at
  BEFORE UPDATE ON public.merchant_subscriptions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
