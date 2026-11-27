import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { LoginForm } from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const user = await getSessionUser();
  if (
    user &&
    (user.isSuperAdmin ||
      ["super-admin", "manager", "accountant"].includes(user.roleSlug))
  ) {
    redirect("/admin/dashboard");
  }
  return <LoginForm portal="admin" />;
}
