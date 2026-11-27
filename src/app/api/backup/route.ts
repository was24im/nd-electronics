import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdminApi } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

export async function GET() {
  const auth = await requireSuperAdminApi();
  if (auth.error) return auth.error;

  const [
    businessSetting,
    invoiceSetting,
    taxSettings,
    customers,
    leads,
    invoices,
    payments,
    expenses,
    accounts,
    websitePages,
    blogPosts,
  ] = await Promise.all([
    prisma.businessSetting.findMany(),
    prisma.invoiceSetting.findMany(),
    prisma.taxSetting.findMany(),
    prisma.customer.findMany(),
    prisma.lead.findMany({ include: { activities: true } }),
    prisma.invoice.findMany({ include: { items: true } }),
    prisma.payment.findMany(),
    prisma.expense.findMany(),
    prisma.account.findMany(),
    prisma.websitePage.findMany({ include: { sections: true } }),
    prisma.blogPost.findMany(),
  ]);

  await logActivity({
    userId: auth.user.id,
    action: "BACKUP_EXPORT",
    module: "SETTINGS",
    entityType: "Database",
    entityId: "full",
    summary: `Exported full JSON database backup`,
  });

  const payload = {
    exportedAt: new Date().toISOString(),
    exportedBy: auth.user.email,
    data: {
      businessSetting,
      invoiceSetting,
      taxSettings,
      customers,
      leads,
      invoices,
      payments,
      expenses,
      accounts,
      websitePages,
      blogPosts,
    },
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="nd-electronics-backup-${new Date()
        .toISOString()
        .slice(0, 10)}.json"`,
    },
  });
}
