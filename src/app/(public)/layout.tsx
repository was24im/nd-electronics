import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getPublicSiteData } from "@/lib/cms";
import { PublicNavbar, PublicFooter } from "@/components/public/SiteChrome";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSiteData();
  const seo = (site?.seoDefaults as Record<string, string> | undefined) || {};
  return {
    title: seo.metaTitle || site?.companyName || "ND Electronics",
    description: seo.metaDescription || site?.tagline || "Electronics & Automation",
  };
}

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const site = await getPublicSiteData();
  if (!site) {
    notFound();
  }

  const normalizedSettings = {
    companyName: site.companyName,
    tagline: site.tagline,
    logoUrl: site.logoUrl,
    phone: site.phone,
    email: site.email,
    address: site.address,
    city: site.city,
    state: site.state,
    whatsappNumber: site.whatsappNumber,
    primaryColor: site.primaryColor,
    accentColor: site.accentColor,
    headerConfig: (site.headerConfig as Record<string, unknown>) || {},
    footerConfig: (site.footerConfig as Record<string, unknown>) || {},
    socialLinks: (site.socialLinks as Record<string, unknown>) || {},
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <PublicNavbar settings={normalizedSettings} />
      <main className="flex-1">{children}</main>
      <PublicFooter settings={normalizedSettings} />
    </div>
  );
}

export async function loadSectionContext() {
  const [products, services, testimonials, faqs, blogs, site] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true, isFeatured: true },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.service.findMany({
      where: { isActive: true, isFeatured: true },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.testimonial.findMany({
      where: { isVisible: true },
      orderBy: { sortOrder: "asc" },
      take: 6,
    }),
    prisma.fAQ.findMany({
      where: { isVisible: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.blogPost.findMany({
      where: { status: "PUBLISHED", deletedAt: null },
      include: { category: { select: { name: true } } },
      orderBy: { publishedAt: "desc" },
      take: 6,
    }),
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
  ]);

  return {
    products: products.map((p) => ({ ...p, price: Number(p.price) })),
    services: services.map((s) => ({ ...s, basePrice: Number(s.basePrice) })),
    testimonials,
    faqs,
    blogs,
    whatsappNumber: site?.whatsappNumber || "919876543210",
  };
}
