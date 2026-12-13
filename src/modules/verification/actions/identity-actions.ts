"use server";

import { revalidatePath } from "next/cache";
import { requireServerAuthUser } from "@/lib/auth/session";
import { validateCsrfToken } from "@/lib/auth/csrf";
import {
  IdentityVerificationError,
  beginIdentityVerification,
} from "@/modules/verification/services/identity";

export type IdentityVerificationActionState = {
  ok: boolean;
  message?: string;
  status?: "PENDING" | "PASSED" | "FAILED";
  simulation?: boolean;
};

function getCsrf(formData: FormData): string {
  const value = formData.get("csrfToken");
  return typeof value === "string" ? value : "";
}

function mapError(error: unknown): IdentityVerificationActionState {
  if (error instanceof IdentityVerificationError) {
    return { ok: false, message: error.message };
  }
  return { ok: false, message: "Something went wrong. Please try again." };
}

export async function beginIdentityVerificationAction(
  _prev: IdentityVerificationActionState,
  formData: FormData
): Promise<IdentityVerificationActionState> {
  try {
    const user = await requireServerAuthUser();
    const csrfOk = await validateCsrfToken(getCsrf(formData));
    if (!csrfOk) {
      return { ok: false, message: "Invalid request. Please refresh and try again." };
    }

    const result = await beginIdentityVerification(user);

    revalidatePath("/onboarding");
    revalidatePath("/dashboard");
    revalidatePath("/settings");
    revalidatePath("/register-artwork");

    return {
      ok: result.status === "PASSED",
      status: result.status,
      simulation: result.simulation,
      message:
        result.status === "PASSED"
          ? result.simulation
            ? "Identity verification recorded through the local simulation provider."
            : "Identity verification passed."
          : "Identity verification did not pass. You can try again.",
    };
  } catch (error) {
    return mapError(error);
  }
}
