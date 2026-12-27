-- AlterTable
ALTER TABLE "MonitoredSite" ADD COLUMN     "statusPublic" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "statusSlug" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "MonitoredSite_statusSlug_key" ON "MonitoredSite"("statusSlug");
