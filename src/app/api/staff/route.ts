import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireApiPermission } from "@/lib/auth";
import { generateCode } from "@/lib/utils";
import { logActivity } from "@/lib/audit";

const createStaffSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  roleId: z.string().min(1),
  phone: z.string().optional(),
  address: z.string().optional(),
  designation: z.string().optional(),
  department: z.string().optional(),
  responsibilities: z.string().optional(),
  monthlyTarget: z.number().optional().nullable(),
});

export async function GET() {
  const auth = await requireApiPermission(["staff.view", "leads.assign", "tasks.manage"]);
  if (auth.error) return auth.error;

  const staff = await prisma.user.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      name: true,
      email: true,
      isActive: true,
      isSuperAdmin: true,
      roleId: true,
      lastLoginAt: true,
      createdAt: true,
      role: { select: { id: true, name: true, slug: true } },
      staffProfile: true,
      _count: {
        select: {
          assignedLeads: true,
          taskAssignments: true,
          createdInvoices: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ staff });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("staff.manage");
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = createStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid staff details" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const email = data.email.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const role = await prisma.role.findUnique({ where: { id: data.roleId } });
  if (!role) {
    return NextResponse.json({ error: "Invalid role selected." }, { status: 400 });
  }

  const passwordHash = await hashPassword(data.password);

  const user = await prisma.user.create({
    data: {
      name: data.name.trim(),
      email,
      passwordHash,
      roleId: role.id,
      isSuperAdmin: role.slug === "super-admin",
      isActive: true,
      staffProfile: {
        create: {
          employeeCode: generateCode("NDE-EMP"),
          phone: data.phone || null,
          address: data.address || null,
          designation: data.designation || role.name,
          department: data.department || "Operations",
          joiningDate: new Date(),
          responsibilities: data.responsibilities || null,
          monthlyTarget: data.monthlyTarget ?? null,
        },
      },
    },
    include: {
      role: { select: { id: true, name: true, slug: true } },
      staffProfile: true,
    },
  });

  await logActivity({
    userId: auth.user.id,
    action: "CREATE",
    module: "STAFF",
    entityType: "User",
    entityId: user.id,
    summary: `Added staff member ${user.name} (${role.name})`,
  });

  return NextResponse.json({ user }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApiPermission("staff.manage");
  if (auth.error) return auth.error;

  const body = await request.json();
  if (!body.id) return NextResponse.json({ error: "Staff id required" }, { status: 400 });

  const existing = await prisma.user.findUnique({
    where: { id: body.id },
    include: { staffProfile: true },
  });
  if (!existing) return NextResponse.json({ error: "Staff not found" }, { status: 404 });

  const updates: Record<string, unknown> = {};
  if (body.name) updates.name = body.name;
  if (body.isActive !== undefined) updates.isActive = Boolean(body.isActive);
  if (body.roleId) {
    const role = await prisma.role.findUnique({ where: { id: body.roleId } });
    if (role) {
      updates.roleId = role.id;
      updates.isSuperAdmin = role.slug === "super-admin";
    }
  }
  if (body.newPassword && String(body.newPassword).length >= 6) {
    updates.passwordHash = await hashPassword(String(body.newPassword));
  }

  const updated = await prisma.user.update({
    where: { id: body.id },
    data: {
      ...updates,
      ...(existing.staffProfile
        ? {
            staffProfile: {
              update: {
                phone: body.phone !== undefined ? body.phone : existing.staffProfile.phone,
                designation:
                  body.designation !== undefined
                    ? body.designation
                    : existing.staffProfile.designation,
                department:
                  body.department !== undefined
                    ? body.department
                    : existing.staffProfile.department,
                responsibilities:
                  body.responsibilities !== undefined
                    ? body.responsibilities
                    : existing.staffProfile.responsibilities,
              },
            },
          }
        : {}),
    },
    include: {
      role: { select: { id: true, name: true, slug: true } },
      staffProfile: true,
    },
  });

  await logActivity({
    userId: auth.user.id,
    action: "UPDATE",
    module: "STAFF",
    entityType: "User",
    entityId: updated.id,
    summary: `Updated staff account ${updated.name} (active=${updated.isActive})`,
  });

  return NextResponse.json({ user: updated });
}
