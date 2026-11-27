import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireAuth } from "@/lib/auth";
import { CrmWorkspace } from "@/components/crm/CrmWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminCrmPage() {
  const user = await requireAuth("/admin/login");
  if (!hasPermission(user, "leads.view_all") && !hasPermission(user, "leads.view_own")) {
    redirect("/admin/dashboard");
  }

  const canViewAll = hasPermission(user, "leads.view_all");
  const [leads, staff] = await Promise.all([
    prisma.lead.findMany({
      where: {
        deletedAt: null,
        ...(!canViewAll ? { assignedToId: user.id } : {}),
      },
      include: {
        assignedTo: { select: { id: true, name: true } },
        convertedCustomer: { select: { id: true, customerCode: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({
      where: { isActive: true, deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <CrmWorkspace
      initialLeads={JSON.parse(JSON.stringify(leads))}
      staffOptions={staff}
      basePath="/admin/crm"
      canAssign={hasPermission(user, "leads.assign")}
    />
  );
}
