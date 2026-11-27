import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiAuth, requireApiPermission } from "@/lib/auth";
import { logActivity, notifyAdmins, createNotification } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const canReview = hasPermission(auth.user, "approvals.review");
  const approvals = await prisma.approvalRequest.findMany({
    where: canReview ? undefined : { requestedById: auth.user.id },
    include: {
      requestedBy: { select: { id: true, name: true, email: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ approvals });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const body = await request.json();
  if (!body.type || !body.title || !body.reason) {
    return NextResponse.json(
      { error: "type, title, and reason are required" },
      { status: 400 }
    );
  }

  const req = await prisma.approvalRequest.create({
    data: {
      type: body.type,
      title: body.title,
      reason: body.reason,
      entityType: body.entityType || "General",
      entityId: body.entityId || "N/A",
      requestedAmount: body.requestedAmount ? Number(body.requestedAmount) : null,
      requestedById: auth.user.id,
    },
  });

  await notifyAdmins({
    title: `Approval Requested: ${req.title}`,
    message: `${auth.user.name} requested ${req.type}: ${req.reason}`,
    type: "WARNING",
    entityType: "ApprovalRequest",
    entityId: req.id,
  });

  return NextResponse.json({ approval: req }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApiPermission("approvals.review");
  if (auth.error) return auth.error;

  const body = await request.json();
  if (!body.id || !["APPROVED", "REJECTED"].includes(body.status)) {
    return NextResponse.json({ error: "Valid id and status required" }, { status: 400 });
  }

  const updated = await prisma.approvalRequest.update({
    where: { id: body.id },
    data: {
      status: body.status,
      reviewedById: auth.user.id,
      reviewNote: body.reviewNote || null,
      reviewedAt: new Date(),
    },
  });

  await createNotification({
    userId: updated.requestedById,
    title: `Approval ${updated.status}: ${updated.title}`,
    message: updated.reviewNote || `Reviewed by ${auth.user.name}`,
    entityType: "ApprovalRequest",
    entityId: updated.id,
  });

  await logActivity({
    userId: auth.user.id,
    action: updated.status,
    module: "APPROVALS",
    entityType: "ApprovalRequest",
    entityId: updated.id,
    summary: `${updated.status} request "${updated.title}"`,
  });

  return NextResponse.json({ approval: updated });
}
