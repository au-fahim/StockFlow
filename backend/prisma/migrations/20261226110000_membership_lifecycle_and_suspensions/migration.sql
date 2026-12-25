CREATE TYPE "MembershipSuspensionStatus" AS ENUM ('ACTIVE', 'REVOKED');

CREATE TABLE "membership_suspensions" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "business_member_id" UUID NOT NULL,
    "branch_id" UUID,
    "reason" TEXT NOT NULL,
    "suspended_by_id" UUID NOT NULL,
    "status" "MembershipSuspensionStatus" NOT NULL DEFAULT 'ACTIVE',
    "starts_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ends_at" TIMESTAMPTZ(6),
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "membership_suspensions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "membership_suspensions_business_id_business_member_id_status_idx"
ON "membership_suspensions"("business_id", "business_member_id", "status");

CREATE INDEX "membership_suspensions_branch_id_status_idx"
ON "membership_suspensions"("branch_id", "status");

CREATE INDEX "membership_suspensions_ends_at_idx"
ON "membership_suspensions"("ends_at");

ALTER TABLE "membership_suspensions"
ADD CONSTRAINT "membership_suspensions_business_id_fkey"
FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "membership_suspensions"
ADD CONSTRAINT "membership_suspensions_business_member_id_fkey"
FOREIGN KEY ("business_member_id") REFERENCES "business_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "membership_suspensions"
ADD CONSTRAINT "membership_suspensions_branch_id_fkey"
FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "membership_suspensions"
ADD CONSTRAINT "membership_suspensions_suspended_by_id_fkey"
FOREIGN KEY ("suspended_by_id") REFERENCES "business_members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
