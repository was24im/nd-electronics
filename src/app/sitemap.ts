import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const [pages, posts] = await Promise.all([
    prisma.websitePage.findMany({
      where: { status: "PUBLISHED", includeInSitemap: true },
      select: { slug: true, updatedAt: true },
    }),
    prisma.blogPost.findMany({
      where: { status: "PUBLISHED", deletedAt: null },
      select: { slug: true, updatedAt: true },
    }),
  ]);

  const pageEntries = pages.map((p) => {
    const path =
      p.slug === "home"
        ? ""
        : ["about", "contact", "blog"].includes(p.slug)
        ? `/${p.slug}`
        : `/p/${p.slug}`;
    return {
      url: `${baseUrl}${path}`,
      lastModified: p.updatedAt,
    };
  });

  const postEntries = posts.map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: post.updatedAt,
  }));

  return [
    ...pageEntries,
    { url: `${baseUrl}/blog`, lastModified: new Date() },
    ...postEntries,
  ];
}
