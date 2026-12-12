-- CreateEnum
CREATE TYPE "ArtworkPriceType" AS ENUM ('ASKING_PRICE', 'ESTIMATED_VALUE', 'NOT_FOR_SALE');

-- AlterTable
ALTER TABLE "Artwork" ADD COLUMN     "priceAmountMinor" INTEGER,
ADD COLUMN     "priceCurrency" TEXT,
ADD COLUMN     "priceType" "ArtworkPriceType";
