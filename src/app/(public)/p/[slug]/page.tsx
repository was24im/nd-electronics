import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCmsPage } from "@/lib/cms";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { SectionRenderer, type DynamicSectionData } from "@/components/public/SectionRenderer";
import { loadSectionContext } from "@/app/(public)/layout";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await getCmsPage(slug);
  if (!page) return {};
  return {
    title: page.metaTitle || page.title,
    description: page.metaDescription || undefined,
    openGraph: page.ogImage ? { images: [page.ogImage] } : undefined,
  };
}

export default async function CustomCmsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const allowDraft =
    sp.preview === "1" && hasPermission(await getSessionUser(), "cms.view");
  const [page, ctx] = await Promise.all([
    getCmsPage(slug, allowDraft),
    loadSectionContext(),
  ]);

  if (!page) {
    notFound();
  }

  return (
    <div>
      {page.sections.map((sec) => (
        <SectionRenderer
          key={sec.id}
          section={{
            id: sec.id,
            type: sec.type,
            title: sec.title,
            subtitle: sec.subtitle,
            content: (sec.content as Record<string, unknown>) || {},
            styles: (sec.styles as Record<string, unknown>) || {},
          } as DynamicSectionData}
          ctx={ctx}
        />
      ))}
    </div>
  );
}
