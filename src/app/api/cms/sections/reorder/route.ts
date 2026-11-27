import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/auth";

export async function POST(request: Request) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  const body = await request.json();
  const orderedIds = Array.isArray(body.orderedIds) ? (body.orderedIds as string[]) : [];

  if (orderedIds.length === 0) {
    return NextResponse.json({ error: "orderedIds required" }, { status: 400 });
  }

  await prisma.$transaction(
    orderedIds.map((id, idx) =>
      prisma.websiteSection.update({
        where: { id },
        data: { sortOrder: idx },
      })
    )
  );

  return NextResponse.json({ success: true });
}
