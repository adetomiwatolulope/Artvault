import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerAuthUser } from "@/lib/auth/session";
import { CSRF_HEADER_NAME, validateCsrfToken } from "@/lib/auth/csrf";
import {
  ArtworkRegistrationError,
  removeArtworkCertificate,
  replaceArtworkCertificate,
  uploadArtworkCertificate,
} from "@/modules/artworks/services/registration";

const uuidSchema = z.string().uuid();

function mapRegistrationErrorStatus(code: string): number {
  switch (code) {
    case "FORBIDDEN":
    case "IDENTITY_VERIFICATION_REQUIRED":
      return 403;
    case "NOT_FOUND":
    case "PROFILE_MISSING":
      return 404;
    case "NOT_DRAFT":
    case "CERTIFICATE_EXISTS":
      return 409;
    case "FILE_TOO_LARGE":
      return 413;
    case "UNSUPPORTED_FILE_TYPE":
      return 415;
    default:
      return 400;
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getServerAuthUser();
  if (!user) {
    return NextResponse.json({ ok: false, message: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ ok: false, message: "Invalid artwork identifier." }, { status: 400 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid upload payload." }, { status: 400 });
  }

  const headerCsrf = request.headers.get(CSRF_HEADER_NAME) ?? "";
  const formCsrf = typeof formData.get("csrfToken") === "string" ? (formData.get("csrfToken") as string) : "";
  if (!(await validateCsrfToken(headerCsrf || formCsrf))) {
    return NextResponse.json({ ok: false, message: "Invalid request. Please refresh and try again." }, { status: 403 });
  }

  formData.set("artworkId", parsedId.data);
  const replace = formData.get("replace") === "true";

  try {
    const result = replace
      ? await replaceArtworkCertificate(user, formData)
      : await uploadArtworkCertificate(user, formData);
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    if (error instanceof ArtworkRegistrationError) {
      return NextResponse.json(
        { ok: false, code: error.code, message: error.message },
        { status: mapRegistrationErrorStatus(error.code) }
      );
    }
    return NextResponse.json({ ok: false, message: "Unable to upload certificate right now." }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getServerAuthUser();
  if (!user) {
    return NextResponse.json({ ok: false, message: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ ok: false, message: "Invalid artwork identifier." }, { status: 400 });
  }

  const csrfToken = request.headers.get(CSRF_HEADER_NAME) ?? "";
  if (!(await validateCsrfToken(csrfToken))) {
    return NextResponse.json({ ok: false, message: "Invalid request. Please refresh and try again." }, { status: 403 });
  }

  const url = new URL(request.url);
  const certificateId = url.searchParams.get("certificateId") ?? "";
  if (!uuidSchema.safeParse(certificateId).success) {
    return NextResponse.json({ ok: false, message: "Invalid certificate identifier." }, { status: 400 });
  }

  try {
    await removeArtworkCertificate(user, id, certificateId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ArtworkRegistrationError) {
      return NextResponse.json(
        { ok: false, code: error.code, message: error.message },
        { status: mapRegistrationErrorStatus(error.code) }
      );
    }
    return NextResponse.json({ ok: false, message: "Unable to remove certificate right now." }, { status: 500 });
  }
}
