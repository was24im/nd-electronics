import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { LoginForm } from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

export default async function StaffLoginPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/staff/dashboard");
  }
  return <LoginForm portal="staff" />;
}
