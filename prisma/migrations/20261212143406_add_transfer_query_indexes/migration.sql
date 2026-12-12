-- CreateIndex
CREATE INDEX "TransferRequest_initiatorId_idx" ON "TransferRequest"("initiatorId");

-- CreateIndex
CREATE INDEX "TransferRequest_newOwnerEmail_idx" ON "TransferRequest"("newOwnerEmail");
