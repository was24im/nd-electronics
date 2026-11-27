import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { interpolateTemplate, sendWhatsAppMessage } from "@/lib/integrations";
import { toNumber } from "@/lib/utils";

/**
 * Evaluates active ReminderRules against unpaid invoices and dispatches/queues reminders.
 * Callable manually by authorized admin or via cron using CRON_SECRET header.
 */
export async function POST(request: Request) {
  const cronHeader = request.headers.get("x-cron-secret");
  const isValidCron =
    Boolean(process.env.CRON_SECRET) && cronHeader === process.env.CRON_SECRET;

  if (!isValidCron) {
    const user = await getSessionUser();
    if (!user || !hasPermission(user, "whatsapp.send")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const [rules, unpaidInvoices] = await Promise.all([
    prisma.reminderRule.findMany({
      where: { isActive: true },
      include: { template: true },
    }),
    prisma.invoice.findMany({
      where: {
        deletedAt: null,
        docType: "TAX_INVOICE",
        status: { in: ["SENT", "PARTIALLY_PAID", "OVERDUE"] },
        balanceDue: { gt: 0 },
      },
      include: { customer: true },
    }),
  ]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let dispatched = 0;

  for (const inv of unpaidInvoices) {
    if (inv.customer.whatsappOptOut) continue;
    const due = new Date(inv.dueDate);
    due.setHours(0, 0, 0, 0);
    const diffDays = Math.round((today.getTime() - due.getTime()) / 86400_000);

    for (const rule of rules) {
      const matches =
        (rule.triggerType === "ON_DUE" && diffDays === 0) ||
        (rule.triggerType === "BEFORE_DUE" && diffDays === rule.daysOffset) ||
        (rule.triggerType === "AFTER_DUE" && diffDays === rule.daysOffset);

      if (matches) {
        const bodyText = rule.template
          ? interpolateTemplate(rule.template.templateBody, {
              customer_name: inv.customer.name,
              invoice_number: inv.invoiceNumber,
              amount: toNumber(inv.balanceDue).toFixed(2),
            })
          : `Reminder: Invoice ${inv.invoiceNumber} has balance ₹${toNumber(
              inv.balanceDue
            ).toFixed(2)}.`;

        await sendWhatsAppMessage({
          recipientPhone: inv.customer.phone,
          messageBody: bodyText,
          customerId: inv.customerId,
          invoiceId: inv.id,
          templateId: rule.templateId,
          whatsappTemplateName: rule.template?.whatsappTemplateName,
        });
        dispatched += 1;
      }
    }
  }

  return NextResponse.json({
    evaluatedInvoices: unpaidInvoices.length,
    rulesActive: rules.length,
    remindersTriggered: dispatched,
  });
}
