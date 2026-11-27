import { redirect } from "next/navigation";
import { hasPermission, requireAuth } from "@/lib/auth";
import { AccountingWorkspace } from "@/components/accounting/AccountingWorkspace";

export const dynamic = "force-dynamic";

export default async function AdminAccountingPage() {
  const user = await requireAuth("/admin/login");
  if (!hasPermission(user, "accounting.view")) {
    redirect("/admin/dashboard");
  }

  return <AccountingWorkspace />;
}
