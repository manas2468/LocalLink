-- ============================================================
-- LocalLink — Phase 4 Migration: Per-Merchant Payment Accounts
-- Each merchant store settles customer payments directly into
-- its own Razorpay account, Route account, or direct UPI ID.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.merchant_payment_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  payout_provider TEXT NOT NULL DEFAULT 'demo_sandbox'
    CHECK (payout_provider IN ('merchant_razorpay', 'razorpay_route', 'merchant_upi', 'pay_at_venue', 'demo_sandbox')),
  razorpay_key_id TEXT,
  razorpay_key_secret_enc TEXT,
  razorpay_account_id TEXT,
  upi_id TEXT,
  upi_payee_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.merchant_payment_accounts ENABLE ROW LEVEL SECURITY;

-- Public anon/authenticated clients can never select secrets from this table.
-- Server routes access via SUPABASE_SERVICE_ROLE_KEY only.
CREATE TRIGGER tr_merchant_payment_accounts_updated_at
  BEFORE UPDATE ON public.merchant_payment_accounts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
