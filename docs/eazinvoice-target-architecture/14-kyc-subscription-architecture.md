# 14 — KYC and subscription architecture

KYC: Business → capture information/documents → explicit submit → pending → admin review → verified/rejected → correction/resubmit. Subscription: current plan → select upgrade → eligibility/KYC check → payment → provider verification → activation → entitlement sync. Upload is not submit, submit is not verification, payment is not verification, and verification is not activation. Existing KYC reviewer, Razorpay verification and entitlement sync authorities are preserved.

