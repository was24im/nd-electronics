import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { ArrowLeft, Calendar, User, Tag } from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await prisma.blogPost.findUnique({ where: { slug } });
  if (!post || post.deletedAt) return {};
  return {
    title: post.metaTitle || post.title,
    description: post.metaDescription || post.excerpt || undefined,
    openGraph: post.ogImage || post.coverImage ? { images: [post.ogImage || post.coverImage!] } : undefined,
  };
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await prisma.blogPost.findUnique({
    where: { slug },
    include: {
      category: true,
      author: { select: { name: true, staffProfile: { select: { designation: true } } } },
    },
  });

  if (!post || post.deletedAt || post.status !== "PUBLISHED") {
    notFound();
  }

  await prisma.blogPost.update({
    where: { id: post.id },
    data: { viewCount: { increment: 1 } },
  });

  const related = await prisma.blogPost.findMany({
    where: {
      status: "PUBLISHED",
      deletedAt: null,
      id: { not: post.id },
      ...(post.categoryId ? { categoryId: post.categoryId } : {}),
    },
    take: 3,
    orderBy: { publishedAt: "desc" },
  });

  return (
    <article className="bg-white py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:underline mb-6"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Blog
        </Link>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          {post.category && (
            <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-700">
              {post.category.name}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" /> {formatDate(post.publishedAt)}
          </span>
          <span className="inline-flex items-center gap-1">
            <User className="h-3.5 w-3.5" /> {post.author?.name || "ND Electronics Team"}
            {post.author?.staffProfile?.designation
              ? ` (${post.author.staffProfile.designation})`
              : ""}
          </span>
        </div>

        <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight">
          {post.title}
        </h1>
        {post.excerpt && (
          <p className="mt-4 text-lg text-slate-600 leading-relaxed">{post.excerpt}</p>
        )}

        {post.coverImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.coverImage}
            alt={post.title}
            className="mt-8 w-full max-h-[440px] object-cover rounded-2xl border border-slate-200 shadow-sm"
          />
        )}

        <div className="mt-8 space-y-4 text-base text-slate-800 leading-relaxed whitespace-pre-line">
          {post.content}
        </div>

        {post.tags.length > 0 && (
          <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center gap-2">
            <Tag className="h-4 w-4 text-slate-400" />
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {related.length > 0 && (
          <div className="mt-14 pt-10 border-t border-slate-200">
            <h2 className="text-xl font-bold text-slate-900 mb-6">Related Articles</h2>
            <div className="grid gap-5 sm:grid-cols-3">
              {related.map((r) => (
                <Link
                  key={r.id}
                  href={`/blog/${r.slug}`}
                  className="rounded-xl border border-slate-200 p-4 hover:border-blue-400 transition-colors"
                >
                  <div className="text-xs text-slate-500">{formatDate(r.publishedAt)}</div>
                  <div className="mt-1 font-semibold text-sm text-slate-900">{r.title}</div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
