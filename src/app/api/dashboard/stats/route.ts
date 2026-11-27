import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/auth";
import { toNumber } from "@/lib/utils";

function getDateRange(range: string, from?: string | null, to?: string | null) {
  const now = new Date();
  let start: Date | undefined;
  let end: Date | undefined = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (range === "today") {
    start = new Date(now);
    start.setHours(0, 0, 0, 0);
  } else if (range === "week") {
    start = new Date(now);
    start.setDate(now.getDate() - 7);
    start.setHours(0, 0, 0, 0);
  } else if (range === "month") {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (range === "year") {
    start = new Date(now.getFullYear(), 0, 1);
  } else if (range === "custom" && from) {
    start = new Date(from);
    if (to) {
      end = new Date(to);
      end.setHours(23, 59, 59, 999);
    }
  }
  return { start, end };
}

export async function GET(request: Request) {
  const auth = await requireApiPermission("dashboard.view_admin");
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const range = searchParams.get("range") || "all";
  const { start, end } = getDateRange(
    range,
    searchParams.get("from"),
    searchParams.get("to")
  );

  const dateFilter = start ? { gte: start, lte: end } : undefined;

  const [
    leads,
    customerCount,
    staffList,
    invoices,
    payments,
    expenses,
    otherIncome,
    recentActivities,
  ] = await Promise.all([
    prisma.lead.findMany({
      where: { deletedAt: null, ...(dateFilter ? { createdAt: dateFilter } : {}) },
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
        taskAssignments: {
          include: { task: { select: { status: true } } },
        },
      },
    }),
    prisma.invoice.findMany({
      where: {
        deletedAt: null,
        docType: "TAX_INVOICE",
        status: { not: "CANCELLED" },
        ...(dateFilter ? { invoiceDate: dateFilter } : {}),
      },
      include: { customer: { select: { name: true } } },
      orderBy: { invoiceDate: "desc" },
    }),
    prisma.payment.findMany({
      where: {
        status: "COMPLETED",
        ...(dateFilter ? { paymentDate: dateFilter } : {}),
      },
      include: { customer: { select: { name: true } } },
      orderBy: { paymentDate: "desc" },
    }),
    prisma.expense.findMany({
      where: {
        deletedAt: null,
        ...(dateFilter ? { expenseDate: dateFilter } : {}),
      },
      include: { category: { select: { name: true, color: true } } },
      orderBy: { expenseDate: "desc" },
    }),
    prisma.otherIncome.findMany({
      where: dateFilter ? { incomeDate: dateFilter } : undefined,
    }),
    prisma.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
      include: { user: { select: { name: true } } },
    }),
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

  const now = new Date();
  const invoiceStats = {
    total: invoices.length,
    paid: invoices.filter((i) => i.status === "PAID").length,
    unpaid: invoices.filter((i) =>
      ["SENT", "PARTIALLY_PAID", "DRAFT"].includes(i.status)
    ).length,
    overdue: invoices.filter(
      (i) => i.status === "OVERDUE" || (toNumber(i.balanceDue) > 0 && i.dueDate < now)
    ).length,
  };

  const invoicedRevenue = invoices.reduce((s, i) => s + toNumber(i.grandTotal), 0);
  const miscIncome = otherIncome.reduce((s, i) => s + toNumber(i.amount), 0);
  const totalRevenue = invoicedRevenue + miscIncome;
  const collectedPayments = payments.reduce((s, p) => s + toNumber(p.amount), 0);
  const pendingPayments = invoices.reduce((s, i) => s + toNumber(i.balanceDue), 0);
  const totalExpenses = expenses.reduce((s, e) => s + toNumber(e.totalAmount), 0);
  const netProfit = totalRevenue - totalExpenses;

  // Monthly series (last 6 months)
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

  // Payment method breakdown
  const methodMap = new Map<string, number>();
  for (const p of payments) {
    methodMap.set(p.method, (methodMap.get(p.method) || 0) + toNumber(p.amount));
  }

  // Expense category breakdown
  const expCatMap = new Map<string, number>();
  for (const e of expenses) {
    const name = e.category?.name || "Other";
    expCatMap.set(name, (expCatMap.get(name) || 0) + toNumber(e.totalAmount));
  }

  const staffPerformance = staffList.map((s) => ({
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
  }));

  return NextResponse.json({
    kpis: {
      leads: leadStats,
      customerCount,
      staffCount: staffList.length,
      invoices: invoiceStats,
      totalRevenue,
      collectedPayments,
      pendingPayments,
      totalExpenses,
      netProfit,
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
    recentTransactions: payments.slice(0, 8),
    recentActivities,
    staffPerformance,
  });
}
