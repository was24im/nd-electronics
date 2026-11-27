import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { logActivity } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiPermission("cms.view");
  if (auth.error) return auth.error;

  const [posts, categories] = await Promise.all([
    prisma.blogPost.findMany({
      where: { deletedAt: null },
      include: {
        category: true,
        author: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.blogCategory.findMany({ orderBy: { name: "asc" } }),
  ]);

  return NextResponse.json({ posts, categories });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  const body = await request.json();

  if (body.createCategory) {
    const name = String(body.name || "").trim();
    if (!name) return NextResponse.json({ error: "Category name required" }, { status: 400 });
    const category = await prisma.blogCategory.create({
      data: { name, slug: slugify(name), description: body.description || null },
    });
    return NextResponse.json({ category }, { status: 201 });
  }

  const title = String(body.title || "").trim();
  const content = String(body.content || "").trim();
  if (!title || !content) {
    return NextResponse.json({ error: "Title and content are required" }, { status: 400 });
  }

  const baseSlug = slugify(body.slug || title);
  const dup = await prisma.blogPost.findUnique({ where: { slug: baseSlug } });
  const slug = dup ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  const status = body.status || "DRAFT";
  const scheduledFor = body.scheduledFor ? new Date(body.scheduledFor) : null;

  const post = await prisma.blogPost.create({
    data: {
      title,
      slug,
      excerpt: body.excerpt || null,
      content,
      coverImage: body.coverImage || null,
      categoryId: body.categoryId || null,
      authorId: auth.user.id,
      status,
      publishedAt: status === "PUBLISHED" ? new Date() : null,
      scheduledFor: status === "SCHEDULED" ? scheduledFor : null,
      metaTitle: body.metaTitle || title,
      metaDescription: body.metaDescription || body.excerpt || null,
      tags: Array.isArray(body.tags) ? body.tags : [],
    },
    include: { category: true, author: { select: { id: true, name: true } } },
  });

  await logActivity({
    userId: auth.user.id,
    action: "CREATE",
    module: "CMS",
    entityType: "BlogPost",
    entityId: post.id,
    summary: `Created blog post "${post.title}" (${post.status})`,
  });

  return NextResponse.json({ post }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  const body = await request.json();
  if (!body.id) return NextResponse.json({ error: "Post id required" }, { status: 400 });

  const existing = await prisma.blogPost.findUnique({ where: { id: body.id } });
  if (!existing) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  const status = body.status ?? existing.status;
  const post = await prisma.blogPost.update({
    where: { id: body.id },
    data: {
      title: body.title ?? existing.title,
      excerpt: body.excerpt !== undefined ? body.excerpt : existing.excerpt,
      content: body.content ?? existing.content,
      coverImage: body.coverImage !== undefined ? body.coverImage : existing.coverImage,
      categoryId: body.categoryId !== undefined ? body.categoryId || null : existing.categoryId,
      status,
      publishedAt:
        status === "PUBLISHED" && !existing.publishedAt
          ? new Date()
          : existing.publishedAt,
      scheduledFor:
        status === "SCHEDULED" && body.scheduledFor
          ? new Date(body.scheduledFor)
          : existing.scheduledFor,
      metaTitle: body.metaTitle ?? existing.metaTitle,
      metaDescription: body.metaDescription ?? existing.metaDescription,
      tags: Array.isArray(body.tags) ? body.tags : existing.tags,
    },
    include: { category: true, author: { select: { id: true, name: true } } },
  });

  return NextResponse.json({ post });
}

export async function DELETE(request: Request) {
  const auth = await requireApiPermission("cms.edit");
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Post id required" }, { status: 400 });

  await prisma.blogPost.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
  return NextResponse.json({ success: true });
}
