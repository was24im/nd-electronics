import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/auth";
import { recordPaymentAccounting } from "@/lib/accounting";
import { logActivity, notifyAdmins } from "@/lib/audit";
import { interpolateTemplate, sendWhatsAppMessage } from "@/lib/integrations";
import { toNumber } from "@/lib/utils";

const paymentSchema = z.object({
  invoiceId: z.string().min(1),
  amount: z.number().positive(),
  method: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "CARD", "RAZORPAY"]),
  referenceNumber: z.string().optional(),
  paymentDate: z.string().optional(),
  notes: z.string().optional(),
  sendWhatsApp: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApiPermission(["billing.view_all", "accounting.view"]);
  if (auth.error) return auth.error;

  const payments = await prisma.payment.findMany({
    include: {
      customer: { select: { name: true, customerCode: true, phone: true } },
      invoice: { select: { invoiceNumber: true, grandTotal: true } },
      recordedBy: { select: { name: true } },
    },
    orderBy: { paymentDate: "desc" },
  });

  return NextResponse.json({ payments });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("billing.record_payment");
  if (auth.error) return auth.error;

  const body = await request.json();
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payment data" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const invoice = await prisma.invoice.findUnique({
    where: { id: data.invoiceId },
    include: { customer: true },
  });
  if (!invoice || invoice.deletedAt || invoice.status === "CANCELLED") {
    return NextResponse.json({ error: "Valid invoice not found" }, { status: 404 });
  }

  const balance = toNumber(invoice.balanceDue);
  if (data.amount > balance + 0.01) {
    return NextResponse.json(
      { error: `Payment exceeds remaining balance (₹${balance.toFixed(2)})` },
      { status: 400 }
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    const invSet = await tx.invoiceSetting.update({
      where: { id: "default" },
      data: { nextReceiptNumber: { increment: 1 } },
    });
    const receiptNumber = `${invSet.receiptPrefix}${invSet.nextReceiptNumber - 1}`;

    const payment = await tx.payment.create({
      data: {
        receiptNumber,
        paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
        amount: data.amount,
        method: data.method,
        referenceNumber: data.referenceNumber || null,
        status: "COMPLETED",
        customerId: invoice.customerId,
        invoiceId: invoice.id,
        recordedById: auth.user.id,
        notes: data.notes || null,
      },
    });

    const newPaid = toNumber(invoice.amountPaid) + data.amount;
    const newDue = Math.max(0, toNumber(invoice.grandTotal) - newPaid);
    const newStatus = newDue <= 0.01 ? "PAID" : "PARTIALLY_PAID";

    const updatedInvoice = await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        amountPaid: newPaid,
        balanceDue: newDue,
        status: newStatus,
      },
    });

    await recordPaymentAccounting(tx, payment, auth.user.id);
    return { payment, updatedInvoice };
  });

  await notifyAdmins({
    title: `Payment Received ${result.payment.receiptNumber}`,
    message: `₹${data.amount.toLocaleString("en-IN")} from ${invoice.customer.name} via ${data.method}`,
    type: "SUCCESS",
    entityType: "Payment",
    entityId: result.payment.id,
  });

  await logActivity({
    userId: auth.user.id,
    action: "PAYMENT",
    module: "BILLING",
    entityType: "Payment",
    entityId: result.payment.id,
    summary: `Recorded ₹${data.amount} (${result.payment.receiptNumber}) against ${invoice.invoiceNumber}`,
  });

  if (data.sendWhatsApp) {
    const tpl = await prisma.messageTemplate.findUnique({
      where: { slug: "payment-confirmation" },
    });
    if (tpl) {
      const msg = interpolateTemplate(tpl.templateBody, {
        customer_name: invoice.customer.name,
        amount: data.amount.toFixed(2),
        receipt_number: result.payment.receiptNumber,
        invoice_number: invoice.invoiceNumber,
      });
      await sendWhatsAppMessage({
        recipientPhone: invoice.customer.phone,
        messageBody: msg,
        customerId: invoice.customerId,
        invoiceId: invoice.id,
        templateId: tpl.id,
        sentById: auth.user.id,
      });
    }
  }

  return NextResponse.json(result, { status: 201 });
}
