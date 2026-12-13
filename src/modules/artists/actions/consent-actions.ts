"use server";

import { revalidatePath } from "next/cache";
import { requireServerAuthUser } from "@/lib/auth/session";
import { validateCsrfToken } from "@/lib/auth/csrf";
import {
  RegistrationRequestError,
  acceptRegistrationRequest,
  createRegistrationRequest,
  declineRegistrationRequest,
} from "@/modules/artists/services/registration-requests";

export type ConsentActionState = {
  ok: boolean;
  message?: string;
  requestId?: string;
};

function getString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function requireAuthAndCsrf(formData: FormData) {
  const user = await requireServerAuthUser();
  const ok = await validateCsrfToken(getString(formData, "csrfToken"));
  if (!ok) {
    throw new RegistrationRequestError("INVALID_CSRF", "Invalid request. Please refresh and try again.");
  }
  return user;
}

function mapError(error: unknown): ConsentActionState {
  if (error instanceof RegistrationRequestError) {
    return { ok: false, message: error.message };
  }
  return { ok: false, message: "Something went wrong. Please try again." };
}

export async function createRegistrationRequestAction(
  _prev: ConsentActionState,
  formData: FormData
): Promise<ConsentActionState> {
  try {
    const user = await requireAuthAndCsrf(formData);
    const result = await createRegistrationRequest(user, {
      artistEmail: getString(formData, "artistEmail"),
      proposedTitle: getString(formData, "proposedTitle"),
      proposedMedium: getString(formData, "proposedMedium"),
      proposedDimensions: getString(formData, "proposedDimensions"),
      proposedCreationDate: getString(formData, "proposedCreationDate"),
    });
    revalidatePath("/consent-requests");
    return { ok: true, message: `Consent request sent to ${result.artistName}.`, requestId: result.requestId };
  } catch (error) {
    return mapError(error);
  }
}

export async function acceptConsentAction(
  _prev: ConsentActionState,
  formData: FormData
): Promise<ConsentActionState> {
  try {
    const user = await requireAuthAndCsrf(formData);
    const result = await acceptRegistrationRequest(user, {
      requestId: getString(formData, "requestId"),
    });
    revalidatePath("/consent-requests");
    revalidatePath("/collections");
    return {
      ok: true,
      message: "Consent recorded. A draft artwork has been created for you; add images before submitting it.",
      requestId: result.requestId,
    };
  } catch (error) {
    return mapError(error);
  }
}

export async function declineConsentAction(
  _prev: ConsentActionState,
  formData: FormData
): Promise<ConsentActionState> {
  try {
    const user = await requireAuthAndCsrf(formData);
    const result = await declineRegistrationRequest(user, {
      requestId: getString(formData, "requestId"),
    });
    revalidatePath("/consent-requests");
    return { ok: true, message: "Consent request declined. No artwork record was created.", requestId: result.requestId };
  } catch (error) {
    return mapError(error);
  }
}
