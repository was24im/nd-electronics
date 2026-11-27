import { prisma } from "@/lib/prisma";
import { unstable_noStore as noStore } from "next/cache";

export async function getPublicSiteData() {
  noStore();
  const settings = await prisma.businessSetting.findUnique({
    where: { id: "default" },
  });
  return settings;
}

export async function getCmsPage(slug: string, allowDraft = false) {
  noStore();
  const page = await prisma.websitePage.findUnique({
    where: { slug },
    include: {
      sections: {
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  if (!page) return null;
  if (!allowDraft && page.status !== "PUBLISHED") return null;
  return {
    ...page,
    sections: page.sections.filter((s) => (allowDraft ? true : s.isVisible && !s.isDraft)),
  };
}
