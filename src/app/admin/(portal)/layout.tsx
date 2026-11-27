import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { PortalShell, type NavItem } from "@/components/portal/PortalShell";

const ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/admin/dashboard", icon: "LayoutDashboard", permission: "dashboard.view_admin" },
  { label: "Website CMS", href: "/admin/cms", icon: "Globe", permission: "cms.view" },
  { label: "CRM & Leads", href: "/admin/crm", icon: "Kanban", permission: "leads.view_all" },
  { label: "Customers", href: "/admin/customers", icon: "Users", permission: "customers.view" },
  { label: "Billing & Invoices", href: "/admin/billing", icon: "FileText", permission: "billing.view_all" },
  { label: "Accounts & Ledger", href: "/admin/accounting", icon: "BookOpenCheck", permission: "accounting.view" },
  { label: "Tasks & Follow-ups", href: "/admin/tasks", icon: "CheckSquare", permission: "tasks.view_all" },
  { label: "WhatsApp Center", href: "/admin/whatsapp", icon: "MessageSquare", permission: "whatsapp.send" },
  { label: "Staff & RBAC", href: "/admin/staff", icon: "UserCog", permission: "staff.view" },
  { label: "Settings & Audit", href: "/admin/settings", icon: "Settings", permission: "settings.manage" },
];

export default async function AdminPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth("/admin/login");
  if (
    !user.isSuperAdmin &&
    !["super-admin", "manager", "accountant"].includes(user.roleSlug)
  ) {
    redirect("/staff/dashboard");
  }

  return (
    <PortalShell user={user} portalTitle="Admin & ERP Console" navItems={ADMIN_NAV}>
      {children}
    </PortalShell>
  );
}
