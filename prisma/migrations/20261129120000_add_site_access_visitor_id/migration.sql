-- 既存テーブルへの列・インデックスの追加だけなので、RLS（20261016120000_enable_rls）の設定はそのまま効く。

-- AlterTable
ALTER TABLE "site_access_logs" ADD COLUMN     "visitorId" TEXT;

-- AlterTable
ALTER TABLE "daily_site_reports" ADD COLUMN     "uniqueVisitorCount" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "site_access_logs_createdAt_visitorId_idx" ON "site_access_logs"("createdAt", "visitorId");
