import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiPermission } from "@/lib/auth";
import { generateCode, normalizePhone } from "@/lib/utils";
import { createNotification, logActivity } from "@/lib/audit";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission(["leads.view_all", "leads.view_own"]);
  if (auth.error) return auth.error;

  const { id } = await params;
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      assignedTo: { select: { id: true, name: true, email: true } },
      convertedCustomer: true,
      activities: {
        orderBy: { createdAt: "desc" },
        include: { user: { select: { name: true } } },
      },
      tasks: {
        where: { deletedAt: null },
        orderBy: { dueDate: "asc" },
      },
      quotations: {
        where: { deletedAt: null },
        select: { id: true, quotationNumber: true, totalAmount: true, status: true },
      },
    },
  });

  if (!lead || lead.deletedAt) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  if (
    !hasPermission(auth.user, "leads.view_all") &&
    lead.assignedToId !== auth.user.id
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ lead });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("leads.edit");
  if (auth.error) return auth.error;

  const { id } = await params;
  const body = await request.json();

  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  if (
    !hasPermission(auth.user, "leads.view_all") &&
    existing.assignedToId !== auth.user.id
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Add internal comment only
  if (body.comment) {
    const act = await prisma.leadActivity.create({
      data: {
        leadId: id,
        userId: auth.user.id,
        type: "NOTE",
        title: `Internal note by ${auth.user.name}`,
        description: String(body.comment),
      },
      include: { user: { select: { name: true } } },
    });
    return NextResponse.json({ activity: act });
  }

  // Convert Lead to Customer (with duplicate phone prevention)
  if (body.convertToCustomer) {
    const phone = normalizePhone(existing.phone);
    let customer = await prisma.customer.findUnique({ where: { phone } });
    let createdNew = false;

    if (!customer) {
      customer = await prisma.customer.create({
        data: {
          customerCode: generateCode("CUST"),
          name: existing.customerName,
          phone,
          email: existing.email,
          address: existing.address,
          city: existing.city,
          notes: `Converted from Lead ${existing.leadCode}`,
        },
      });
      createdNew = true;
    }

    const updatedLead = await prisma.lead.update({
      where: { id },
      data: {
        status: "CONVERTED",
        convertedCustomerId: customer.id,
      },
    });

    await prisma.leadActivity.create({
      data: {
        leadId: id,
        userId: auth.user.id,
        type: "CONVERTED",
        title: createdNew
          ? `Converted to new Customer ${customer.customerCode}`
          : `Linked to existing Customer ${customer.customerCode} (phone match)`,
      },
    });

    await logActivity({
      userId: auth.user.id,
      action: "CONVERT",
      module: "CRM",
      entityType: "Lead",
      entityId: id,
      summary: `Converted lead ${existing.leadCode} to customer ${customer.customerCode}`,
    });

    return NextResponse.json({ lead: updatedLead, customer, createdNew });
  }

  // Reassign check
  if (
    body.assignedToId !== undefined &&
    body.assignedToId !== existing.assignedToId &&
    !hasPermission(auth.user, "leads.assign")
  ) {
    return NextResponse.json(
      { error: "You do not have permission to transfer leads." },
      { status: 403 }
    );
  }

  const nextFollowUp =
    body.followUpDate !== undefined
      ? body.followUpDate
        ? new Date(body.followUpDate)
        : null
      : existing.followUpDate;

  const updated = await prisma.lead.update({
    where: { id },
    data: {
      status: body.status ?? existing.status,
      priority: body.priority ?? existing.priority,
      assignedToId:
        body.assignedToId !== undefined
          ? body.assignedToId || null
          : existing.assignedToId,
      followUpDate: nextFollowUp,
      internalNotes:
        body.internalNotes !== undefined
          ? body.internalNotes
          : existing.internalNotes,
      estimatedValue:
        body.estimatedValue !== undefined
          ? body.estimatedValue
          : existing.estimatedValue,
      lostReason:
        body.lostReason !== undefined ? body.lostReason : existing.lostReason,
    },
    include: { assignedTo: { select: { id: true, name: true, email: true } } },
  });

  if (body.status && body.status !== existing.status) {
    await prisma.leadActivity.create({
      data: {
        leadId: id,
        userId: auth.user.id,
        type: "STATUS_CHANGE",
        title: `Status changed: ${existing.status} → ${body.status}`,
        description: body.lostReason ? `Reason: ${body.lostReason}` : undefined,
      },
    });
  }

  if (body.assignedToId && body.assignedToId !== existing.assignedToId) {
    await prisma.leadActivity.create({
      data: {
        leadId: id,
        userId: auth.user.id,
        type: "ASSIGNED",
        title: `Lead transferred to ${updated.assignedTo?.name || "staff"}`,
      },
    });
    await createNotification({
      userId: body.assignedToId,
      title: `Lead Transferred: ${existing.leadCode}`,
      message: `${existing.customerName} has been assigned to you.`,
      entityType: "Lead",
      entityId: id,
    });
  }

  // Auto-generate follow-up task when status requires follow-up or date set
  if (
    body.followUpDate &&
    (!existing.followUpDate ||
      new Date(body.followUpDate).getTime() !== existing.followUpDate.getTime())
  ) {
    await prisma.task.create({
      data: {
        title: `Follow up: ${updated.customerName} (${updated.leadCode})`,
        description: updated.subject || updated.queryDetails,
        status: "TODO",
        priority: updated.priority === "URGENT" ? "URGENT" : "HIGH",
        dueDate: new Date(body.followUpDate),
        leadId: id,
        createdById: auth.user.id,
        ...(updated.assignedToId
          ? { assignments: { create: [{ userId: updated.assignedToId }] } }
          : {}),
      },
    });
  }

  await logActivity({
    userId: auth.user.id,
    action: "UPDATE",
    module: "CRM",
    entityType: "Lead",
    entityId: id,
    summary: `Updated lead ${existing.leadCode} (${updated.status})`,
  });

  return NextResponse.json({ lead: updated });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("leads.delete");
  if (auth.error) return auth.error;

  const { id } = await params;
  await prisma.lead.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  await logActivity({
    userId: auth.user.id,
    action: "DELETE",
    module: "CRM",
    entityType: "Lead",
    entityId: id,
    summary: `Archived lead ${id}`,
  });

  return NextResponse.json({ success: true });
}
