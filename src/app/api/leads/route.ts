import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiPermission } from "@/lib/auth";
import { generateCode, normalizePhone } from "@/lib/utils";
import { createNotification, logActivity } from "@/lib/audit";

const createLeadSchema = z.object({
  customerName: z.string().min(2),
  phone: z.string().min(8),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().optional(),
  city: z.string().optional(),
  subject: z.string().optional(),
  queryDetails: z.string().min(3),
  productInterest: z.string().optional(),
  source: z.string().default("MANUAL"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  status: z
    .enum([
      "NEW",
      "CONTACTED",
      "FOLLOW_UP_REQUIRED",
      "PENDING",
      "IN_PROGRESS",
      "QUOTATION_SENT",
      "CONVERTED",
      "COMPLETED",
      "LOST",
    ])
    .default("NEW"),
  followUpDate: z.string().optional().nullable(),
  estimatedValue: z.number().optional().nullable(),
  assignedToId: z.string().optional().nullable(),
  internalNotes: z.string().optional(),
});

export async function GET(request: Request) {
  const auth = await requireApiPermission(["leads.view_all", "leads.view_own"]);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const priority = searchParams.get("priority");
  const source = searchParams.get("source");
  const q = searchParams.get("q")?.trim();
  const format = searchParams.get("format");

  const canViewAll = hasPermission(auth.user, "leads.view_all");

  const leads = await prisma.lead.findMany({
    where: {
      deletedAt: null,
      ...(!canViewAll ? { assignedToId: auth.user.id } : {}),
      ...(status ? { status: status as never } : {}),
      ...(priority ? { priority: priority as never } : {}),
      ...(source ? { source } : {}),
      ...(q
        ? {
            OR: [
              { leadCode: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { phone: { contains: q, mode: "insensitive" } },
              { subject: { contains: q, mode: "insensitive" } },
              { productInterest: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      assignedTo: { select: { id: true, name: true, email: true } },
      convertedCustomer: { select: { id: true, customerCode: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  if (format === "csv") {
    if (!hasPermission(auth.user, "leads.export") && !canViewAll) {
      return NextResponse.json({ error: "Export forbidden" }, { status: 403 });
    }
    const headers = [
      "Lead ID",
      "Name",
      "Phone",
      "Email",
      "Source",
      "Priority",
      "Status",
      "Product/Service",
      "Assigned To",
      "Created At",
    ];
    const rows = leads.map((l) => [
      l.leadCode,
      `"${l.customerName.replace(/"/g, '""')}"`,
      l.phone,
      l.email || "",
      l.source,
      l.priority,
      l.status,
      `"${(l.productInterest || "").replace(/"/g, '""')}"`,
      `"${(l.assignedTo?.name || "Unassigned").replace(/"/g, '""')}"`,
      l.createdAt.toISOString(),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="nd-electronics-leads.csv"',
      },
    });
  }

  return NextResponse.json({ leads });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("leads.create");
  if (auth.error) return auth.error;

  const body = await request.json();

  // Bulk status update
  if (body.bulkAction === "status" && Array.isArray(body.ids)) {
    if (!hasPermission(auth.user, "leads.edit")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    await prisma.lead.updateMany({
      where: { id: { in: body.ids } },
      data: { status: body.status },
    });
    return NextResponse.json({ success: true });
  }

  const parsed = createLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid lead data" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const phone = normalizePhone(data.phone);

  // Duplicate check
  const duplicateLead = await prisma.lead.findFirst({
    where: { phone, deletedAt: null, status: { notIn: ["COMPLETED", "LOST", "CONVERTED"] } },
    select: { id: true, leadCode: true },
  });

  const lead = await prisma.lead.create({
    data: {
      leadCode: generateCode("NDE-Q"),
      customerName: data.customerName,
      phone,
      email: data.email || null,
      address: data.address || null,
      city: data.city || null,
      subject: data.subject || data.productInterest || "General Inquiry",
      queryDetails: data.queryDetails,
      productInterest: data.productInterest || null,
      source: data.source,
      priority: data.priority,
      status: data.status,
      followUpDate: data.followUpDate ? new Date(data.followUpDate) : null,
      estimatedValue: data.estimatedValue ?? null,
      assignedToId: data.assignedToId || auth.user.id,
      createdById: auth.user.id,
      internalNotes: data.internalNotes || null,
    },
    include: { assignedTo: { select: { id: true, name: true } } },
  });

  await prisma.leadActivity.create({
    data: {
      leadId: lead.id,
      userId: auth.user.id,
      type: "CREATED",
      title: `Lead ${lead.leadCode} created by ${auth.user.name}`,
      description: data.queryDetails,
    },
  });

  if (lead.followUpDate) {
    await prisma.task.create({
      data: {
        title: `Follow up with ${lead.customerName} (${lead.leadCode})`,
        description: lead.subject || lead.queryDetails,
        status: "TODO",
        priority: lead.priority === "URGENT" ? "URGENT" : "HIGH",
        dueDate: lead.followUpDate,
        leadId: lead.id,
        createdById: auth.user.id,
        ...(lead.assignedToId
          ? { assignments: { create: [{ userId: lead.assignedToId }] } }
          : {}),
      },
    });
  }

  if (lead.assignedToId && lead.assignedToId !== auth.user.id) {
    await createNotification({
      userId: lead.assignedToId,
      title: `New Lead Assigned: ${lead.leadCode}`,
      message: `${lead.customerName} (${lead.phone})`,
      entityType: "Lead",
      entityId: lead.id,
    });
  }

  await logActivity({
    userId: auth.user.id,
    action: "CREATE",
    module: "CRM",
    entityType: "Lead",
    entityId: lead.id,
    summary: `Created lead ${lead.leadCode} (${lead.customerName})`,
  });

  return NextResponse.json(
    {
      lead,
      duplicateWarning: duplicateLead
        ? `Note: Active lead ${duplicateLead.leadCode} already exists with phone ${phone}.`
        : null,
    },
    { status: 201 }
  );
}
