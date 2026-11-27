import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { Search, Calendar, User, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Blog & Technical Knowledge Base",
  description:
    "Engineering articles, power backup sizing guides, solar ROI insights, and security checklists from ND Electronics.",
};

export default async function BlogListingPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const sp = await searchParams;
  const q = sp.q?.trim() || "";
  const categorySlug = sp.category?.trim() || "";

  // Auto-publish scheduled posts whose scheduledFor <= now
  await prisma.blogPost.updateMany({
    where: {
      status: "SCHEDULED",
      scheduledFor: { lte: new Date() },
      deletedAt: null,
    },
    data: { status: "PUBLISHED", publishedAt: new Date() },
  });

  const [categories, posts] = await Promise.all([
    prisma.blogCategory.findMany({ orderBy: { name: "asc" } }),
    prisma.blogPost.findMany({
      where: {
        status: "PUBLISHED",
        deletedAt: null,
        ...(categorySlug ? { category: { slug: categorySlug } } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { excerpt: { contains: q, mode: "insensitive" } },
                { content: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        category: true,
        author: { select: { name: true } },
      },
      orderBy: { publishedAt: "desc" },
    }),
  ]);

  return (
    <div className="bg-slate-50 min-h-screen py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl mb-10">
          <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            Knowledge Hub
          </span>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold text-slate-900">
            ND Electronics Technical Blog
          </h1>
          <p className="mt-2 text-slate-600">
            Practical guides on UPS sizing, industrial stabilizers, solar energy, and smart surveillance.
          </p>
        </div>

        {/* Search & Category Filter */}
        <div className="mb-10 flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
          <form className="relative flex-1 max-w-md" action="/blog" method="get">
            {categorySlug && <input type="hidden" name="category" value={categorySlug} />}
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="Search articles..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-4 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </form>

          <div className="flex flex-wrap gap-2">
            <Link
              href={q ? `/blog?q=${encodeURIComponent(q)}` : "/blog"}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                !categorySlug
                  ? "bg-blue-600 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              All Topics
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/blog?category=${cat.slug}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  categorySlug === cat.slug
                    ? "bg-blue-600 text-white"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </div>

        {posts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <h2 className="text-lg font-semibold text-slate-900">No articles found</h2>
            <p className="mt-1 text-sm text-slate-500">
              Try clearing your search filter or check back soon for new guides.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {posts.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs hover:shadow-md transition-all"
              >
                {post.coverImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={post.coverImage}
                    alt={post.title}
                    className="h-48 w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                )}
                <div className="flex-1 p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      {post.category && (
                        <span className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
                          {post.category.name}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> {formatDate(post.publishedAt)}
                      </span>
                    </div>
                    <h2 className="mt-3 text-lg font-bold text-slate-900 group-hover:text-blue-600">
                      {post.title}
                    </h2>
                    {post.excerpt && (
                      <p className="mt-2 text-sm text-slate-600 line-clamp-3">
                        {post.excerpt}
                      </p>
                    )}
                  </div>
                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3.5 w-3.5" /> {post.author?.name || "ND Editorial"}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-600">
                      Read <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
