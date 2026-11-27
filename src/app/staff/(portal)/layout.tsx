import { requireAuth } from "@/lib/auth";
import { PortalShell, type NavItem } from "@/components/portal/PortalShell";

const STAFF_NAV: NavItem[] = [
  { label: "My Dashboard", href: "/staff/dashboard", icon: "LayoutDashboard" },
  { label: "My Leads & Queries", href: "/staff/leads", icon: "Kanban" },
  { label: "My Tasks & Follow-ups", href: "/staff/tasks", icon: "CheckSquare" },
  { label: "Customers", href: "/staff/customers", icon: "Users", permission: "customers.view" },
  { label: "Billing & Quotes", href: "/staff/billing", icon: "FileText" },
  { label: "Approval Requests", href: "/staff/approvals", icon: "Shield" },
];

export default async function StaffPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth("/staff/login");

  return (
    <PortalShell user={user} portalTitle="Staff Workspace" navItems={STAFF_NAV}>
      {children}
    </PortalShell>
  );
}
