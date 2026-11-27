import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiPermission } from "@/lib/auth";
import { createNotification, logActivity } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiPermission(["tasks.view_all", "tasks.view_own"]);
  if (auth.error) return auth.error;

  const canViewAll = hasPermission(auth.user, "tasks.view_all");
  const tasks = await prisma.task.findMany({
    where: {
      deletedAt: null,
      ...(!canViewAll
        ? {
            assignments: {
              some: { userId: auth.user.id },
            },
          }
        : {}),
    },
    include: {
      assignments: { include: { user: { select: { id: true, name: true } } } },
      lead: { select: { id: true, leadCode: true, customerName: true } },
      customer: { select: { id: true, customerCode: true, name: true } },
    },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
  });

  return NextResponse.json({ tasks });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("tasks.manage");
  if (auth.error) return auth.error;

  const body = await request.json();
  if (!body.title) {
    return NextResponse.json({ error: "Task title is required" }, { status: 400 });
  }

  const assigneeIds: string[] = Array.isArray(body.assigneeIds) && body.assigneeIds.length > 0
    ? body.assigneeIds
    : [auth.user.id];

  const task = await prisma.task.create({
    data: {
      title: body.title,
      description: body.description || null,
      status: body.status || "TODO",
      priority: body.priority || "MEDIUM",
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      reminderAt: body.reminderAt ? new Date(body.reminderAt) : null,
      isRecurring: Boolean(body.isRecurring),
      recurrenceRule: body.recurrenceRule || null,
      leadId: body.leadId || null,
      customerId: body.customerId || null,
      createdById: auth.user.id,
      assignments: {
        create: assigneeIds.map((userId) => ({ userId })),
      },
    },
    include: {
      assignments: { include: { user: { select: { id: true, name: true } } } },
      lead: { select: { id: true, leadCode: true, customerName: true } },
    },
  });

  for (const uid of assigneeIds) {
    if (uid !== auth.user.id) {
      await createNotification({
        userId: uid,
        title: "New Task Assigned",
        message: task.title,
        entityType: "Task",
        entityId: task.id,
      });
    }
  }

  await logActivity({
    userId: auth.user.id,
    action: "CREATE",
    module: "TASKS",
    entityType: "Task",
    entityId: task.id,
    summary: `Created task "${task.title}"`,
  });

  return NextResponse.json({ task }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApiPermission(["tasks.manage", "tasks.view_own"]);
  if (auth.error) return auth.error;

  const body = await request.json();
  if (!body.id) return NextResponse.json({ error: "Task id required" }, { status: 400 });

  const existing = await prisma.task.findUnique({ where: { id: body.id } });
  if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const nextStatus = body.status ?? existing.status;
  const updated = await prisma.task.update({
    where: { id: body.id },
    data: {
      status: nextStatus,
      priority: body.priority ?? existing.priority,
      completedAt: nextStatus === "COMPLETED" ? new Date() : null,
    },
    include: {
      assignments: { include: { user: { select: { id: true, name: true } } } },
    },
  });

  await logActivity({
    userId: auth.user.id,
    action: "UPDATE",
    module: "TASKS",
    entityType: "Task",
    entityId: updated.id,
    summary: `Updated task "${updated.title}" → ${updated.status}`,
  });

  return NextResponse.json({ task: updated });
}
