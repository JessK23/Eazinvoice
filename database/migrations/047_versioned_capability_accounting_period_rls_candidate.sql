-- Candidate only: operation-bound RLS integration for accounting periods.
-- Not in the authoritative manifest and not for production activation.
BEGIN;

DO $$
BEGIN
  IF to_regclass('public.eazinvoice_accounting_periods') IS NULL THEN
    RAISE EXCEPTION 'Accounting-period table is required';
  END IF;
  IF to_regprocedure('public.eazinvoice_tenant_capability_valid_for_operation(text,text)') IS NULL THEN
    RAISE EXCEPTION 'Migration 046 operation validator is required';
  END IF;
  IF to_regprocedure('public.eazinvoice_tenant_capability_valid_for_business(text)') IS NULL THEN
    RAISE EXCEPTION 'Migration 032 legacy validator is required';
  END IF;
END $$;

ALTER TABLE public.eazinvoice_accounting_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eazinvoice_accounting_periods FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS eazinvoice_capability_tenant_isolation ON public.eazinvoice_accounting_periods;
DROP POLICY IF EXISTS eazinvoice_accounting_periods_versioned_select ON public.eazinvoice_accounting_periods;
DROP POLICY IF EXISTS eazinvoice_accounting_periods_versioned_insert ON public.eazinvoice_accounting_periods;
DROP POLICY IF EXISTS eazinvoice_accounting_periods_versioned_update ON public.eazinvoice_accounting_periods;
DROP POLICY IF EXISTS eazinvoice_accounting_periods_versioned_delete ON public.eazinvoice_accounting_periods;

-- Legacy capability access is retained for existing application paths. A v1
-- capability must carry the exact operation required by each table action.
CREATE POLICY eazinvoice_accounting_periods_versioned_select
  ON public.eazinvoice_accounting_periods
  FOR SELECT TO eazinvoice_tenant_runtime
  USING (
    public.eazinvoice_tenant_capability_valid_for_business(business_id)
    OR public.eazinvoice_tenant_capability_valid_for_operation(business_id, 'accounting-period:read')
    OR public.eazinvoice_tenant_capability_valid_for_operation(business_id, 'accounting-period:status')
  );

CREATE POLICY eazinvoice_accounting_periods_versioned_insert
  ON public.eazinvoice_accounting_periods
  FOR INSERT TO eazinvoice_tenant_runtime
  WITH CHECK (
    public.eazinvoice_tenant_capability_valid_for_business(business_id)
    OR public.eazinvoice_tenant_capability_valid_for_operation(business_id, 'accounting-period:create')
  );

CREATE POLICY eazinvoice_accounting_periods_versioned_update
  ON public.eazinvoice_accounting_periods
  FOR UPDATE TO eazinvoice_tenant_runtime
  USING (
    public.eazinvoice_tenant_capability_valid_for_business(business_id)
    OR public.eazinvoice_tenant_capability_valid_for_operation(business_id, 'accounting-period:status')
  )
  WITH CHECK (
    public.eazinvoice_tenant_capability_valid_for_business(business_id)
    OR public.eazinvoice_tenant_capability_valid_for_operation(business_id, 'accounting-period:status')
  );

-- Versioned capabilities never authorize deletion. Legacy behavior remains
-- available only through the pre-existing legacy capability contract.
CREATE POLICY eazinvoice_accounting_periods_versioned_delete
  ON public.eazinvoice_accounting_periods
  FOR DELETE TO eazinvoice_tenant_runtime
  USING (public.eazinvoice_tenant_capability_valid_for_business(business_id));

INSERT INTO public.eazinvoice_migrations (migration_name)
VALUES ('047_versioned_capability_accounting_period_rls_candidate')
ON CONFLICT (migration_name) DO NOTHING;
COMMIT;
