import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { AREA_ACCESS, requireStaff } from "@/lib/auth";
import { ApiError, assertSameOrigin, handleApiError } from "@/lib/http";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const MAX_BYTES = 3 * 1024 * 1024; // stays under Vercel's 4.5 MB request limit
const ALLOWED: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/**
 * Uploads an image to Supabase Storage (never to local disk: Vercel's disk is temporary).
 * Staff managers only. The file type is checked on the server, not just by its name.
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireStaff(AREA_ACCESS.admin);

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "No file received.");
    const extension = ALLOWED[file.type];
    if (!extension) throw new ApiError(400, "Please upload a JPG, PNG or WebP image.");
    if (file.size > MAX_BYTES) throw new ApiError(400, "Image is too large (max 3 MB).");

    const folder = form.get("folder") === "branding" ? "branding" : "menu";
    const path = `${folder}/${randomUUID()}.${extension}`;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET ?? "menu-images";

    const supabase = createSupabaseAdminClient();
    const { error } = await supabase.storage.from(bucket).upload(path, Buffer.from(await file.arrayBuffer()), {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });
    if (error) {
      console.error("Storage upload failed:", error.message);
      throw new ApiError(502, "Could not store the image. Check your Supabase Storage setup.");
    }
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return NextResponse.json({ url: data.publicUrl });
  } catch (error) {
    return handleApiError(error);
  }
}
