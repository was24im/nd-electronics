import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { logActivity } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiPermission(["staff.view", "roles.manage"]);
  if (auth.error) return auth.error;

  const [roles, permissions] = await Promise.all([
    prisma.role.findMany({
      include: {
        permissions: { include: { permission: true } },
        _count: { select: { users: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.permission.findMany({ orderBy: [{ module: "asc" }, { key: "asc" }] }),
  ]);

  return NextResponse.json({ roles, permissions });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("roles.manage");
  if (auth.error) return auth.error;

  const body = await request.json();
  const name = String(body.name || "").trim();
  if (!name) return NextResponse.json({ error: "Role name required" }, { status: 400 });

  const slug = slugify(name);
  const existing = await prisma.role.findUnique({ where: { slug } });
  if (existing) {
    return NextResponse.json({ error: "Role already exists" }, { status: 409 });
  }

  const permIds = Array.isArray(body.permissionIds) ? (body.permissionIds as string[]) : [];

  const role = await prisma.role.create({
    data: {
      name,
      slug,
      description: body.description || null,
      isSystem: false,
      permissions: {
        create: permIds.map((permissionId) => ({ permissionId })),
      },
    },
    include: { permissions: { include: { permission: true } } },
  });

  await logActivity({
    userId: auth.user.id,
    action: "CREATE",
    module: "RBAC",
    entityType: "Role",
    entityId: role.id,
    summary: `Created custom role "${role.name}" with ${permIds.length} permissions`,
  });

  return NextResponse.json({ role }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApiPermission("roles.manage");
  if (auth.error) return auth.error;

  const body = await request.json();
  if (!body.roleId || !Array.isArray(body.permissionIds)) {
    return NextResponse.json({ error: "roleId and permissionIds required" }, { status: 400 });
  }

  const role = await prisma.role.findUnique({ where: { id: body.roleId } });
  if (!role) return NextResponse.json({ error: "Role not found" }, { status: 404 });
  if (role.slug === "super-admin") {
    return NextResponse.json(
      { error: "Super Admin permissions cannot be restricted." },
      { status: 400 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
    if (body.permissionIds.length > 0) {
      await tx.rolePermission.createMany({
        data: (body.permissionIds as string[]).map((permissionId) => ({
          roleId: role.id,
          permissionId,
        })),
      });
    }
  });

  await logActivity({
    userId: auth.user.id,
    action: "UPDATE",
    module: "RBAC",
    entityType: "Role",
    entityId: role.id,
    summary: `Updated permissions for role "${role.name}"`,
  });

  return NextResponse.json({ success: true });
}
