import { prisma } from "@/lib/prisma";
import { Resend } from "resend";

// ==========================================
// 1. WHATSAPP BUSINESS CLOUD API
// ==========================================

export function isWhatsAppConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN
  );
}

export function formatWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function interpolateTemplate(
  template: string,
  vars: Record<string, string | number | null | undefined>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const v = vars[key];
    return v !== undefined && v !== null ? String(v) : "";
  });
}

export async function sendWhatsAppMessage(params: {
  recipientPhone: string;
  messageBody: string;
  customerId?: string | null;
  leadId?: string | null;
  invoiceId?: string | null;
  templateId?: string | null;
  whatsappTemplateName?: string | null;
  templateParams?: string[];
  sentById?: string | null;
}) {
  // Check customer opt-out
  if (params.customerId) {
    const cust = await prisma.customer.findUnique({
      where: { id: params.customerId },
      select: { whatsappOptOut: true },
    });
    if (cust?.whatsappOptOut) {
      const logged = await prisma.whatsAppMessage.create({
        data: {
          customerId: params.customerId,
          leadId: params.leadId ?? null,
          invoiceId: params.invoiceId ?? null,
          templateId: params.templateId ?? null,
          recipientPhone: params.recipientPhone,
          messageBody: params.messageBody,
          status: "FAILED",
          errorMessage: "Customer has opted out of WhatsApp notifications.",
          sentById: params.sentById ?? null,
        },
      });
      return { success: false, status: "OPTED_OUT", record: logged };
    }
  }

  const formattedPhone = formatWhatsAppPhone(params.recipientPhone);

  if (!isWhatsAppConfigured()) {
    const logged = await prisma.whatsAppMessage.create({
      data: {
        customerId: params.customerId ?? null,
        leadId: params.leadId ?? null,
        invoiceId: params.invoiceId ?? null,
        templateId: params.templateId ?? null,
        recipientPhone: formattedPhone,
        messageBody: params.messageBody,
        status: "QUEUED",
        errorMessage:
          "WhatsApp Cloud API credentials not configured (WHATSAPP_PHONE_NUMBER_ID / WHATSAPP_ACCESS_TOKEN). Message queued in log.",
        sentById: params.sentById ?? null,
      },
    });
    return {
      success: false,
      configured: false,
      status: "QUEUED",
      record: logged,
      message:
        "WhatsApp Cloud API credentials are not configured. Message logged as QUEUED.",
    };
  }

  const apiUrl =
    process.env.WHATSAPP_API_URL || "https://graph.facebook.com/v21.0";
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN!;

  const payload = params.whatsappTemplateName
    ? {
        messaging_product: "whatsapp",
        to: formattedPhone,
        type: "template",
        template: {
          name: params.whatsappTemplateName,
          language: { code: "en" },
          ...(params.templateParams?.length
            ? {
                components: [
                  {
                    type: "body",
                    parameters: params.templateParams.map((t) => ({
                      type: "text",
                      text: t,
                    })),
                  },
                ],
              }
            : {}),
        },
      }
    : {
        messaging_product: "whatsapp",
        to: formattedPhone,
        type: "text",
        text: { body: params.messageBody },
      };

  try {
    const res = await fetch(`${apiUrl}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      const errMsg =
        data?.error?.message || `WhatsApp API error (${res.status})`;
      const logged = await prisma.whatsAppMessage.create({
        data: {
          customerId: params.customerId ?? null,
          leadId: params.leadId ?? null,
          invoiceId: params.invoiceId ?? null,
          templateId: params.templateId ?? null,
          recipientPhone: formattedPhone,
          messageBody: params.messageBody,
          status: "FAILED",
          errorMessage: errMsg,
          sentById: params.sentById ?? null,
        },
      });
      return { success: false, configured: true, status: "FAILED", record: logged, message: errMsg };
    }

    const providerMessageId = data?.messages?.[0]?.id ?? null;
    const logged = await prisma.whatsAppMessage.create({
      data: {
        customerId: params.customerId ?? null,
        leadId: params.leadId ?? null,
        invoiceId: params.invoiceId ?? null,
        templateId: params.templateId ?? null,
        recipientPhone: formattedPhone,
        messageBody: params.messageBody,
        status: "SENT",
        providerMessageId,
        sentById: params.sentById ?? null,
        sentAt: new Date(),
      },
    });
    return { success: true, configured: true, status: "SENT", record: logged };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : "Network error";
    const logged = await prisma.whatsAppMessage.create({
      data: {
        customerId: params.customerId ?? null,
        leadId: params.leadId ?? null,
        invoiceId: params.invoiceId ?? null,
        templateId: params.templateId ?? null,
        recipientPhone: formattedPhone,
        messageBody: params.messageBody,
        status: "FAILED",
        errorMessage: errMsg,
        sentById: params.sentById ?? null,
      },
    });
    return { success: false, configured: true, status: "FAILED", record: logged, message: errMsg };
  }
}

// ==========================================
// 2. RESEND EMAIL
// ==========================================

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
}) {
  if (!isResendConfigured()) {
    return {
      success: false,
      configured: false,
      message: "RESEND_API_KEY is not configured. Email was not dispatched.",
    };
  }
  try {
    const resend = new Resend(process.env.RESEND_API_KEY!);
    const from =
      process.env.RESEND_FROM_EMAIL || "ND Electronics <onboarding@resend.dev>";
    const result = await resend.emails.send({
      from,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });
    if (result.error) {
      return { success: false, configured: true, message: result.error.message };
    }
    return { success: true, configured: true, id: result.data?.id };
  } catch (err) {
    return {
      success: false,
      configured: true,
      message: err instanceof Error ? err.message : "Email send failed",
    };
  }
}

// ==========================================
// 3. CLOUDINARY STATUS & RAZORPAY STATUS
// ==========================================

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  );
}
