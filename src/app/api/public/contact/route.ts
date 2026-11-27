import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { generateCode, normalizePhone } from "@/lib/utils";
import { createNotification, notifyAdmins } from "@/lib/audit";
import {
  interpolateTemplate,
  sendEmail,
  sendWhatsAppMessage,
} from "@/lib/integrations";

const contactSchema = z.object({
  customerName: z.string().min(2, "Name is required"),
  phone: z.string().min(8, "Valid phone number is required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  subject: z.string().min(2, "Subject is required"),
  productInterest: z.string().optional().or(z.literal("")),
  queryDetails: z.string().min(5, "Please describe your requirement"),
  source: z.string().optional(),
  attachments: z
    .array(z.object({ url: z.string(), name: z.string() }))
    .optional(),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`contact:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many submissions. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Validation failed" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const phone = normalizePhone(data.phone);
    const leadCode = generateCode("NDE-Q");

    // Pick default active sales or manager user for initial routing if available
    const defaultAssignee = await prisma.user.findFirst({
      where: {
        isActive: true,
        deletedAt: null,
        role: { slug: { in: ["sales-staff", "manager"] } },
      },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, email: true },
    });

    const lead = await prisma.lead.create({
      data: {
        leadCode,
        customerName: data.customerName.trim(),
        phone,
        email: data.email ? data.email.trim() : null,
        subject: data.subject.trim(),
        queryDetails: data.queryDetails.trim(),
        productInterest: data.productInterest || null,
        source: data.source || "WEBSITE",
        priority: "MEDIUM",
        status: "NEW",
        attachments: data.attachments || [],
        assignedToId: defaultAssignee?.id ?? null,
      },
    });

    await prisma.leadActivity.create({
      data: {
        leadId: lead.id,
        type: "CREATED",
        title: `Website Query Submitted (${lead.leadCode})`,
        description: `Subject: ${lead.subject}. Source: ${lead.source}`,
      },
    });

    await notifyAdmins({
      title: `New Website Query ${lead.leadCode}`,
      message: `${lead.customerName} (${lead.phone}) inquired about ${
        lead.productInterest || lead.subject
      }`,
      type: "INFO",
      entityType: "Lead",
      entityId: lead.id,
    });

    if (defaultAssignee) {
      await createNotification({
        userId: defaultAssignee.id,
        title: `Assigned New Query ${lead.leadCode}`,
        message: `${lead.customerName}: ${lead.subject}`,
        type: "INFO",
        entityType: "Lead",
        entityId: lead.id,
      });
    }

    // Send confirmation via WhatsApp template (or queue cleanly if creds not set)
    const tpl = await prisma.messageTemplate.findUnique({
      where: { slug: "query-confirmation" },
    });
    if (tpl && tpl.isActive) {
      const msg = interpolateTemplate(tpl.templateBody, {
        customer_name: lead.customerName,
        lead_code: lead.leadCode,
      });
      await sendWhatsAppMessage({
        recipientPhone: lead.phone,
        messageBody: msg,
        leadId: lead.id,
        templateId: tpl.id,
        whatsappTemplateName: tpl.whatsappTemplateName,
        templateParams: [lead.customerName, lead.leadCode],
      });
    }

    // Send confirmation email if customer provided email and Resend is configured
    if (lead.email) {
      await sendEmail({
        to: lead.email,
        subject: `Query Received (${lead.leadCode}) — ND Electronics`,
        html: `<p>Hello ${lead.customerName},</p><p>Thank you for contacting <strong>ND Electronics</strong>. Your unique Query ID is <strong>${lead.leadCode}</strong>.</p><p><strong>Subject:</strong> ${lead.subject}</p><p>Our team will review your requirement and respond shortly.</p>`,
      });
    }

    return NextResponse.json(
      {
        id: lead.id,
        leadCode: lead.leadCode,
        message: "Your query has been submitted successfully.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Contact submission error:", err);
    return NextResponse.json(
      { error: "Unable to submit your query right now." },
      { status: 500 }
    );
  }
}
