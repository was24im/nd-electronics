import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/auth";
import { Prisma } from "@prisma/client";

export async function GET() {
  const auth = await requireApiPermission("cms.view");
  if (auth.error) return auth.error;

  const [testimonials, faqs, settings] = await Promise.all([
    prisma.testimonial.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.fAQ.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
  ]);

  return NextResponse.json({ testimonials, faqs, settings });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  const body = await request.json();

  if (body.kind === "testimonial") {
    const item = await prisma.testimonial.create({
      data: {
        customerName: body.customerName,
        roleOrCompany: body.roleOrCompany || null,
        rating: Number(body.rating || 5),
        content: body.content,
        isVisible: body.isVisible ?? true,
        isFeatured: body.isFeatured ?? true,
      },
    });
    return NextResponse.json({ item }, { status: 201 });
  }

  if (body.kind === "faq") {
    const item = await prisma.fAQ.create({
      data: {
        question: body.question,
        answer: body.answer,
        category: body.category || "General",
        isVisible: body.isVisible ?? true,
      },
    });
    return NextResponse.json({ item }, { status: 201 });
  }

  if (body.kind === "branding") {
    const updated = await prisma.businessSetting.update({
      where: { id: "default" },
      data: {
        companyName: body.companyName,
        tagline: body.tagline,
        logoUrl: body.logoUrl || null,
        faviconUrl: body.faviconUrl || null,
        primaryColor: body.primaryColor,
        accentColor: body.accentColor,
        phone: body.phone,
        email: body.email,
        whatsappNumber: body.whatsappNumber,
        headerConfig: body.headerConfig as Prisma.InputJsonValue,
        footerConfig: body.footerConfig as Prisma.InputJsonValue,
        socialLinks: body.socialLinks as Prisma.InputJsonValue,
      },
    });
    return NextResponse.json({ settings: updated });
  }

  return NextResponse.json({ error: "Unknown operation kind" }, { status: 400 });
}

export async function DELETE(request: Request) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!kind || !id) return NextResponse.json({ error: "kind and id required" }, { status: 400 });

  if (kind === "testimonial") {
    await prisma.testimonial.delete({ where: { id } });
  } else if (kind === "faq") {
    await prisma.fAQ.delete({ where: { id } });
  }
  return NextResponse.json({ success: true });
}
