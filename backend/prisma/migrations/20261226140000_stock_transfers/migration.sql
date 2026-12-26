CREATE TYPE "StockTransferStatus" AS ENUM (
    'REQUESTED',
    'APPROVED',
    'REJECTED',
    'DISPATCHED',
    'PARTIALLY_RECEIVED',
    'RECEIVED',
    'DISCREPANCY',
    'CANCELLED'
);

CREATE TYPE "StockTransferEventType" AS ENUM (
    'REQUESTED',
    'APPROVED',
    'REJECTED',
    'CANCELLED',
    'DISPATCHED',
    'RECEIVED',
    'DISCREPANCY_REPORTED'
);

CREATE TABLE "stock_transfers" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "source_branch_id" UUID NOT NULL,
    "destination_branch_id" UUID NOT NULL,
    "requested_by_id" UUID NOT NULL,
    "approved_by_id" UUID,
    "rejected_by_id" UUID,
    "status" "StockTransferStatus" NOT NULL DEFAULT 'REQUESTED',
    "reason" TEXT,
    "decision_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "approved_at" TIMESTAMPTZ(6),
    "dispatched_at" TIMESTAMPTZ(6),
    "received_at" TIMESTAMPTZ(6),

    CONSTRAINT "stock_transfers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "stock_transfer_items" (
    "id" UUID NOT NULL,
    "transfer_id" UUID NOT NULL,
    "variant_id" UUID NOT NULL,
    "requested_qty" INTEGER NOT NULL,
    "approved_qty" INTEGER,
    "dispatched_qty" INTEGER NOT NULL DEFAULT 0,
    "received_qty" INTEGER NOT NULL DEFAULT 0,
    "accepted_qty" INTEGER NOT NULL DEFAULT 0,
    "damaged_qty" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "stock_transfer_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "stock_transfer_items_requested_qty_positive" CHECK ("requested_qty" > 0),
    CONSTRAINT "stock_transfer_items_approved_qty_positive" CHECK ("approved_qty" IS NULL OR "approved_qty" > 0),
    CONSTRAINT "stock_transfer_items_quantities_nonnegative" CHECK (
        "dispatched_qty" >= 0 AND "received_qty" >= 0 AND "accepted_qty" >= 0 AND "damaged_qty" >= 0
    ),
    CONSTRAINT "stock_transfer_items_dispatched_not_over_approved" CHECK ("approved_qty" IS NULL OR "dispatched_qty" <= "approved_qty"),
    CONSTRAINT "stock_transfer_items_receipt_split_valid" CHECK ("accepted_qty" + "damaged_qty" = "received_qty"),
    CONSTRAINT "stock_transfer_items_received_not_over_dispatched" CHECK ("received_qty" <= "dispatched_qty")
);

CREATE TABLE "stock_transfer_events" (
    "id" UUID NOT NULL,
    "transfer_id" UUID NOT NULL,
    "actor_id" UUID,
    "event_type" "StockTransferEventType" NOT NULL,
    "reason" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_transfer_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "stock_transfers_business_id_status_created_at_idx"
ON "stock_transfers"("business_id", "status", "created_at");

CREATE INDEX "stock_transfers_source_branch_id_status_idx"
ON "stock_transfers"("source_branch_id", "status");

CREATE INDEX "stock_transfers_destination_branch_id_status_idx"
ON "stock_transfers"("destination_branch_id", "status");

CREATE INDEX "stock_transfers_requested_by_id_idx"
ON "stock_transfers"("requested_by_id");

CREATE UNIQUE INDEX "stock_transfer_items_transfer_id_variant_id_key"
ON "stock_transfer_items"("transfer_id", "variant_id");

CREATE INDEX "stock_transfer_items_variant_id_idx"
ON "stock_transfer_items"("variant_id");

CREATE INDEX "stock_transfer_events_transfer_id_created_at_idx"
ON "stock_transfer_events"("transfer_id", "created_at");

CREATE INDEX "stock_transfer_events_actor_id_idx"
ON "stock_transfer_events"("actor_id");

ALTER TABLE "stock_transfer_items"
ADD CONSTRAINT "stock_transfer_items_transfer_id_fkey"
FOREIGN KEY ("transfer_id") REFERENCES "stock_transfers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "stock_transfer_events"
ADD CONSTRAINT "stock_transfer_events_transfer_id_fkey"
FOREIGN KEY ("transfer_id") REFERENCES "stock_transfers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "stock_transfers"
ADD CONSTRAINT "stock_transfers_distinct_branches"
CHECK ("source_branch_id" <> "destination_branch_id");
