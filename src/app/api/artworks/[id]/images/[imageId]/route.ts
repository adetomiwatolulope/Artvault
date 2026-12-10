import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerAuthUser } from "@/lib/auth/session";
import { CSRF_HEADER_NAME, validateCsrfToken } from "@/lib/auth/csrf";
import { ArtworkRegistrationError, removeArtworkImage } from "@/modules/artworks/services/registration";

const uuidSchema = z.string().uuid();

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; imageId: string }> }
) {
  const user = await getServerAuthUser();
  if (!user) {
    return NextResponse.json({ ok: false, message: "Authentication required." }, { status: 401 });
  }

  const { id, imageId } = await context.params;
  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(imageId).success) {
    return NextResponse.json({ ok: false, message: "Invalid identifier." }, { status: 400 });
  }

  const csrfToken = request.headers.get(CSRF_HEADER_NAME) ?? "";
  if (!(await validateCsrfToken(csrfToken))) {
    return NextResponse.json({ ok: false, message: "Invalid request. Please refresh and try again." }, { status: 403 });
  }

  try {
    await removeArtworkImage(user, id, imageId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ArtworkRegistrationError) {
      const status =
        error.code === "FORBIDDEN" ? 403 :
        error.code === "NOT_FOUND" ? 404 :
        error.code === "NOT_DRAFT" ? 409 : 400;
      return NextResponse.json({ ok: false, code: error.code, message: error.message }, { status });
    }
    return NextResponse.json({ ok: false, message: "Unable to remove image right now." }, { status: 500 });
  }
}
