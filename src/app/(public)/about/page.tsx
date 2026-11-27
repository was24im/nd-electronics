import type { Metadata } from "next";
import { getCmsPage } from "@/lib/cms";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { SectionRenderer, type DynamicSectionData } from "@/components/public/SectionRenderer";
import { loadSectionContext } from "@/app/(public)/layout";
import Link from "next/link";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getCmsPage("about");
  if (!page) return { title: "About Us" };
  return {
    title: page.metaTitle || page.title,
    description: page.metaDescription || undefined,
    openGraph: page.ogImage ? { images: [page.ogImage] } : undefined,
  };
}

export default async function AboutPage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  const sp = await searchParams;
  const allowDraft =
    sp.preview === "1" && hasPermission(await getSessionUser(), "cms.view");
  const [page, ctx] = await Promise.all([
    getCmsPage("about", allowDraft),
    loadSectionContext(),
  ]);

  if (!page) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold">About ND Electronics</h1>
        <p className="mt-2 text-slate-600">This page is currently in draft mode.</p>
      </div>
    );
  }

  return (
    <div>
      {allowDraft && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs font-semibold text-center">
          CMS PREVIEW MODE — <Link href="/admin/cms" className="underline">Return to CMS</Link>
        </div>
      )}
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
