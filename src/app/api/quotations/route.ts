import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiPermission } from "@/lib/auth";
import {
  computeGstDocumentTotals,
  recordInvoiceAccounting,
  type LineItemInput,
} from "@/lib/accounting";
import { logActivity } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiPermission(["billing.view_all", "billing.view_own"]);
  if (auth.error) return auth.error;

  const canViewAll = hasPermission(auth.user, "billing.view_all");
  const quotations = await prisma.quotation.findMany({
    where: {
      deletedAt: null,
      ...(!canViewAll ? { createdById: auth.user.id } : {}),
    },
    include: {
      customer: { select: { id: true, name: true, customerCode: true, phone: true, stateCode: true } },
      lead: { select: { id: true, leadCode: true, customerName: true } },
      items: true,
      createdBy: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ quotations });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("billing.create_quotation");
  if (auth.error) return auth.error;

  const body = await request.json();
  const items = Array.isArray(body.items) ? (body.items as LineItemInput[]) : [];
  if (items.length === 0) {
    return NextResponse.json({ error: "At least one line item is required" }, { status: 400 });
  }

  const business = await prisma.businessSetting.findUnique({ where: { id: "default" } });
  const customer = body.customerId
    ? await prisma.customer.findUnique({ where: { id: body.customerId } })
    : null;

  const isInterState =
    body.isInterState !== undefined
      ? Boolean(body.isInterState)
      : Boolean(
          customer?.stateCode &&
            business?.stateCode &&
            customer.stateCode !== business.stateCode
        );

  const totals = computeGstDocumentTotals(
    items,
    isInterState,
    Number(body.extraDiscount || 0)
  );

  const quotation = await prisma.$transaction(async (tx) => {
    const invSet = await tx.invoiceSetting.update({
      where: { id: "default" },
      data: { nextQuotationNumber: { increment: 1 } },
    });
    const quotationNumber = `${invSet.quotationPrefix}${invSet.nextQuotationNumber - 1}`;

    return tx.quotation.create({
      data: {
        quotationNumber,
        status: body.status || "SENT",
        issueDate: body.issueDate ? new Date(body.issueDate) : new Date(),
        validUntil: body.validUntil
          ? new Date(body.validUntil)
          : new Date(Date.now() + 86400_000 * 15),
        customerId: body.customerId || null,
        leadId: body.leadId || null,
        createdById: auth.user.id,
        placeOfSupply: body.placeOfSupply || customer?.state || business?.state || "Karnataka",
        isInterState,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxableAmount: totals.taxableAmount,
        cgstAmount: totals.cgstAmount,
        sgstAmount: totals.sgstAmount,
        igstAmount: totals.igstAmount,
        totalAmount: totals.grandTotal,
        terms: body.terms || invSet.defaultPaymentTerms,
        notes: body.notes || null,
        items: {
          create: totals.items.map((it) => ({
            productId: it.productId || null,
            serviceId: it.serviceId || null,
            name: it.name,
            description: it.description || null,
            hsnSac: it.hsnSac || null,
            quantity: it.quantity,
            unit: it.unit,
            rate: it.rate,
            discountPercent: it.discountPercent,
            taxRate: it.taxRate,
            taxableAmount: it.taxableAmount,
            cgstAmount: it.cgstAmount,
            sgstAmount: it.sgstAmount,
            igstAmount: it.igstAmount,
            totalAmount: it.totalAmount,
          })),
        },
      },
      include: { customer: true, items: true },
    });
  });

  if (quotation.leadId) {
    await prisma.lead.update({
      where: { id: quotation.leadId },
      data: { status: "QUOTATION_SENT" },
    });
    await prisma.leadActivity.create({
      data: {
        leadId: quotation.leadId,
        userId: auth.user.id,
        type: "QUOTATION",
        title: `Quotation ${quotation.quotationNumber} generated`,
      },
    });
  }

  await logActivity({
    userId: auth.user.id,
    action: "CREATE",
    module: "BILLING",
    entityType: "Quotation",
    entityId: quotation.id,
    summary: `Created quotation ${quotation.quotationNumber} (₹${totals.grandTotal})`,
  });

  return NextResponse.json({ quotation }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApiPermission("billing.create_invoice");
  if (auth.error) return auth.error;

  const body = await request.json();
  if (!body.id) return NextResponse.json({ error: "Quotation id required" }, { status: 400 });

  const q = await prisma.quotation.findUnique({
    where: { id: body.id },
    include: { items: true, customer: true },
  });
  if (!q || q.deletedAt) {
    return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
  }

  // Convert Quotation to Invoice
  if (body.convertToInvoice) {
    if (!q.customerId) {
      return NextResponse.json(
        { error: "Link or select a Customer before converting to an Invoice." },
        { status: 400 }
      );
    }
    if (q.convertedInvoiceId) {
      return NextResponse.json(
        { error: "This quotation has already been converted to an invoice." },
        { status: 400 }
      );
    }

    const business = await prisma.businessSetting.findUnique({ where: { id: "default" } });

    const invoice = await prisma.$transaction(async (tx) => {
      const invSet = await tx.invoiceSetting.update({
        where: { id: "default" },
        data: { nextInvoiceNumber: { increment: 1 } },
      });
      const invoiceNumber = `${invSet.invoicePrefix}${invSet.nextInvoiceNumber - 1}`;

      const created = await tx.invoice.create({
        data: {
          invoiceNumber,
          docType: "TAX_INVOICE",
          status: "SENT",
          invoiceDate: new Date(),
          dueDate: new Date(Date.now() + 86400_000 * 15),
          customerId: q.customerId!,
          quotationId: q.id,
          createdById: auth.user.id,
          placeOfSupply: q.placeOfSupply,
          customerStateCode: q.customer?.stateCode || "29",
          businessStateCode: business?.stateCode || "29",
          isInterState: q.isInterState,
          subtotal: q.subtotal,
          discountAmount: q.discountAmount,
          taxableAmount: q.taxableAmount,
          cgstAmount: q.cgstAmount,
          sgstAmount: q.sgstAmount,
          igstAmount: q.igstAmount,
          roundOff: 0,
          grandTotal: q.totalAmount,
          amountPaid: 0,
          balanceDue: q.totalAmount,
          terms: q.terms || invSet.defaultPaymentTerms,
          notes: q.notes,
          items: {
            create: q.items.map((it) => ({
              productId: it.productId,
              serviceId: it.serviceId,
              name: it.name,
              description: it.description,
              hsnSac: it.hsnSac,
              quantity: it.quantity,
              unit: it.unit,
              rate: it.rate,
              discountPercent: it.discountPercent,
              taxRate: it.taxRate,
              taxableAmount: it.taxableAmount,
              cgstAmount: it.cgstAmount,
              sgstAmount: it.sgstAmount,
              igstAmount: it.igstAmount,
              totalAmount: it.totalAmount,
            })),
          },
        },
        include: { customer: true, items: true },
      });

      await tx.quotation.update({
        where: { id: q.id },
        data: { status: "CONVERTED", convertedInvoiceId: created.id },
      });

      await recordInvoiceAccounting(tx, created, auth.user.id);
      return created;
    });

    await logActivity({
      userId: auth.user.id,
      action: "CONVERT",
      module: "BILLING",
      entityType: "Invoice",
      entityId: invoice.id,
      summary: `Converted quotation ${q.quotationNumber} → Invoice ${invoice.invoiceNumber}`,
    });

    return NextResponse.json({ invoice });
  }

  const updated = await prisma.quotation.update({
    where: { id: q.id },
    data: { status: body.status ?? q.status },
  });
  return NextResponse.json({ quotation: updated });
}
