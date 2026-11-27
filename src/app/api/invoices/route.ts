import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiPermission } from "@/lib/auth";
import {
  computeGstDocumentTotals,
  recordInvoiceAccounting,
  type LineItemInput,
} from "@/lib/accounting";
import { logActivity, notifyAdmins } from "@/lib/audit";
import {
  interpolateTemplate,
  isRazorpayConfigured,
  sendEmail,
  sendWhatsAppMessage,
} from "@/lib/integrations";
import { formatDate, toNumber } from "@/lib/utils";

export async function GET(request: Request) {
  const auth = await requireApiPermission(["billing.view_all", "billing.view_own"]);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const status = searchParams.get("status");
  const canViewAll = hasPermission(auth.user, "billing.view_all");

  // Auto-mark SENT/PARTIALLY_PAID invoices past dueDate as OVERDUE
  await prisma.invoice.updateMany({
    where: {
      deletedAt: null,
      docType: "TAX_INVOICE",
      status: { in: ["SENT", "PARTIALLY_PAID"] },
      dueDate: { lt: new Date() },
      balanceDue: { gt: 0 },
    },
    data: { status: "OVERDUE" },
  });

  const invoices = await prisma.invoice.findMany({
    where: {
      deletedAt: null,
      ...(!canViewAll ? { createdById: auth.user.id } : {}),
      ...(status ? { status: status as never } : {}),
      ...(q
        ? {
            OR: [
              { invoiceNumber: { contains: q, mode: "insensitive" } },
              { customer: { name: { contains: q, mode: "insensitive" } } },
              { customer: { phone: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    include: {
      customer: true,
      items: true,
      payments: { orderBy: { paymentDate: "desc" } },
      createdBy: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ invoices });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("billing.create_invoice");
  if (auth.error) return auth.error;

  const body = await request.json();
  const items = Array.isArray(body.items) ? (body.items as LineItemInput[]) : [];
  if (!body.customerId || items.length === 0) {
    return NextResponse.json(
      { error: "Customer and at least one line item are required." },
      { status: 400 }
    );
  }

  const docType = body.docType || "TAX_INVOICE";
  const status = body.status || (docType === "DRAFT" ? "DRAFT" : "SENT");

  const [customer, business] = await Promise.all([
    prisma.customer.findUnique({ where: { id: body.customerId } }),
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
  ]);
  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const isInterState =
    body.isInterState !== undefined
      ? Boolean(body.isInterState)
      : Boolean(
          customer.stateCode &&
            business?.stateCode &&
            customer.stateCode !== business.stateCode
        );

  const totals = computeGstDocumentTotals(
    items,
    isInterState,
    Number(body.extraDiscount || 0)
  );

  const invoice = await prisma.$transaction(async (tx) => {
    const seqField =
      docType === "PROFORMA"
        ? "nextProformaNumber"
        : docType === "CREDIT_NOTE"
        ? "nextCreditNoteNumber"
        : "nextInvoiceNumber";

    const invSet = await tx.invoiceSetting.update({
      where: { id: "default" },
      data: { [seqField]: { increment: 1 } },
    });

    const prefix =
      docType === "PROFORMA"
        ? invSet.proformaPrefix
        : docType === "CREDIT_NOTE"
        ? invSet.creditNotePrefix
        : invSet.invoicePrefix;
    const seqNum =
      docType === "PROFORMA"
        ? invSet.nextProformaNumber - 1
        : docType === "CREDIT_NOTE"
        ? invSet.nextCreditNoteNumber - 1
        : invSet.nextInvoiceNumber - 1;
    const invoiceNumber = `${prefix}${seqNum}`;

    const invoiceDate = body.invoiceDate ? new Date(body.invoiceDate) : new Date();
    const dueDate = body.dueDate
      ? new Date(body.dueDate)
      : new Date(invoiceDate.getTime() + 86400_000 * 15);

    const created = await tx.invoice.create({
      data: {
        invoiceNumber,
        docType,
        status: body.isDraft ? "DRAFT" : status,
        invoiceDate,
        dueDate,
        customerId: customer.id,
        parentInvoiceId: body.parentInvoiceId || null,
        createdById: auth.user.id,
        placeOfSupply:
          body.placeOfSupply ||
          `${customer.stateCode || "29"}-${customer.state || "Karnataka"}`,
        customerStateCode: customer.stateCode || "29",
        businessStateCode: business?.stateCode || "29",
        isInterState,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxableAmount: totals.taxableAmount,
        cgstAmount: totals.cgstAmount,
        sgstAmount: totals.sgstAmount,
        igstAmount: totals.igstAmount,
        roundOff: totals.roundOff,
        grandTotal: totals.grandTotal,
        amountPaid: 0,
        balanceDue: totals.grandTotal,
        terms: body.terms || invSet.defaultPaymentTerms,
        notes: body.notes || invSet.defaultNotes,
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
      include: { customer: true, items: true, payments: true },
    });

    if (!body.isDraft) {
      await recordInvoiceAccounting(tx, created, auth.user.id);
    }

    // Create warranty records for product items with warranty
    if (!body.isDraft && docType === "TAX_INVOICE") {
      for (const it of totals.items) {
        if (it.productId) {
          const prod = await tx.product.findUnique({
            where: { id: it.productId },
            select: { warrantyMonths: true },
          });
          if (prod && prod.warrantyMonths > 0) {
            const expiry = new Date(invoiceDate);
            expiry.setMonth(expiry.getMonth() + prod.warrantyMonths);
            await tx.warrantyRecord.create({
              data: {
                customerId: customer.id,
                invoiceId: created.id,
                productName: it.name,
                purchaseDate: invoiceDate,
                warrantyExpiry: expiry,
              },
            });
          }
        }
      }
    }

    return created;
  });

  await notifyAdmins({
    title: `New ${docType.replace("_", " ")} ${invoice.invoiceNumber}`,
    message: `${customer.name} • ₹${totals.grandTotal.toLocaleString("en-IN")}`,
    entityType: "Invoice",
    entityId: invoice.id,
  });

  await logActivity({
    userId: auth.user.id,
    action: "CREATE",
    module: "BILLING",
    entityType: "Invoice",
    entityId: invoice.id,
    summary: `Generated ${invoice.invoiceNumber} for ${customer.name} (₹${totals.grandTotal})`,
  });

  return NextResponse.json({ invoice }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApiPermission([
    "billing.edit_invoice",
    "billing.delete_invoice",
    "whatsapp.send",
  ]);
  if (auth.error) return auth.error;

  const body = await request.json();
  if (!body.id) return NextResponse.json({ error: "Invoice id required" }, { status: 400 });

  const invoice = await prisma.invoice.findUnique({
    where: { id: body.id },
    include: { customer: true, items: true },
  });
  if (!invoice || invoice.deletedAt) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  // Send invoice via WhatsApp
  if (body.action === "send_whatsapp") {
    const tpl = await prisma.messageTemplate.findUnique({
      where: { slug: "invoice-shared" },
    });
    const text = tpl
      ? interpolateTemplate(tpl.templateBody, {
          customer_name: invoice.customer.name,
          invoice_number: invoice.invoiceNumber,
          amount: toNumber(invoice.grandTotal).toFixed(2),
          due_date: formatDate(invoice.dueDate),
        })
      : `Hello ${invoice.customer.name}, your invoice ${invoice.invoiceNumber} for ₹${toNumber(
          invoice.grandTotal
        ).toFixed(2)} is ready.`;

    const result = await sendWhatsAppMessage({
      recipientPhone: invoice.customer.phone,
      messageBody: text,
      customerId: invoice.customerId,
      invoiceId: invoice.id,
      templateId: tpl?.id,
      whatsappTemplateName: tpl?.whatsappTemplateName,
      sentById: auth.user.id,
    });
    return NextResponse.json(result);
  }

  // Send invoice via Email
  if (body.action === "send_email") {
    if (!invoice.customer.email) {
      return NextResponse.json(
        { error: "Customer has no email address on file." },
        { status: 400 }
      );
    }
    const result = await sendEmail({
      to: invoice.customer.email,
      subject: `Invoice ${invoice.invoiceNumber} from ND Electronics`,
      html: `<h2>ND Electronics — GST Invoice ${invoice.invoiceNumber}</h2><p>Dear ${
        invoice.customer.name
      },</p><p>Invoice Total: <strong>₹${toNumber(invoice.grandTotal).toFixed(
        2
      )}</strong><br/>Balance Due: <strong>₹${toNumber(invoice.balanceDue).toFixed(
        2
      )}</strong><br/>Due Date: ${formatDate(
        invoice.dueDate
      )}</p><p>Thank you for your business!</p>`,
    });
    return NextResponse.json(result);
  }

  // Create Razorpay Payment Link
  if (body.action === "create_razorpay_link") {
    if (!isRazorpayConfigured()) {
      return NextResponse.json(
        {
          configured: false,
          error:
            "Razorpay credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured in .env.",
        },
        { status: 400 }
      );
    }
    const rzp = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });
    const balancePaise = Math.round(toNumber(invoice.balanceDue) * 100);
    const link = await rzp.paymentLink.create({
      amount: balancePaise,
      currency: "INR",
      description: `Payment for ${invoice.invoiceNumber}`,
      customer: {
        name: invoice.customer.name,
        contact: invoice.customer.phone,
        email: invoice.customer.email || undefined,
      },
      reference_id: invoice.invoiceNumber,
    });

    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { razorpayPaymentLink: link.short_url },
    });

    return NextResponse.json({ shortUrl: link.short_url });
  }

  // Finalize DRAFT -> SENT (and post accounting)
  if (body.action === "finalize_draft" && invoice.status === "DRAFT") {
    const updated = await prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.update({
        where: { id: invoice.id },
        data: { status: "SENT" },
      });
      await recordInvoiceAccounting(tx, inv, auth.user.id);
      return inv;
    });
    return NextResponse.json({ invoice: updated });
  }

  // Cancel invoice (requires billing.delete_invoice)
  if (body.action === "cancel") {
    if (!hasPermission(auth.user, "billing.delete_invoice")) {
      return NextResponse.json(
        { error: "Only authorized admin/staff can cancel invoices. Submit an approval request." },
        { status: 403 }
      );
    }
    const updated = await prisma.invoice.update({
      where: { id: invoice.id },
      data: { status: "CANCELLED", balanceDue: 0 },
    });
    await logActivity({
      userId: auth.user.id,
      action: "CANCEL",
      module: "BILLING",
      entityType: "Invoice",
      entityId: invoice.id,
      summary: `Cancelled invoice ${invoice.invoiceNumber}`,
    });
    return NextResponse.json({ invoice: updated });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
