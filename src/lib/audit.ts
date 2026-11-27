import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export async function logActivity(params: {
  userId?: string | null;
  action: string;
  module: string;
  entityType: string;
  entityId: string;
  summary: string;
  oldData?: unknown;
  newData?: unknown;
  ipAddress?: string | null;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        userId: params.userId ?? null,
        action: params.action,
        module: params.module,
        entityType: params.entityType,
        entityId: params.entityId,
        summary: params.summary,
        oldData:
          params.oldData !== undefined
            ? (params.oldData as Prisma.InputJsonValue)
            : undefined,
        newData:
          params.newData !== undefined
            ? (params.newData as Prisma.InputJsonValue)
            : undefined,
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (err) {
    console.error("Failed to write activity log:", err);
  }
}

export async function createNotification(params: {
  userId: string;
  title: string;
  message: string;
  type?: string;
  entityType?: string;
  entityId?: string;
}) {
  try {
    await prisma.notification.create({
      data: {
        userId: params.userId,
        title: params.title,
        message: params.message,
        type: params.type ?? "INFO",
        entityType: params.entityType ?? null,
        entityId: params.entityId ?? null,
      },
    });
  } catch (err) {
    console.error("Failed to create notification:", err);
  }
}

export async function notifyAdmins(params: {
  title: string;
  message: string;
  type?: string;
  entityType?: string;
  entityId?: string;
}) {
  try {
    const admins = await prisma.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        OR: [
          { isSuperAdmin: true },
          { role: { slug: { in: ["super-admin", "manager"] } } },
        ],
      },
      select: { id: true },
    });

    if (admins.length === 0) return;

    await prisma.notification.createMany({
      data: admins.map((a) => ({
        userId: a.id,
        title: params.title,
        message: params.message,
        type: params.type ?? "INFO",
        entityType: params.entityType ?? null,
        entityId: params.entityId ?? null,
      })),
    });
  } catch (err) {
    console.error("Failed to notify admins:", err);
  }
}
