ALTER TABLE "payments" ADD COLUMN "provider_charge_id" TEXT;
ALTER TABLE "refunds" ADD COLUMN "provider_refund_id" TEXT;
ALTER TABLE "customer_profiles" ADD COLUMN "stripe_customer_id" TEXT;
CREATE UNIQUE INDEX "customer_profiles_stripe_customer_id_key" ON "customer_profiles"("stripe_customer_id");
