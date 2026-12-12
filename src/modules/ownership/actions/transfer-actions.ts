"use server";

import { revalidatePath } from "next/cache";
import { requireServerAuthUser } from "@/lib/auth/session";
import { validateCsrfToken } from "@/lib/auth/csrf";
import {
  TransferError,
  initiateTransfer,
  acceptTransfer,
  cancelTransfer,
  markOwnershipPossiblyOutdated,
} from "@/modules/ownership/services/transfers";

export type TransferActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
};

function getCsrf(formData: FormData): string {
  const v = formData.get("csrfToken");
  return typeof v === "string" ? v : "";
}

function getString(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

async function requireAuthAndCsrf(formData: FormData) {
  const user = await requireServerAuthUser();
  const ok = await validateCsrfToken(getCsrf(formData));
  if (!ok) throw new TransferError("INVALID_CSRF", "Invalid request. Please refresh and try again.");
  return user;
}

function mapError(e: unknown): TransferActionState {
  if (e instanceof TransferError) {
    const message =
      e.code === "FORBIDDEN" ? "You do not have permission to perform this action." :
      e.code === "NOT_OWNER" ? e.message :
      e.code === "INVALID_RECIPIENT" ? e.message :
      e.code === "SELF_TRANSFER" ? e.message :
      e.code === "DUPLICATE_PENDING" ? e.message :
      e.code === "NOT_ELIGIBLE" ? e.message :
      e.code === "NOT_FOUND" ? e.message :
      e.code === "FROZEN" ? e.message :
      e.code === "CANCELLED" ? e.message :
      e.code === "ALREADY_CONFIRMED" ? e.message :
      e.code === "NOT_ACTIONABLE" ? e.message :
      e.code === "INVALID_INPUT" ? e.message :
      e.code === "TRANSFER_STATE_CHANGED" ? e.message :
      e.message;
    return { ok: false, message };
  }
  return { ok: false, message: "Something went wrong. Please try again." };
}

export async function initiateTransferAction(_prev: TransferActionState, formData: FormData): Promise<TransferActionState> {
  try {
    const user = await requireAuthAndCsrf(formData);
    const artworkId = getString(formData, "artworkId");
    const newOwnerEmail = getString(formData, "newOwnerEmail");
    const result = await initiateTransfer(user, { artworkId, newOwnerEmail });
    revalidatePath("/transfers");
    return { ok: true, message: result.status === "FROZEN" ? "Transfer request recorded but frozen due to a conflicting claim." : "Transfer request sent." };
  } catch (e) {
    return mapError(e);
  }
}

export async function acceptTransferAction(_prev: TransferActionState, formData: FormData): Promise<TransferActionState> {
  try {
    const user = await requireAuthAndCsrf(formData);
    const transferId = getString(formData, "transferId");
    const result = await acceptTransfer(user, transferId);
    revalidatePath("/transfers");
    return {
      ok: true,
      message: result.status === "CONFIRMED" ? "Transfer confirmed. Ownership has been updated." : "Your acceptance has been recorded.",
    };
  } catch (e) {
    return mapError(e);
  }
}

export async function cancelTransferAction(_prev: TransferActionState, formData: FormData): Promise<TransferActionState> {
  try {
    const user = await requireAuthAndCsrf(formData);
    const transferId = getString(formData, "transferId");
    await cancelTransfer(user, transferId);
    revalidatePath("/transfers");
    return { ok: true, message: "Transfer request cancelled." };
  } catch (e) {
    return mapError(e);
  }
}

export async function markPossiblyOutdatedAction(_prev: TransferActionState, formData: FormData): Promise<TransferActionState> {
  try {
    const user = await requireAuthAndCsrf(formData);
    const ownershipRecordId = getString(formData, "ownershipRecordId");
    await markOwnershipPossiblyOutdated(user, ownershipRecordId);
    revalidatePath("/transfers");
    return { ok: true, message: "Ownership record marked as possibly outdated." };
  } catch (e) {
    return mapError(e);
  }
}
