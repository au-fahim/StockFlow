CREATE TYPE "AiJobStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED');
CREATE TYPE "ProductDraftStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'REJECTED');

CREATE TABLE "ai_jobs" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "requested_by_user_id" UUID NOT NULL,
    "status" "AiJobStatus" NOT NULL DEFAULT 'PENDING',
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "error_code" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),
    CONSTRAINT "ai_jobs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "product_drafts" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "requested_by_user_id" UUID NOT NULL,
    "suggested_category_id" UUID,
    "reviewer_member_id" UUID,
    "product_id" UUID,
    "status" "ProductDraftStatus" NOT NULL DEFAULT 'DRAFT',
    "title" TEXT NOT NULL,
    "description" TEXT,
    "attributes" JSONB,
    "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "seo_title" TEXT,
    "seo_description" TEXT,
    "source_image_url" TEXT,
    "review_note" TEXT,
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "product_drafts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "product_drafts_job_id_key" ON "product_drafts"("job_id");
CREATE UNIQUE INDEX "product_drafts_product_id_key" ON "product_drafts"("product_id");
CREATE INDEX "ai_jobs_business_id_requested_by_user_id_created_at_idx" ON "ai_jobs"("business_id", "requested_by_user_id", "created_at");
CREATE INDEX "product_drafts_business_id_status_created_at_idx" ON "product_drafts"("business_id", "status", "created_at");
CREATE INDEX "product_drafts_business_id_requested_by_user_id_idx" ON "product_drafts"("business_id", "requested_by_user_id");

ALTER TABLE "ai_jobs" ADD CONSTRAINT "ai_jobs_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_jobs" ADD CONSTRAINT "ai_jobs_requested_by_user_id_fkey" FOREIGN KEY ("requested_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "product_drafts" ADD CONSTRAINT "product_drafts_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_drafts" ADD CONSTRAINT "product_drafts_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "ai_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_drafts" ADD CONSTRAINT "product_drafts_requested_by_user_id_fkey" FOREIGN KEY ("requested_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "product_drafts" ADD CONSTRAINT "product_drafts_suggested_category_id_fkey" FOREIGN KEY ("suggested_category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "product_drafts" ADD CONSTRAINT "product_drafts_reviewer_member_id_fkey" FOREIGN KEY ("reviewer_member_id") REFERENCES "business_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "product_drafts" ADD CONSTRAINT "product_drafts_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
