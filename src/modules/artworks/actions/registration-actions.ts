"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireServerAuthUser } from "@/lib/auth/session";
import { validateCsrfToken } from "@/lib/auth/csrf";
import {
  saveDraftArtwork,
  uploadArtworkImage,
  removeArtworkImage,
  uploadArtworkCertificate,
  removeArtworkCertificate,
  submitArtworkForVerification,
  ArtworkRegistrationError,
} from "@/modules/artworks/services/registration";

export type RegistrationActionState = {
  ok: boolean;
  message?: string;
  artworkId?: string;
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
  if (!ok) throw new ArtworkRegistrationError("INVALID_CSRF", "Invalid request. Please refresh and try again.");
  return user;
}

function mapError(e: unknown, artworkId?: string): RegistrationActionState {
  if (e instanceof ArtworkRegistrationError) {
    const message =
      e.code === "IDENTITY_VERIFICATION_REQUIRED" ? e.message :
      e.code === "FORBIDDEN" ? "You do not have permission to register artwork." :
      e.code === "NOT_DRAFT" ? "This artwork draft can no longer be edited." :
      e.code === "NOT_FOUND" ? "Artwork draft not found." :
      e.code === "INVALID_INPUT" ? e.message :
      e.code === "IMAGE_REQUIRED" ? e.message :
      e.code === "FILE_TOO_LARGE" ? e.message :
      e.code === "UNSUPPORTED_FILE_TYPE" ? e.message :
      e.code === "INVALID_FILE_CONTENT" ? e.message :
      e.code === "CERTIFICATE_EXISTS" ? e.message :
      e.message;
    return { ok: false, message, artworkId };
  }
  return { ok: false, message: "Something went wrong. Please try again.", artworkId };
}

export async function saveDraftAction(_: RegistrationActionState, formData: FormData): Promise<RegistrationActionState> {
  const artworkId = getString(formData, "artworkId") || undefined;
  try {
    const user = await requireAuthAndCsrf(formData);
    const result = await saveDraftArtwork(user, formData);
    revalidatePath("/register-artwork");
    revalidatePath("/collections");
    return { ok: true, message: "Draft saved.", artworkId: result.artworkId };
  } catch (e) {
    return mapError(e, artworkId);
  }
}

export async function saveDraftAndExitAction(formData: FormData): Promise<void> {
  const user = await requireAuthAndCsrf(formData);
  await saveDraftArtwork(user, formData);
  revalidatePath("/collections");
  redirect("/collections");
}

export async function uploadArtworkImageAction(_: RegistrationActionState, formData: FormData): Promise<RegistrationActionState> {
  const artworkId = getString(formData, "artworkId") || undefined;
  try {
    const user = await requireAuthAndCsrf(formData);
    const result = await uploadArtworkImage(user, formData);
    revalidatePath("/register-artwork");
    return { ok: true, message: "Image uploaded.", artworkId: result.artworkId };
  } catch (e) {
    return mapError(e, artworkId);
  }
}

export async function removeArtworkImageAction(formData: FormData): Promise<void> {
  try {
    const user = await requireAuthAndCsrf(formData);
    const artworkId = getString(formData, "artworkId");
    const imageId = getString(formData, "imageId");
    if (!artworkId || !imageId) return;
    await removeArtworkImage(user, artworkId, imageId);
    revalidatePath("/register-artwork");
  } catch {
    // UI keeps current state; refresh will reflect server truth.
  }
}

export async function uploadCertificateAction(_: RegistrationActionState, formData: FormData): Promise<RegistrationActionState> {
  const artworkId = getString(formData, "artworkId") || undefined;
  try {
    const user = await requireAuthAndCsrf(formData);
    const result = await uploadArtworkCertificate(user, formData);
    revalidatePath("/register-artwork");
    return { ok: true, message: "Certificate uploaded.", artworkId: result.artworkId };
  } catch (e) {
    return mapError(e, artworkId);
  }
}

export async function removeCertificateAction(formData: FormData): Promise<void> {
  try {
    const user = await requireAuthAndCsrf(formData);
    const artworkId = getString(formData, "artworkId");
    const certificateId = getString(formData, "certificateId");
    if (!artworkId || !certificateId) return;
    await removeArtworkCertificate(user, artworkId, certificateId);
    revalidatePath("/register-artwork");
  } catch {
    // UI keeps current state; refresh will reflect server truth.
  }
}

export async function submitArtworkAction(_: RegistrationActionState, formData: FormData): Promise<RegistrationActionState> {
  const artworkId = getString(formData, "artworkId") || undefined;
  try {
    const user = await requireAuthAndCsrf(formData);
    const result = await submitArtworkForVerification(user, formData);
    revalidatePath("/collections");
    revalidatePath("/dashboard");
    redirect(`/register-artwork?submitted=${result.artworkId}`);
  } catch (e) {
    // redirect throws
    if (typeof e === "object" && e !== null && "digest" in e) throw e;
    return mapError(e, artworkId);
  }
}
