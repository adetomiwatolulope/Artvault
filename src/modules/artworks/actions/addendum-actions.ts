"use server";

import { revalidatePath } from "next/cache";
import { requireServerAuthUser } from "@/lib/auth/session";
import { validateCsrfToken } from "@/lib/auth/csrf";
import { ArtworkAddendumError, addArtworkAddendum } from "@/modules/artworks/services/addenda";

export type AddendumActionState = {
  ok: boolean;
  message?: string;
};

function getString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function mapError(error: unknown): AddendumActionState {
  if (error instanceof ArtworkAddendumError) {
    return { ok: false, message: error.message };
  }
  return { ok: false, message: "Something went wrong. Please try again." };
}

export async function addArtworkAddendumAction(
  _prev: AddendumActionState,
  formData: FormData
): Promise<AddendumActionState> {
  try {
    const user = await requireServerAuthUser();
    const csrfOk = await validateCsrfToken(getString(formData, "csrfToken"));
    if (!csrfOk) return { ok: false, message: "Invalid request. Please refresh and try again." };

    const result = await addArtworkAddendum(user, {
      artworkId: getString(formData, "artworkId"),
      note: getString(formData, "note"),
    });

    revalidatePath(`/collections/${result.artworkId}`);
    revalidatePath("/collections");
    revalidatePath("/verify-provenance");
    return { ok: true, message: "Addendum recorded on the artwork's provenance record." };
  } catch (error) {
    return mapError(error);
  }
}
