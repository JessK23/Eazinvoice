CREATE UNIQUE INDEX a1_customers_company_id_uq ON eazinvoice_customers(company_id,id);
CREATE UNIQUE INDEX a1_vendors_company_id_uq ON eazinvoice_vendors(company_id,id);
CREATE UNIQUE INDEX a1_invoices_company_id_uq ON eazinvoice_invoices(company_id,id);
CREATE UNIQUE INDEX a1_payments_company_id_uq ON eazinvoice_payments(company_id,id);
CREATE UNIQUE INDEX a1_allocations_company_id_uq ON eazinvoice_payment_allocations(company_id,id);
CREATE UNIQUE INDEX a1_purchase_orders_company_id_uq ON eazinvoice_purchase_orders(company_id,id);
