-- ============================================================
-- LocalLink — Phase 3 Migration: Admin Approvals & Map Metadata
-- ============================================================

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS price_starting TEXT,
  ADD COLUMN IF NOT EXISTS min_price_inr INT,
  ADD COLUMN IF NOT EXISTS highlights TEXT[] DEFAULT ARRAY[]::TEXT[];

CREATE INDEX IF NOT EXISTS idx_tenants_approval_status ON public.tenants(approval_status);

-- Approve pre-seeded showcase tenants and populate map coordinates
UPDATE public.tenants
SET
  approval_status = 'approved',
  approved_at = COALESCE(approved_at, NOW()),
  lat = COALESCE(lat, 12.9716),
  lng = COALESCE(lng, 77.6412)
WHERE slug IN ('aurastudio', 'drsmile', 'apexfitness', 'quickfix', 'skyline');
