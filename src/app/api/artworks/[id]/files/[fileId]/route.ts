import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerAuthUser } from "@/lib/auth/session";
import { getAuthorizedPrivateFile, PrivateFileAccessError } from "@/modules/artworks/services/private-files";

const uuidSchema = z.string().uuid();
const kindSchema = z.enum(["image", "certificate"]);

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; fileId: string }> }
) {
  const user = await getServerAuthUser();
  if (!user) {
    return NextResponse.json({ ok: false, message: "Authentication required." }, { status: 401 });
  }

  const { id, fileId } = await context.params;
  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(fileId).success) {
    return NextResponse.json({ ok: false, message: "Invalid identifier." }, { status: 400 });
  }

  const url = new URL(request.url);
  const kindParsed = kindSchema.safeParse(url.searchParams.get("kind"));
  const expRaw = url.searchParams.get("exp");
  const sig = url.searchParams.get("sig") ?? "";
  const exp = expRaw ? Number(expRaw) : NaN;

  if (!kindParsed.success || !Number.isFinite(exp) || !sig) {
    return NextResponse.json({ ok: false, message: "Invalid file access parameters." }, { status: 403 });
  }

  try {
    const file = await getAuthorizedPrivateFile({
      user,
      artworkId: id,
      fileId,
      kind: kindParsed.data,
      exp,
      sig,
    });

    const body = new Blob([Uint8Array.from(file.bytes)], { type: file.mimeType });
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(file.bytes.byteLength),
        "Content-Disposition": `inline; filename="${file.filename}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof PrivateFileAccessError) {
      return NextResponse.json({ ok: false, code: error.code, message: error.message }, { status: error.status });
    }
    return NextResponse.json({ ok: false, message: "Unable to serve file." }, { status: 500 });
  }
}
