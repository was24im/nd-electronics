import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiPermission } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { Prisma } from "@prisma/client";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  const { id } = await params;
  const body = await request.json();

  const existing = await prisma.websitePage.findUnique({
    where: { id },
    include: { sections: { orderBy: { sortOrder: "asc" } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Page not found" }, { status: 404 });
  }

  // Handle Restore Revision
  if (body.restoreRevisionId) {
    if (!hasPermission(auth.user, "cms.publish")) {
      return NextResponse.json({ error: "Publish permission required" }, { status: 403 });
    }
    const rev = await prisma.pageRevision.findUnique({
      where: { id: String(body.restoreRevisionId) },
    });
    if (!rev || rev.pageId !== id) {
      return NextResponse.json({ error: "Revision not found" }, { status: 404 });
    }
    const snap = rev.snapshot as {
      title?: string;
      metaTitle?: string | null;
      metaDescription?: string | null;
      sections?: Array<{
        type: string;
        title: string;
        subtitle?: string | null;
        sortOrder: number;
        isVisible: boolean;
        content: unknown;
        styles: unknown;
      }>;
    };

    await prisma.$transaction(async (tx) => {
      await tx.websiteSection.deleteMany({ where: { pageId: id } });
      await tx.websitePage.update({
        where: { id },
        data: {
          title: snap.title || existing.title,
          metaTitle: snap.metaTitle ?? existing.metaTitle,
          metaDescription: snap.metaDescription ?? existing.metaDescription,
          updatedById: auth.user.id,
          sections: {
            create: (snap.sections || []).map((s, idx) => ({
              type: s.type,
              title: s.title,
              subtitle: s.subtitle ?? null,
              sortOrder: s.sortOrder ?? idx,
              isVisible: s.isVisible ?? true,
              content: (s.content || {}) as Prisma.InputJsonValue,
              styles: (s.styles || {}) as Prisma.InputJsonValue,
            })),
          },
        },
      });
    });

    await logActivity({
      userId: auth.user.id,
      action: "RESTORE",
      module: "CMS",
      entityType: "WebsitePage",
      entityId: id,
      summary: `Restored page "${existing.title}" to revision v${rev.version}`,
    });

    return NextResponse.json({ success: true });
  }

  // Publish or update SEO/metadata
  const nextStatus = body.status;
  if (nextStatus === "PUBLISHED" && !hasPermission(auth.user, "cms.publish")) {
    return NextResponse.json({ error: "Publish permission required" }, { status: 403 });
  }

  const updated = await prisma.websitePage.update({
    where: { id },
    data: {
      title: body.title ?? existing.title,
      status: nextStatus ?? existing.status,
      metaTitle: body.metaTitle !== undefined ? body.metaTitle : existing.metaTitle,
      metaDescription:
        body.metaDescription !== undefined ? body.metaDescription : existing.metaDescription,
      ogImage: body.ogImage !== undefined ? body.ogImage : existing.ogImage,
      canonicalUrl:
        body.canonicalUrl !== undefined ? body.canonicalUrl : existing.canonicalUrl,
      includeInSitemap:
        body.includeInSitemap !== undefined
          ? Boolean(body.includeInSitemap)
          : existing.includeInSitemap,
      publishedAt:
        nextStatus === "PUBLISHED" ? new Date() : existing.publishedAt,
      updatedById: auth.user.id,
    },
    include: { sections: { orderBy: { sortOrder: "asc" } } },
  });

  if (nextStatus === "PUBLISHED" || body.saveRevision) {
    const latestRev = await prisma.pageRevision.findFirst({
      where: { pageId: id },
      orderBy: { version: "desc" },
    });
    await prisma.pageRevision.create({
      data: {
        pageId: id,
        version: (latestRev?.version ?? 0) + 1,
        label:
          body.revisionLabel ||
          (nextStatus === "PUBLISHED" ? "Published Snapshot" : "Manual Snapshot"),
        snapshot: updated as unknown as Prisma.InputJsonValue,
        createdById: auth.user.id,
      },
    });
  }

  await logActivity({
    userId: auth.user.id,
    action: "UPDATE",
    module: "CMS",
    entityType: "WebsitePage",
    entityId: id,
    summary: `Updated page "${updated.title}" (${updated.status})`,
  });

  return NextResponse.json({ page: updated });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  const { id } = await params;
  const existing = await prisma.websitePage.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Page not found" }, { status: 404 });
  }
  if (existing.isSystem) {
    return NextResponse.json(
      { error: "System pages cannot be deleted." },
      { status: 400 }
    );
  }

  await prisma.websitePage.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
