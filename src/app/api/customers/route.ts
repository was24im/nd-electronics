import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/auth";
import { generateCode, normalizePhone, toNumber } from "@/lib/utils";
import { logActivity } from "@/lib/audit";

const customerSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(8),
  altPhone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  companyName: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  stateCode: z.string().optional(),
  pincode: z.string().optional(),
  gstin: z.string().optional(),
  openingBalance: z.number().optional(),
  balanceType: z.enum(["DEBIT", "CREDIT"]).optional(),
  notes: z.string().optional(),
  whatsappOptOut: z.boolean().optional(),
});

export async function GET(request: Request) {
  const auth = await requireApiPermission("customers.view");
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();

  const customers = await prisma.customer.findMany({
    where: {
      deletedAt: null,
      ...(q
        ? {
            OR: [
              { customerCode: { contains: q, mode: "insensitive" } },
              { name: { contains: q, mode: "insensitive" } },
              { phone: { contains: q, mode: "insensitive" } },
              { gstin: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      invoices: {
        where: { deletedAt: null, docType: "TAX_INVOICE", status: { not: "CANCELLED" } },
        select: { grandTotal: true, amountPaid: true, balanceDue: true },
      },
      _count: { select: { invoices: true, convertedLeads: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const enriched = customers.map((c) => {
    const totalBilled = c.invoices.reduce((s, i) => s + toNumber(i.grandTotal), 0);
    const totalPaid = c.invoices.reduce((s, i) => s + toNumber(i.amountPaid), 0);
    const opening =
      c.balanceType === "DEBIT"
        ? toNumber(c.openingBalance)
        : -toNumber(c.openingBalance);
    const outstandingBalance =
      opening + c.invoices.reduce((s, i) => s + toNumber(i.balanceDue), 0);

    return {
      ...c,
      totalBilled,
      totalPaid,
      outstandingBalance,
      invoiceCount: c._count.invoices,
      queryCount: c._count.convertedLeads,
    };
  });

  return NextResponse.json({ customers: enriched });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("customers.create");
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = customerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid customer details" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const phone = normalizePhone(data.phone);

  // Prevent duplicate customer by phone
  const existing = await prisma.customer.findUnique({ where: { phone } });
  if (existing && !existing.deletedAt) {
    return NextResponse.json(
      {
        error: `A customer (${existing.customerCode} - ${existing.name}) already exists with phone ${phone}.`,
        existingCustomer: existing,
      },
      { status: 409 }
    );
  }

  const customer = await prisma.customer.create({
    data: {
      customerCode: generateCode("CUST"),
      name: data.name.trim(),
      phone,
      altPhone: data.altPhone || null,
      email: data.email || null,
      companyName: data.companyName || null,
      address: data.address || null,
      city: data.city || null,
      state: data.state || "Karnataka",
      stateCode: data.stateCode || "29",
      pincode: data.pincode || null,
      gstin: data.gstin ? data.gstin.toUpperCase().trim() : null,
      openingBalance: data.openingBalance ?? 0,
      balanceType: data.balanceType ?? "DEBIT",
      notes: data.notes || null,
      whatsappOptOut: data.whatsappOptOut ?? false,
    },
  });

  await logActivity({
    userId: auth.user.id,
    action: "CREATE",
    module: "CUSTOMERS",
    entityType: "Customer",
    entityId: customer.id,
    summary: `Created customer ${customer.customerCode} (${customer.name})`,
  });

  return NextResponse.json({ customer }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApiPermission("customers.edit");
  if (auth.error) return auth.error;

  const body = await request.json();
  if (!body.id) return NextResponse.json({ error: "Customer id required" }, { status: 400 });

  const existing = await prisma.customer.findUnique({ where: { id: body.id } });
  if (!existing) return NextResponse.json({ error: "Customer not found" }, { status: 404 });

  const updated = await prisma.customer.update({
    where: { id: body.id },
    data: {
      name: body.name ?? existing.name,
      email: body.email !== undefined ? body.email || null : existing.email,
      companyName: body.companyName !== undefined ? body.companyName : existing.companyName,
      address: body.address !== undefined ? body.address : existing.address,
      city: body.city !== undefined ? body.city : existing.city,
      state: body.state !== undefined ? body.state : existing.state,
      stateCode: body.stateCode !== undefined ? body.stateCode : existing.stateCode,
      pincode: body.pincode !== undefined ? body.pincode : existing.pincode,
      gstin: body.gstin !== undefined ? body.gstin : existing.gstin,
      notes: body.notes !== undefined ? body.notes : existing.notes,
      whatsappOptOut:
        body.whatsappOptOut !== undefined
          ? Boolean(body.whatsappOptOut)
          : existing.whatsappOptOut,
    },
  });

  await logActivity({
    userId: auth.user.id,
    action: "UPDATE",
    module: "CUSTOMERS",
    entityType: "Customer",
    entityId: updated.id,
    summary: `Updated customer ${updated.customerCode}`,
  });

  return NextResponse.json({ customer: updated });
}
