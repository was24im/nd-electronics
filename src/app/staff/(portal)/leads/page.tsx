import { prisma } from "@/lib/prisma";
import { hasPermission, requireAuth } from "@/lib/auth";
import { CrmWorkspace } from "@/components/crm/CrmWorkspace";

export const dynamic = "force-dynamic";

export default async function StaffLeadsPage() {
  const user = await requireAuth("/staff/login");
  const canViewAll = hasPermission(user, "leads.view_all");
  const canAssign = hasPermission(user, "leads.assign");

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
    canAssign
      ? prisma.user.findMany({
          where: { isActive: true, deletedAt: null },
          select: { id: true, name: true },
        })
      : Promise.resolve([{ id: user.id, name: user.name }]),
  ]);

  return (
    <CrmWorkspace
      initialLeads={JSON.parse(JSON.stringify(leads))}
      staffOptions={staff}
      basePath="/staff/leads"
      canAssign={canAssign}
    />
  );
}
