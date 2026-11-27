import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiAuth } from "@/lib/auth";

export async function GET(request: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const user = auth.user;
  const canViewAllLeads = hasPermission(user, "leads.view_all");
  const canViewCustomers = hasPermission(user, "customers.view");
  const canViewAllInvoices = hasPermission(user, "billing.view_all");
  const canViewStaff = hasPermission(user, "staff.view");

  const [leads, customers, invoices, staff] = await Promise.all([
    prisma.lead.findMany({
      where: {
        deletedAt: null,
        ...(!canViewAllLeads ? { assignedToId: user.id } : {}),
        OR: [
          { leadCode: { contains: q, mode: "insensitive" } },
          { customerName: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
          { subject: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 5,
      select: { id: true, leadCode: true, customerName: true, status: true },
    }),
    canViewCustomers
      ? prisma.customer.findMany({
          where: {
            deletedAt: null,
            OR: [
              { customerCode: { contains: q, mode: "insensitive" } },
              { name: { contains: q, mode: "insensitive" } },
              { phone: { contains: q, mode: "insensitive" } },
              { gstin: { contains: q, mode: "insensitive" } },
            ],
          },
          take: 5,
          select: { id: true, customerCode: true, name: true, phone: true },
        })
      : Promise.resolve([]),
    prisma.invoice.findMany({
      where: {
        deletedAt: null,
        ...(!canViewAllInvoices ? { createdById: user.id } : {}),
        OR: [
          { invoiceNumber: { contains: q, mode: "insensitive" } },
          { customer: { name: { contains: q, mode: "insensitive" } } },
        ],
      },
      take: 5,
      select: {
        id: true,
        invoiceNumber: true,
        status: true,
        grandTotal: true,
        customer: { select: { name: true } },
      },
    }),
    canViewStaff
      ? prisma.user.findMany({
          where: {
            deletedAt: null,
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          },
          take: 4,
          select: { id: true, name: true, email: true, role: { select: { name: true } } },
        })
      : Promise.resolve([]),
  ]);

  const basePrefix =
    user.isSuperAdmin ||
    ["super-admin", "manager", "accountant"].includes(user.roleSlug)
      ? "/admin"
      : "/staff";

  const results = [
    ...leads.map((l) => ({
      type: "Lead",
      id: l.id,
      title: `${l.leadCode} — ${l.customerName}`,
      subtitle: l.status,
      href: `${basePrefix}/${basePrefix === "/admin" ? "crm" : "leads"}?leadId=${l.id}`,
    })),
    ...customers.map((c) => ({
      type: "Customer",
      id: c.id,
      title: `${c.customerCode} — ${c.name}`,
      subtitle: c.phone,
      href: `${basePrefix}/customers/${c.id}`,
    })),
    ...invoices.map((i) => ({
      type: "Invoice",
      id: i.id,
      title: `${i.invoiceNumber} — ${i.customer.name}`,
      subtitle: `₹${Number(i.grandTotal).toLocaleString("en-IN")} (${i.status})`,
      href: `${basePrefix}/billing?invoiceId=${i.id}`,
    })),
    ...staff.map((s) => ({
      type: "Staff",
      id: s.id,
      title: s.name,
      subtitle: `${s.role.name} • ${s.email}`,
      href: `/admin/staff`,
    })),
  ];

  return NextResponse.json({ results });
}
