-- The business sector of a shop (groceries, fashion, ...). Empty until chosen.
ALTER TABLE "Shop" ADD COLUMN "industry" TEXT;
CREATE INDEX "Shop_industry_idx" ON "Shop"("industry");
