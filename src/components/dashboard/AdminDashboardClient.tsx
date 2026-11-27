"use client";

import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  TrendingUp,
  Users,
  FileText,
  IndianRupee,
  AlertCircle,
  UserCheck,
  Briefcase,
  SlidersHorizontal,
} from "lucide-react";
import { formatDateTime, formatINR } from "@/lib/utils";
import { toast } from "sonner";

interface DashboardStats {
  kpis: {
    leads: {
      total: number;
      new: number;
      pending: number;
      inProgress: number;
      completed: number;
      lost: number;
    };
    customerCount: number;
    staffCount: number;
    invoices: { total: number; paid: number; unpaid: number; overdue: number };
    totalRevenue: number;
    collectedPayments: number;
    pendingPayments: number;
    totalExpenses: number;
    netProfit: number;
  };
  charts: {
    monthlySeries: Array<{
      month: string;
      invoiced: number;
      collected: number;
      expenses: number;
    }>;
    leadFunnel: Array<{ stage: string; count: number }>;
    paymentMethods: Array<{ method: string; amount: number }>;
    expenseCategories: Array<{ category: string; amount: number }>;
  };
  recentTransactions: Array<{
    id: string;
    receiptNumber: string;
    amount: number;
    method: string;
    paymentDate: string;
    customer: { name: string };
  }>;
  recentActivities: Array<{
    id: string;
    action: string;
    module: string;
    summary: string;
    createdAt: string;
    user?: { name: string } | null;
  }>;
  staffPerformance: Array<{
    id: string;
    name: string;
    role: string;
    totalLeads: number;
    convertedLeads: number;
    completedTasks: number;
    billedAmount: number;
  }>;
}

const COLORS = ["#2563eb", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444"];

export function AdminDashboardClient({
  initialStats,
  initialWidgets,
}: {
  initialStats: DashboardStats;
  initialWidgets: Record<string, boolean>;
}) {
  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [range, setRange] = useState("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [loading, setLoading] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [widgets, setWidgets] = useState({
    showRevenueChart: initialWidgets.showRevenueChart ?? true,
    showLeadFunnel: initialWidgets.showLeadFunnel ?? true,
    showExpenseBreakdown: initialWidgets.showExpenseBreakdown ?? true,
    showStaffLeaderboard: initialWidgets.showStaffLeaderboard ?? true,
  });

  async function fetchRange(nextRange: string, from?: string, to?: string) {
    setRange(nextRange);
    setLoading(true);
    try {
      const qs = new URLSearchParams({ range: nextRange });
      if (from) qs.set("from", from);
      if (to) qs.set("to", to);
      const res = await fetch(`/api/dashboard/stats?${qs.toString()}`);
      if (res.ok) {
        setStats(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }

  async function saveWidgetPrefs(next: typeof widgets) {
    setWidgets(next);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section: "widgets", dashboardWidgets: next }),
    });
    if (res.ok) toast.success("Dashboard layout saved");
  }

  useEffect(() => {
    // keep fresh
  }, []);

  const { kpis } = stats;

  return (
    <div className="space-y-6">
      {/* Header + Date Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Executive Business Overview
          </h1>
          <p className="text-sm text-slate-500">
            Real-time CRM, billing, cash collection, and accrual P&amp;L across ND Electronics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all", label: "All Time" },
            { id: "today", label: "Today" },
            { id: "week", label: "This Week" },
            { id: "month", label: "This Month" },
            { id: "year", label: "This Year" },
          ].map((btn) => (
            <Button
              key={btn.id}
              size="sm"
              variant={range === btn.id ? "default" : "outline"}
              onClick={() => fetchRange(btn.id)}
              disabled={loading}
            >
              {btn.label}
            </Button>
          ))}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setCustomizeOpen((o) => !o)}
          >
            <SlidersHorizontal className="h-4 w-4" /> Widgets
          </Button>
        </div>
      </div>

      {/* Custom Date Range + Widget Customizer */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Custom Range:</span>
          <Input
            type="date"
            className="w-40 h-8 text-xs"
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
          />
          <span className="text-xs text-slate-400">to</span>
          <Input
            type="date"
            className="w-40 h-8 text-xs"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
          />
          <Button
            size="sm"
            variant="secondary"
            onClick={() => customFrom && fetchRange("custom", customFrom, customTo)}
          >
            Apply
          </Button>
        </div>

        {customizeOpen && (
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <Switch
                checked={widgets.showRevenueChart}
                onCheckedChange={(v) =>
                  saveWidgetPrefs({ ...widgets, showRevenueChart: v })
                }
              />
              <Label>Revenue &amp; Expenses</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={widgets.showLeadFunnel}
                onCheckedChange={(v) =>
                  saveWidgetPrefs({ ...widgets, showLeadFunnel: v })
                }
              />
              <Label>Lead Funnel</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={widgets.showExpenseBreakdown}
                onCheckedChange={(v) =>
                  saveWidgetPrefs({ ...widgets, showExpenseBreakdown: v })
                }
              />
              <Label>Payment &amp; Expense Breakdown</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={widgets.showStaffLeaderboard}
                onCheckedChange={(v) =>
                  saveWidgetPrefs({ ...widgets, showStaffLeaderboard: v })
                }
              />
              <Label>Staff Performance</Label>
            </div>
          </div>
        )}
      </div>

      {/* Primary Financial KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Total Invoiced Revenue
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {formatINR(kpis.totalRevenue)}
              </p>
              <p className="mt-1 text-xs text-emerald-600 font-medium">
                Collected: {formatINR(kpis.collectedPayments)}
              </p>
            </div>
            <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600">
              <IndianRupee className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Net Profit (Accrual P&amp;L)
              </p>
              <p
                className={`mt-1 text-2xl font-bold ${
                  kpis.netProfit >= 0 ? "text-emerald-600" : "text-red-600"
                }`}
              >
                {formatINR(kpis.netProfit)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Expenses: {formatINR(kpis.totalExpenses)}
              </p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-600">
              <TrendingUp className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Pending Receivables
              </p>
              <p className="mt-1 text-2xl font-bold text-amber-600">
                {formatINR(kpis.pendingPayments)}
              </p>
              <p className="mt-1 text-xs text-red-600 font-medium">
                Overdue Invoices: {kpis.invoices.overdue}
              </p>
            </div>
            <div className="rounded-lg bg-amber-50 p-2.5 text-amber-600">
              <AlertCircle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Total Leads &amp; Queries
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {kpis.leads.total}
              </p>
              <p className="mt-1 text-xs text-blue-600 font-medium">
                New: {kpis.leads.new} • Converted: {kpis.leads.completed}
              </p>
            </div>
            <div className="rounded-lg bg-violet-50 p-2.5 text-violet-600">
              <Briefcase className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Operational KPI Strip */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 lg:grid-cols-8">
        {[
          { label: "New Leads", value: kpis.leads.new, tone: "text-blue-600" },
          { label: "Pending Leads", value: kpis.leads.pending, tone: "text-amber-600" },
          { label: "In Progress", value: kpis.leads.inProgress, tone: "text-violet-600" },
          { label: "Completed", value: kpis.leads.completed, tone: "text-emerald-600" },
          { label: "Lost Leads", value: kpis.leads.lost, tone: "text-red-600" },
          { label: "Customers", value: kpis.customerCount, tone: "text-slate-900" },
          { label: "Staff Team", value: kpis.staffCount, tone: "text-slate-900" },
          {
            label: "Paid / Total Inv",
            value: `${kpis.invoices.paid}/${kpis.invoices.total}`,
            tone: "text-slate-900",
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white p-3.5 text-center"
          >
            <div className={`text-lg font-bold ${item.tone}`}>{item.value}</div>
            <div className="text-[11px] font-medium text-slate-500 mt-0.5">
              {item.label}
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-6 lg:grid-cols-12">
        {widgets.showRevenueChart && (
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle className="text-base">
                Monthly Revenue, Collections &amp; Expenses
              </CardTitle>
              <CardDescription>
                Distinguishing invoiced sales vs cash collected vs operating expenses.
              </CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.charts.monthlySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="invoiced" name="Invoiced (₹)" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="collected" name="Collected (₹)" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses (₹)" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {widgets.showLeadFunnel && (
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-base">Lead Conversion Funnel</CardTitle>
              <CardDescription>Pipeline distribution across stages.</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.charts.leadFunnel}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="stage" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="count"
                    name="Leads"
                    stroke="#2563eb"
                    fill="#93c5fd"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Charts Row 2: Payment Methods & Expense Categories */}
      {widgets.showExpenseBreakdown && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payment Collection by Method</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              {stats.charts.paymentMethods.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">
                  No payments in selected period.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.charts.paymentMethods}
                      dataKey="amount"
                      nameKey="method"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label
                    >
                      {stats.charts.paymentMethods.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Expenses by Category</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              {stats.charts.expenseCategories.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">
                  No expenses in selected period.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.charts.expenseCategories} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" fontSize={12} />
                    <YAxis dataKey="category" type="category" width={130} fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="amount" name="Amount (₹)" fill="#f59e0b" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Bottom Row: Staff Performance + Recent Transactions + Activity Log */}
      <div className="grid gap-6 lg:grid-cols-12">
        {widgets.showStaffLeaderboard && (
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-blue-600" /> Staff Performance
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {stats.staffPerformance.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{s.name}</div>
                    <div className="text-slate-500">
                      {s.role} • {s.totalLeads} leads ({s.convertedLeads} won) •{" "}
                      {s.completedTasks} tasks
                    </div>
                  </div>
                  <div className="font-bold text-slate-900">
                    {formatINR(s.billedAmount)}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4 text-emerald-600" /> Recent Payments
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {stats.recentTransactions.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900">{t.customer.name}</div>
                  <div className="text-slate-500">
                    {t.receiptNumber} • {t.method}
                  </div>
                </div>
                <div className="font-bold text-emerald-600">{formatINR(t.amount)}</div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-violet-600" /> Live Audit &amp; Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 max-h-72 overflow-y-auto">
            {stats.recentActivities.map((a) => (
              <div key={a.id} className="border-b border-slate-100 pb-2 text-xs">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-[10px]">
                    {a.module}
                  </Badge>
                  <span className="text-[10px] text-slate-400">
                    {formatDateTime(a.createdAt)}
                  </span>
                </div>
                <div className="mt-1 text-slate-800">{a.summary}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
