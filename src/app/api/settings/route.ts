import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/auth";
import { Prisma } from "@prisma/client";
import { logActivity } from "@/lib/audit";
import {
  isCloudinaryConfigured,
  isRazorpayConfigured,
  isResendConfigured,
  isWhatsAppConfigured,
} from "@/lib/integrations";

export async function GET() {
  const auth = await requireApiPermission(["settings.manage", "audit.view"]);
  if (auth.error) return auth.error;

  const [business, invoice, taxes, auditLogs] = await Promise.all([
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
    prisma.invoiceSetting.findUnique({ where: { id: "default" } }),
    prisma.taxSetting.findMany({ orderBy: { rate: "asc" } }),
    prisma.activityLog.findMany({
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  return NextResponse.json({
    business,
    invoice,
    taxes,
    auditLogs,
    integrations: {
      whatsapp: isWhatsAppConfigured(),
      resend: isResendConfigured(),
      cloudinary: isCloudinaryConfigured(),
      razorpay: isRazorpayConfigured(),
    },
  });
}

export async function PATCH(request: Request) {
  const auth = await requireApiPermission(["settings.manage", "dashboard.view_admin"]);
  if (auth.error) return auth.error;

  const body = await request.json();

  if (body.section === "widgets") {
    const updated = await prisma.businessSetting.update({
      where: { id: "default" },
      data: {
        dashboardWidgets: body.dashboardWidgets as Prisma.InputJsonValue,
      },
    });
    return NextResponse.json({ business: updated });
  }

  if (body.section === "business") {
    const updated = await prisma.businessSetting.update({
      where: { id: "default" },
      data: {
        companyName: body.companyName,
        tagline: body.tagline,
        phone: body.phone,
        altPhone: body.altPhone || null,
        email: body.email,
        address: body.address,
        city: body.city,
        state: body.state,
        stateCode: body.stateCode,
        pincode: body.pincode,
        gstin: body.gstin || null,
        pan: body.pan || null,
        whatsappNumber: body.whatsappNumber,
        googleMapsEmbedUrl: body.googleMapsEmbedUrl || null,
      },
    });
    await logActivity({
      userId: auth.user.id,
      action: "UPDATE",
      module: "SETTINGS",
      entityType: "BusinessSetting",
      entityId: "default",
      summary: "Updated company profile and GST settings",
    });
    return NextResponse.json({ business: updated });
  }

  if (body.section === "invoice") {
    const updated = await prisma.invoiceSetting.update({
      where: { id: "default" },
      data: {
        invoicePrefix: body.invoicePrefix,
        quotationPrefix: body.quotationPrefix,
        proformaPrefix: body.proformaPrefix,
        creditNotePrefix: body.creditNotePrefix,
        receiptPrefix: body.receiptPrefix,
        defaultPaymentTerms: body.defaultPaymentTerms,
        defaultNotes: body.defaultNotes,
        bankName: body.bankName || null,
        bankAccountNumber: body.bankAccountNumber || null,
        bankIfsc: body.bankIfsc || null,
        bankBranch: body.bankBranch || null,
        upiId: body.upiId || null,
      },
    });
    return NextResponse.json({ invoice: updated });
  }

  return NextResponse.json({ error: "Invalid section" }, { status: 400 });
}
