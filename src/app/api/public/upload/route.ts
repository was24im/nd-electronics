import { NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isCloudinaryConfigured } from "@/lib/integrations";

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`pub-upload:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WEBP, or PDF files are allowed." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File size must be under 5 MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeExt = path.extname(file.name).replace(/[^a-zA-Z0-9.]/g, "") || ".bin";
    const fileName = `query-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${safeExt}`;

    if (isCloudinaryConfigured()) {
      cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
      });

      const uploaded = await new Promise<{ secure_url: string; public_id: string }>(
        (resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            { folder: "nd-electronics/queries", resource_type: "auto" },
            (err, result) => {
              if (err || !result) reject(err || new Error("Upload failed"));
              else resolve({ secure_url: result.secure_url, public_id: result.public_id });
            }
          );
          stream.end(buffer);
        }
      );

      return NextResponse.json({ url: uploaded.secure_url, name: file.name });
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "queries");
    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, fileName), buffer);

    return NextResponse.json({
      url: `/uploads/queries/${fileName}`,
      name: file.name,
    });
  } catch (err) {
    console.error("Public upload error:", err);
    return NextResponse.json({ error: "File upload failed" }, { status: 500 });
  }
}
