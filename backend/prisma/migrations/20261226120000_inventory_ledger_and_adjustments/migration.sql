CREATE TYPE "InventoryMovementType" AS ENUM (
    'PURCHASE_RECEIPT',
    'POS_SALE',
    'ORDER_RESERVATION',
    'RESERVATION_RELEASE',
    'TRANSFER_DISPATCH',
    'TRANSFER_RECEIPT',
    'RETURN_RESTOCK',
    'STOCK_ADJUSTMENT'
);

CREATE TYPE "StockAdjustmentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

CREATE TABLE "inventory_ledger_entries" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "variant_id" UUID NOT NULL,
    "movement_type" "InventoryMovementType" NOT NULL,
    "quantity_delta" INTEGER NOT NULL,
    "reference_type" TEXT,
    "reference_id" UUID,
    "actor_id" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_ledger_entries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "stock_adjustment_requests" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "variant_id" UUID NOT NULL,
    "requested_delta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "StockAdjustmentStatus" NOT NULL DEFAULT 'PENDING',
    "requested_by_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "rejected_by_id" UUID,
    "decision_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "resolved_at" TIMESTAMPTZ(6),

    CONSTRAINT "stock_adjustment_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "inventory_ledger_entries_business_id_branch_id_created_at_idx"
ON "inventory_ledger_entries"("business_id", "branch_id", "created_at");

CREATE INDEX "inventory_ledger_entries_business_id_variant_id_created_at_idx"
ON "inventory_ledger_entries"("business_id", "variant_id", "created_at");

CREATE INDEX "inventory_ledger_entries_reference_type_reference_id_idx"
ON "inventory_ledger_entries"("reference_type", "reference_id");

CREATE INDEX "stock_adjustment_requests_business_id_status_created_at_idx"
ON "stock_adjustment_requests"("business_id", "status", "created_at");

CREATE INDEX "stock_adjustment_requests_branch_id_status_created_at_idx"
ON "stock_adjustment_requests"("branch_id", "status", "created_at");

CREATE INDEX "stock_adjustment_requests_variant_id_idx"
ON "stock_adjustment_requests"("variant_id");

CREATE INDEX "stock_adjustment_requests_requested_by_id_idx"
ON "stock_adjustment_requests"("requested_by_id");
