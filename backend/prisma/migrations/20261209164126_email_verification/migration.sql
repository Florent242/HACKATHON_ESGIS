-- AlterTable
ALTER TABLE "users" ADD COLUMN     "email_verified_at" TIMESTAMP(3);

-- Les comptes créés avant l'introduction de la vérification email sont
-- considérés comme vérifiés : ils ne doivent pas être bloqués à la connexion.
UPDATE "users"
SET "email_verified_at" = "created_at"
WHERE "email_verified_at" IS NULL;
