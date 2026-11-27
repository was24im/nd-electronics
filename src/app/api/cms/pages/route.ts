import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { slugify } from "@/lib/utils";

const createPageSchema = z.object({
  title: z.string().min(2),
  slug: z.string().min(2),
  metaTitle: z.string().optional(),
  metaDescription: z.string().optional(),
  ogImage: z.string().optional(),
  canonicalUrl: z.string().optional(),
  includeInSitemap: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApiPermission("cms.view");
  if (auth.error) return auth.error;

  const pages = await prisma.websitePage.findMany({
    include: {
      sections: { orderBy: { sortOrder: "asc" } },
      revisions: {
        orderBy: { version: "desc" },
        take: 10,
        include: { createdBy: { select: { name: true } } },
      },
    },
    orderBy: [{ isSystem: "desc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({ pages });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = createPageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid page data" },
      { status: 400 }
    );
  }

  const slug = slugify(parsed.data.slug);
  const existing = await prisma.websitePage.findUnique({ where: { slug } });
  if (existing) {
    return NextResponse.json(
      { error: "A page with this URL slug already exists." },
      { status: 409 }
    );
  }

  const page = await prisma.websitePage.create({
    data: {
      title: parsed.data.title,
      slug,
      isSystem: false,
      status: "DRAFT",
      metaTitle: parsed.data.metaTitle || parsed.data.title,
      metaDescription: parsed.data.metaDescription || null,
      ogImage: parsed.data.ogImage || null,
      canonicalUrl: parsed.data.canonicalUrl || null,
      includeInSitemap: parsed.data.includeInSitemap ?? true,
      updatedById: auth.user.id,
      sections: {
        create: [
          {
            type: "HERO",
            title: parsed.data.title,
            subtitle: "Customize this section in the Visual CMS.",
            sortOrder: 0,
            isVisible: true,
            styles: { bgColor: "#0f172a", textColor: "#ffffff", accentColor: "#2563eb" },
            content: {
              badge: "ND Electronics",
              primaryCtaText: "Contact Us",
              primaryCtaUrl: "/contact",
            },
          },
        ],
      },
    },
    include: { sections: true, revisions: true },
  });

  await logActivity({
    userId: auth.user.id,
    action: "CREATE",
    module: "CMS",
    entityType: "WebsitePage",
    entityId: page.id,
    summary: `Created custom page /p/${page.slug}`,
  });

  return NextResponse.json({ page }, { status: 201 });
}
