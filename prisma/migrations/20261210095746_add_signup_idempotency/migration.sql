-- CreateTable
CREATE TABLE "SignupIdempotencyRecord" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "userId" TEXT,
    "responseCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SignupIdempotencyRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SignupIdempotencyRecord_key_key" ON "SignupIdempotencyRecord"("key");

-- CreateIndex
CREATE INDEX "SignupIdempotencyRecord_email_idx" ON "SignupIdempotencyRecord"("email");

-- CreateIndex
CREATE INDEX "SignupIdempotencyRecord_expiresAt_idx" ON "SignupIdempotencyRecord"("expiresAt");
