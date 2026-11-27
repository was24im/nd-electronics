import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/auth";
import { Prisma } from "@prisma/client";
import { logActivity } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  const body = await request.json();
  if (!body.pageId || !body.type || !body.title) {
    return NextResponse.json(
      { error: "pageId, type, and title are required" },
      { status: 400 }
    );
  }

  const maxSort = await prisma.websiteSection.aggregate({
    where: { pageId: body.pageId },
    _max: { sortOrder: true },
  });

  const section = await prisma.websiteSection.create({
    data: {
      pageId: body.pageId,
      type: body.type,
      title: body.title,
      subtitle: body.subtitle || null,
      sortOrder: (maxSort._max.sortOrder ?? -1) + 1,
      isVisible: body.isVisible ?? true,
      isDraft: body.isDraft ?? false,
      content: (body.content || {}) as Prisma.InputJsonValue,
      styles: (body.styles || {
        bgColor: "#ffffff",
        textColor: "#0f172a",
        accentColor: "#2563eb",
      }) as Prisma.InputJsonValue,
    },
  });

  await logActivity({
    userId: auth.user.id,
    action: "CREATE",
    module: "CMS",
    entityType: "WebsiteSection",
    entityId: section.id,
    summary: `Added ${section.type} section "${section.title}"`,
  });

  return NextResponse.json({ section }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  const body = await request.json();
  if (!body.id) {
    return NextResponse.json({ error: "Section id required" }, { status: 400 });
  }

  const existing = await prisma.websiteSection.findUnique({
    where: { id: body.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Section not found" }, { status: 404 });
  }

  const section = await prisma.websiteSection.update({
    where: { id: body.id },
    data: {
      title: body.title ?? existing.title,
      subtitle: body.subtitle !== undefined ? body.subtitle : existing.subtitle,
      isVisible:
        body.isVisible !== undefined ? Boolean(body.isVisible) : existing.isVisible,
      isDraft: body.isDraft !== undefined ? Boolean(body.isDraft) : existing.isDraft,
      content:
        body.content !== undefined
          ? (body.content as Prisma.InputJsonValue)
          : (existing.content as Prisma.InputJsonValue),
      styles:
        body.styles !== undefined
          ? (body.styles as Prisma.InputJsonValue)
          : (existing.styles as Prisma.InputJsonValue),
    },
  });

  await logActivity({
    userId: auth.user.id,
    action: "UPDATE",
    module: "CMS",
    entityType: "WebsiteSection",
    entityId: section.id,
    summary: `Updated section "${section.title}"`,
  });

  return NextResponse.json({ section });
}

export async function DELETE(request: Request) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Section id required" }, { status: 400 });
  }

  await prisma.websiteSection.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
