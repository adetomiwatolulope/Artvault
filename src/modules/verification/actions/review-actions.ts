"use server";

import { revalidatePath } from "next/cache";
import { requireServerAuthUser } from "@/lib/auth/session";
import { validateCsrfToken } from "@/lib/auth/csrf";
import {
  ReviewError,
  approveArtwork,
  resolveDuplicateFlag,
} from "@/modules/verification/services/review";
import { duplicateVerdictSchema } from "@/modules/verification/schemas/review";

export type ReviewActionState = {
  ok: boolean;
  message?: string;
};

function getString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function requireAuthAndCsrf(formData: FormData) {
  const user = await requireServerAuthUser();
  const csrfOk = await validateCsrfToken(getString(formData, "csrfToken"));
  if (!csrfOk) throw new ReviewError("INVALID_CSRF", "Invalid request. Please refresh and try again.");
  return user;
}

function mapError(error: unknown): ReviewActionState {
  if (error instanceof ReviewError) {
    return { ok: false, message: error.message };
  }
  return { ok: false, message: "Something went wrong. Please try again." };
}

export async function resolveDuplicateFlagAction(
  _prev: ReviewActionState,
  formData: FormData
): Promise<ReviewActionState> {
  try {
    const user = await requireAuthAndCsrf(formData);
    const parsed = duplicateVerdictSchema.safeParse({
      flagId: getString(formData, "flagId"),
      verdict: getString(formData, "verdict"),
    });
    if (!parsed.success) {
      return { ok: false, message: "Choose a valid reviewer verdict." };
    }
    const result = await resolveDuplicateFlag(user, parsed.data);
    revalidatePath("/review");
    revalidatePath(`/review/${result.artworkId}`);
    revalidatePath("/notifications");
    return {
      ok: true,
      message: result.verdict === "CONFIRMED_MATCH" ? "Duplicate match confirmed." : "Duplicate flag marked as a false positive.",
    };
  } catch (error) {
    return mapError(error);
  }
}

export async function approveArtworkAction(
  _prev: ReviewActionState,
  formData: FormData
): Promise<ReviewActionState> {
  try {
    const user = await requireAuthAndCsrf(formData);
    const result = await approveArtwork(user, getString(formData, "artworkId"));
    revalidatePath("/review");
    revalidatePath(`/review/${result.artworkId}`);
    revalidatePath("/collections");
    revalidatePath(`/collections/${result.artworkId}`);
    revalidatePath("/notifications");
    revalidatePath("/dashboard");
    return { ok: true, message: "Artwork verified. The artist has been notified." };
  } catch (error) {
    return mapError(error);
  }
}
