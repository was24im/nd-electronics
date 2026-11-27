import { redirect } from "next/navigation";
import { hasPermission, requireAuth } from "@/lib/auth";
import { BillingWorkspace } from "@/components/billing/BillingWorkspace";

export const dynamic = "force-dynamic";

export default async function StaffBillingPage() {
  const user = await requireAuth("/staff/login");
  if (
    !hasPermission(user, "billing.view_own") &&
    !hasPermission(user, "billing.view_all") &&
    !hasPermission(user, "billing.create_quotation")
  ) {
    redirect("/staff/dashboard");
  }

  return (
    <BillingWorkspace
      canRecordPayment={hasPermission(user, "billing.record_payment")}
      canDeleteInvoice={hasPermission(user, "billing.delete_invoice")}
    />
  );
}
