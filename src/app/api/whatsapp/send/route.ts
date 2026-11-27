import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/auth";
import {
  interpolateTemplate,
  isWhatsAppConfigured,
  sendWhatsAppMessage,
} from "@/lib/integrations";

export async function GET() {
  const auth = await requireApiPermission("whatsapp.send");
  if (auth.error) return auth.error;

  const [messages, templates, rules, customers] = await Promise.all([
    prisma.whatsAppMessage.findMany({
      include: {
        customer: { select: { name: true, customerCode: true } },
        sentBy: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.messageTemplate.findMany({ orderBy: { name: "asc" } }),
    prisma.reminderRule.findMany({
      include: { template: { select: { name: true } } },
      orderBy: { daysOffset: "asc" },
    }),
    prisma.customer.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, phone: true, whatsappOptOut: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({
    configured: isWhatsAppConfigured(),
    messages,
    templates,
    rules,
    customers,
  });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("whatsapp.send");
  if (auth.error) return auth.error;

  const body = await request.json();

  // Create or toggle reminder rule
  if (body.kind === "rule") {
    const rule = await prisma.reminderRule.create({
      data: {
        name: body.name,
        triggerType: body.triggerType || "AFTER_DUE",
        daysOffset: Number(body.daysOffset || 0),
        templateId: body.templateId || null,
        isActive: true,
      },
    });
    return NextResponse.json({ rule }, { status: 201 });
  }

  if (body.kind === "toggle_rule") {
    const rule = await prisma.reminderRule.update({
      where: { id: body.id },
      data: { isActive: Boolean(body.isActive) },
    });
    return NextResponse.json({ rule });
  }

  // Send manual or template WhatsApp message
  let messageBody = String(body.messageBody || "").trim();
  let templateId: string | null = null;
  let whatsappTemplateName: string | null = null;

  if (body.templateSlug) {
    const tpl = await prisma.messageTemplate.findUnique({
      where: { slug: body.templateSlug },
    });
    if (tpl) {
      templateId = tpl.id;
      whatsappTemplateName = tpl.whatsappTemplateName;
      messageBody = interpolateTemplate(tpl.templateBody, body.variables || {});
    }
  }

  if (!body.recipientPhone || !messageBody) {
    return NextResponse.json(
      { error: "Recipient phone and message body are required" },
      { status: 400 }
    );
  }

  const result = await sendWhatsAppMessage({
    recipientPhone: body.recipientPhone,
    messageBody,
    customerId: body.customerId || null,
    leadId: body.leadId || null,
    invoiceId: body.invoiceId || null,
    templateId,
    whatsappTemplateName,
    sentById: auth.user.id,
  });

  return NextResponse.json(result);
}
