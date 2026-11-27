import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireAuth } from "@/lib/auth";
import { toNumber } from "@/lib/utils";
import { CustomersClient } from "@/components/customers/CustomersClient";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const user = await requireAuth("/admin/login");
  if (!hasPermission(user, "customers.view")) {
    redirect("/admin/dashboard");
  }

  const customers = await prisma.customer.findMany({
    where: { deletedAt: null },
    include: {
      invoices: {
        where: { deletedAt: null, docType: "TAX_INVOICE", status: { not: "CANCELLED" } },
        select: { grandTotal: true, amountPaid: true, balanceDue: true },
      },
      _count: { select: { invoices: true, convertedLeads: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const rows = customers.map((c) => {
    const totalBilled = c.invoices.reduce((s, i) => s + toNumber(i.grandTotal), 0);
    const totalPaid = c.invoices.reduce((s, i) => s + toNumber(i.amountPaid), 0);
    const opening =
      c.balanceType === "DEBIT"
        ? toNumber(c.openingBalance)
        : -toNumber(c.openingBalance);
    const outstandingBalance =
      opening + c.invoices.reduce((s, i) => s + toNumber(i.balanceDue), 0);

    return {
      id: c.id,
      customerCode: c.customerCode,
      name: c.name,
      phone: c.phone,
      email: c.email,
      city: c.city,
      gstin: c.gstin,
      totalBilled,
      totalPaid,
      outstandingBalance,
      invoiceCount: c._count.invoices,
      queryCount: c._count.convertedLeads,
    };
  });

  return (
    <CustomersClient
      initialCustomers={rows}
      basePath="/admin/customers"
      canCreate={hasPermission(user, "customers.create")}
    />
  );
}
