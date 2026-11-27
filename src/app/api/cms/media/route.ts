import { NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/auth";
import { isCloudinaryConfigured } from "@/lib/integrations";

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/svg+xml",
  "application/pdf",
]);

export async function GET() {
  const auth = await requireApiPermission("cms.view");
  if (auth.error) return auth.error;

  const assets = await prisma.mediaAsset.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ assets });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const folder = String(formData.get("folder") || "general");
    const title = String(formData.get("title") || file?.name || "Asset");
    const altText = String(formData.get("altText") || title);

    if (!file) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "File exceeds 10 MB limit" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let url = "";
    let publicId: string | null = null;

    if (isCloudinaryConfigured()) {
      cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
      });

      const uploaded = await new Promise<{ secure_url: string; public_id: string }>(
        (resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            { folder: `nd-electronics/${folder}`, resource_type: "auto" },
            (err, result) => {
              if (err || !result) reject(err || new Error("Upload failed"));
              else resolve({ secure_url: result.secure_url, public_id: result.public_id });
            }
          );
          stream.end(buffer);
        }
      );
      url = uploaded.secure_url;
      publicId = uploaded.public_id;
    } else {
      const safeExt = path.extname(file.name).replace(/[^a-zA-Z0-9.]/g, "") || ".bin";
      const fileName = `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}${safeExt}`;
      const uploadDir = path.join(process.cwd(), "public", "uploads", "media");
      await mkdir(uploadDir, { recursive: true });
      await writeFile(path.join(uploadDir, fileName), buffer);
      url = `/uploads/media/${fileName}`;
    }

    const asset = await prisma.mediaAsset.create({
      data: {
        title,
        url,
        publicId,
        fileType: file.type === "application/pdf" ? "DOCUMENT" : "IMAGE",
        mimeType: file.type,
        fileSize: file.size,
        folder,
        altText,
        uploadedById: auth.user.id,
      },
    });

    return NextResponse.json({ asset }, { status: 201 });
  } catch (err) {
    console.error("Media upload error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  await prisma.mediaAsset.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
