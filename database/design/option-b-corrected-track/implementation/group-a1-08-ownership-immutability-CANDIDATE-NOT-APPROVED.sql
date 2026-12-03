-- CANDIDATE ONLY; must run only after authorized historical population.
CREATE OR REPLACE FUNCTION eazinvoice_a1_ownership_immutable() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$ BEGIN IF NEW.company_id IS DISTINCT FROM OLD.company_id OR NEW.business_id IS DISTINCT FROM OLD.business_id THEN RAISE EXCEPTION 'Batch A1 ownership is immutable for %',TG_TABLE_NAME USING ERRCODE='42501'; END IF; RETURN NEW; END $$;
CREATE TRIGGER a1_customers_ownership_immutable BEFORE UPDATE ON eazinvoice_customers FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_vendors_ownership_immutable BEFORE UPDATE ON eazinvoice_vendors FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_invoices_ownership_immutable BEFORE UPDATE ON eazinvoice_invoices FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_invoice_items_ownership_immutable BEFORE UPDATE ON eazinvoice_invoice_items FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_payments_ownership_immutable BEFORE UPDATE ON eazinvoice_payments FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_payment_allocations_ownership_immutable BEFORE UPDATE ON eazinvoice_payment_allocations FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_purchase_orders_ownership_immutable BEFORE UPDATE ON eazinvoice_purchase_orders FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
CREATE TRIGGER a1_purchase_order_items_ownership_immutable BEFORE UPDATE ON eazinvoice_purchase_order_items FOR EACH ROW EXECUTE FUNCTION eazinvoice_a1_ownership_immutable();
