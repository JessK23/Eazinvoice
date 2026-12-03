-- EAZINVOICE CANDIDATE ONLY. RLS activation is intentionally fail-closed.
-- Do not activate policies until a trusted transaction-local authority function
-- exists that validates the presented capability without caller-controlled GUCs.
-- This candidate records the exact activation boundary for the R4.3 gate.
DO $$ BEGIN
  IF to_regprocedure('public.eazinvoice_validate_company_context(text,text,text,text)') IS NULL THEN
    RAISE EXCEPTION 'RLS activation blocked: trusted company context validator is unavailable';
  END IF;
END $$;
