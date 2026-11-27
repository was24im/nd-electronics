import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireAuth } from "@/lib/auth";
import { VisualCmsEditor } from "@/components/cms/VisualCmsEditor";

export const dynamic = "force-dynamic";

export default async function AdminCmsPage() {
  const user = await requireAuth("/admin/login");
  if (!hasPermission(user, "cms.view")) {
    redirect("/admin/dashboard");
  }

  const [pages, posts, categories, media, testimonials, faqs, settings] =
    await Promise.all([
      prisma.websitePage.findMany({
        include: {
          sections: { orderBy: { sortOrder: "asc" } },
          revisions: {
            orderBy: { version: "desc" },
            take: 10,
            include: { createdBy: { select: { name: true } } },
          },
        },
        orderBy: [{ isSystem: "desc" }, { createdAt: "asc" }],
      }),
      prisma.blogPost.findMany({
        where: { deletedAt: null },
        include: { category: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.blogCategory.findMany({ orderBy: { name: "asc" } }),
      prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.testimonial.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.fAQ.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.businessSetting.findUnique({ where: { id: "default" } }),
    ]);

  return (
    <VisualCmsEditor
      initialPages={JSON.parse(JSON.stringify(pages))}
      initialPosts={JSON.parse(JSON.stringify(posts))}
      initialCategories={categories}
      initialMedia={JSON.parse(JSON.stringify(media))}
      initialTestimonials={testimonials}
      initialFaqs={faqs}
      initialSettings={JSON.parse(JSON.stringify(settings || {}))}
    />
  );
}
