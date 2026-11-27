import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireAuth } from "@/lib/auth";
import { toNumber } from "@/lib/utils";
import { AdminDashboardClient } from "@/components/dashboard/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await requireAuth("/admin/login");
  if (!hasPermission(user, "dashboard.view_admin")) {
    redirect("/staff/dashboard");
  }

  const now = new Date();
  const [
    leads,
    customerCount,
    staffList,
    invoices,
    payments,
    expenses,
    otherIncome,
    recentActivities,
    settings,
  ] = await Promise.all([
    prisma.lead.findMany({
      where: { deletedAt: null },
      select: { id: true, status: true, assignedToId: true, estimatedValue: true, createdAt: true },
    }),
    prisma.customer.count({ where: { deletedAt: null } }),
    prisma.user.findMany({
      where: { deletedAt: null },
      include: {
        role: { select: { name: true } },
        assignedLeads: { where: { deletedAt: null }, select: { status: true } },
        createdInvoices: {
          where: { deletedAt: null, docType: "TAX_INVOICE", status: { not: "CANCELLED" } },
          select: { grandTotal: true },
        },
        taskAssignments: { include: { task: { select: { status: true } } } },
      },
    }),
    prisma.invoice.findMany({
      where: { deletedAt: null, docType: "TAX_INVOICE", status: { not: "CANCELLED" } },
      include: { customer: { select: { name: true } } },
      orderBy: { invoiceDate: "desc" },
    }),
    prisma.payment.findMany({
      where: { status: "COMPLETED" },
      include: { customer: { select: { name: true } } },
      orderBy: { paymentDate: "desc" },
    }),
    prisma.expense.findMany({
      where: { deletedAt: null },
      include: { category: { select: { name: true, color: true } } },
      orderBy: { expenseDate: "desc" },
    }),
    prisma.otherIncome.findMany(),
    prisma.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
      include: { user: { select: { name: true } } },
    }),
    prisma.businessSetting.findUnique({ where: { id: "default" } }),
  ]);

  const leadStats = {
    total: leads.length,
    new: leads.filter((l) => l.status === "NEW").length,
    pending: leads.filter((l) =>
      ["PENDING", "CONTACTED", "FOLLOW_UP_REQUIRED", "QUOTATION_SENT"].includes(l.status)
    ).length,
    inProgress: leads.filter((l) => l.status === "IN_PROGRESS").length,
    completed: leads.filter((l) => ["CONVERTED", "COMPLETED"].includes(l.status)).length,
    lost: leads.filter((l) => l.status === "LOST").length,
  };

  const monthlyMap = new Map<
    string,
    { month: string; invoiced: number; collected: number; expenses: number }
  >();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    monthlyMap.set(key, { month: label, invoiced: 0, collected: 0, expenses: 0 });
  }
  for (const inv of invoices) {
    const d = new Date(inv.invoiceDate);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const bucket = monthlyMap.get(key);
    if (bucket) bucket.invoiced += toNumber(inv.grandTotal);
  }
  for (const pay of payments) {
    const d = new Date(pay.paymentDate);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const bucket = monthlyMap.get(key);
    if (bucket) bucket.collected += toNumber(pay.amount);
  }
  for (const exp of expenses) {
    const d = new Date(exp.expenseDate);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const bucket = monthlyMap.get(key);
    if (bucket) bucket.expenses += toNumber(exp.totalAmount);
  }

  const methodMap = new Map<string, number>();
  for (const p of payments) {
    methodMap.set(p.method, (methodMap.get(p.method) || 0) + toNumber(p.amount));
  }
  const expCatMap = new Map<string, number>();
  for (const e of expenses) {
    const name = e.category?.name || "Other";
    expCatMap.set(name, (expCatMap.get(name) || 0) + toNumber(e.totalAmount));
  }

  const totalRevenue =
    invoices.reduce((s, i) => s + toNumber(i.grandTotal), 0) +
    otherIncome.reduce((s, i) => s + toNumber(i.amount), 0);
  const collectedPayments = payments.reduce((s, p) => s + toNumber(p.amount), 0);
  const pendingPayments = invoices.reduce((s, i) => s + toNumber(i.balanceDue), 0);
  const totalExpenses = expenses.reduce((s, e) => s + toNumber(e.totalAmount), 0);

  const initialStats = {
    kpis: {
      leads: leadStats,
      customerCount,
      staffCount: staffList.length,
      invoices: {
        total: invoices.length,
        paid: invoices.filter((i) => i.status === "PAID").length,
        unpaid: invoices.filter((i) =>
          ["SENT", "PARTIALLY_PAID", "DRAFT"].includes(i.status)
        ).length,
        overdue: invoices.filter(
          (i) => i.status === "OVERDUE" || (toNumber(i.balanceDue) > 0 && i.dueDate < now)
        ).length,
      },
      totalRevenue,
      collectedPayments,
      pendingPayments,
      totalExpenses,
      netProfit: totalRevenue - totalExpenses,
    },
    charts: {
      monthlySeries: Array.from(monthlyMap.values()),
      leadFunnel: [
        { stage: "New", count: leadStats.new },
        { stage: "Pending", count: leadStats.pending },
        { stage: "In Progress", count: leadStats.inProgress },
        { stage: "Converted", count: leadStats.completed },
        { stage: "Lost", count: leadStats.lost },
      ],
      paymentMethods: Array.from(methodMap.entries()).map(([method, amount]) => ({
        method,
        amount,
      })),
      expenseCategories: Array.from(expCatMap.entries()).map(([category, amount]) => ({
        category,
        amount,
      })),
    },
    recentTransactions: JSON.parse(JSON.stringify(payments.slice(0, 8))),
    recentActivities: JSON.parse(JSON.stringify(recentActivities)),
    staffPerformance: staffList.map((s) => ({
      id: s.id,
      name: s.name,
      role: s.role.name,
      totalLeads: s.assignedLeads.length,
      convertedLeads: s.assignedLeads.filter((l) =>
        ["CONVERTED", "COMPLETED"].includes(l.status)
      ).length,
      completedTasks: s.taskAssignments.filter((t) => t.task.status === "COMPLETED")
        .length,
      billedAmount: s.createdInvoices.reduce((sum, i) => sum + toNumber(i.grandTotal), 0),
    })),
  };

  return (
    <AdminDashboardClient
      initialStats={initialStats}
      initialWidgets={(settings?.dashboardWidgets as Record<string, boolean>) || {}}
    />
  );
}
