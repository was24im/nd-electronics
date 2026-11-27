import { redirect } from "next/navigation";
import { hasPermission, requireAuth } from "@/lib/auth";
import { BillingWorkspace } from "@/components/billing/BillingWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminBillingPage() {
  const user = await requireAuth("/admin/login");
  if (!hasPermission(user, "billing.view_all") && !hasPermission(user, "billing.view_own")) {
    redirect("/admin/dashboard");
  }

  return (
    <BillingWorkspace
      canRecordPayment={hasPermission(user, "billing.record_payment")}
      canDeleteInvoice={hasPermission(user, "billing.delete_invoice")}
    />
  );
}
