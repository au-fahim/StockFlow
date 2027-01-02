CREATE TYPE "SignInMethod" AS ENUM ('PASSWORD', 'GOOGLE');

ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;
ALTER TABLE "users" ADD COLUMN "google_id" TEXT;
CREATE UNIQUE INDEX "users_google_id_key" ON "users"("google_id");

ALTER TABLE "sessions" ADD COLUMN "sign_in_method" "SignInMethod" NOT NULL DEFAULT 'PASSWORD';
