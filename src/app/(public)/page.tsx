import type { Metadata } from "next";
import { getCmsPage } from "@/lib/cms";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { SectionRenderer, type DynamicSectionData } from "@/components/public/SectionRenderer";
import { loadSectionContext } from "@/app/(public)/layout";
import Link from "next/link";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getCmsPage("home");
  if (!page) return {};
  return {
    title: page.metaTitle || page.title,
    description: page.metaDescription || undefined,
    openGraph: page.ogImage ? { images: [page.ogImage] } : undefined,
    alternates: page.canonicalUrl ? { canonical: page.canonicalUrl } : undefined,
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  const sp = await searchParams;
  const isPreviewReq = sp.preview === "1";
  const user = isPreviewReq ? await getSessionUser() : null;
  const allowDraft = Boolean(user && hasPermission(user, "cms.view"));

  const [page, ctx] = await Promise.all([
    getCmsPage("home", allowDraft),
    loadSectionContext(),
  ]);

  if (!page) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold">Welcome to ND Electronics</h1>
        <p className="mt-2 text-slate-600">Home page is currently unpublished in CMS.</p>
      </div>
    );
  }

  return (
    <div>
      {allowDraft && isPreviewReq && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs font-semibold flex items-center justify-center gap-3">
          <span>CMS PREVIEW MODE — Showing draft & hidden sections</span>
          <Link href="/admin/cms" className="underline">
            Back to Visual CMS
          </Link>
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
