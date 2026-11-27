import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAuth, hasPermission } from "@/lib/auth";
import { formatDate, formatDateTime, formatINR, toNumber } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Briefcase,
  Clock,
  CheckCircle2,
  FileText,
  ArrowRight,
  Plus,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function StaffDashboardPage() {
  const user = await requireAuth("/staff/login");
  const canViewAllLeads = hasPermission(user, "leads.view_all");
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const [leads, tasks, invoices, activities] = await Promise.all([
    prisma.lead.findMany({
      where: {
        deletedAt: null,
        ...(!canViewAllLeads ? { assignedToId: user.id } : {}),
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.task.findMany({
      where: {
        deletedAt: null,
        assignments: { some: { userId: user.id } },
      },
      orderBy: { dueDate: "asc" },
    }),
    prisma.invoice.findMany({
      where: { deletedAt: null, createdById: user.id },
      include: { customer: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.activityLog.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  const newQueries = leads.filter((l) => l.status === "NEW");
  const pendingQueries = leads.filter((l) =>
    ["PENDING", "CONTACTED", "FOLLOW_UP_REQUIRED", "QUOTATION_SENT"].includes(l.status)
  );
  const inProgress = leads.filter((l) => l.status === "IN_PROGRESS");
  const completed = leads.filter((l) =>
    ["CONVERTED", "COMPLETED"].includes(l.status)
  );
  const followUpsDueToday = leads.filter(
    (l) =>
      l.followUpDate &&
      l.followUpDate <= todayEnd &&
      !["CONVERTED", "COMPLETED", "LOST"].includes(l.status)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome, {user.name}
          </h1>
          <p className="text-sm text-slate-500">
            {user.roleName} {user.employeeCode ? `• ${user.employeeCode}` : ""} — Your assigned queries, follow-ups, and authorized billing.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/staff/leads">
              <Plus className="h-4 w-4" /> Manage Queries
            </Link>
          </Button>
          <Button asChild>
            <Link href="/staff/billing">
              <FileText className="h-4 w-4" /> Quotes &amp; Billing
            </Link>
          </Button>
        </div>
      </div>

      {/* Staff KPI Cards */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Assigned Leads</span>
              <Briefcase className="h-4 w-4 text-blue-600" />
            </div>
            <div className="text-2xl font-bold mt-1">{leads.length}</div>
            <div className="text-xs text-blue-600 mt-0.5">{newQueries.length} new</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Pending Queries</span>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <div className="text-2xl font-bold mt-1 text-amber-600">
              {pendingQueries.length}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {inProgress.length} in progress
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Follow-ups Due</span>
              <Clock className="h-4 w-4 text-red-600" />
            </div>
            <div className="text-2xl font-bold mt-1 text-red-600">
              {followUpsDueToday.length}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Due today/overdue</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Completed Work</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold mt-1 text-emerald-600">
              {completed.length}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {tasks.filter((t) => t.status === "COMPLETED").length} tasks done
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>My Invoices</span>
              <FileText className="h-4 w-4 text-violet-600" />
            </div>
            <div className="text-2xl font-bold mt-1">{invoices.length}</div>
            <div className="text-xs text-slate-500 mt-0.5">
              {formatINR(invoices.reduce((s, i) => s + toNumber(i.grandTotal), 0))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Assigned Leads & Tasks */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Priority Follow-Ups &amp; Leads</CardTitle>
            <Link
              href="/staff/leads"
              className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              Open Pipeline <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {leads.slice(0, 6).map((l) => (
              <Link
                key={l.id}
                href={`/staff/leads/${l.id}`}
                className="flex items-center justify-between rounded-lg border p-3 hover:bg-slate-50 transition-colors text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    <span className="font-mono text-blue-600 mr-1.5">{l.leadCode}</span>
                    {l.customerName}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {l.subject || l.queryDetails}
                  </div>
                </div>
                <Badge>{l.status.replaceAll("_", " ")}</Badge>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">My Active Tasks</CardTitle>
            <Link
              href="/staff/tasks"
              className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {tasks.slice(0, 6).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-lg border p-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900">{t.title}</div>
                  <div className="text-slate-500">Due: {formatDate(t.dueDate)}</div>
                </div>
                <Badge variant={t.status === "COMPLETED" ? "success" : "warning"}>
                  {t.status.replaceAll("_", " ")}
                </Badge>
              </div>
            ))}
            {tasks.length === 0 && (
              <p className="text-xs text-slate-500">No tasks assigned yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Invoices & Activities */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">My Recent Invoices</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {invoices.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between rounded-lg border p-3 text-xs"
              >
                <div>
                  <div className="font-mono font-bold text-blue-600">
                    {inv.invoiceNumber}
                  </div>
                  <div className="text-slate-500">{inv.customer.name}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold">{formatINR(inv.grandTotal)}</div>
                  <Badge variant={inv.status === "PAID" ? "success" : "warning"}>
                    {inv.status}
                  </Badge>
                </div>
              </div>
            ))}
            {invoices.length === 0 && (
              <p className="text-xs text-slate-500">No invoices generated yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">My Recent Activities</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {activities.map((a) => (
              <div key={a.id} className="border-b pb-2 text-xs">
                <div className="font-medium text-slate-800">{a.summary}</div>
                <div className="text-[10px] text-slate-400">
                  {formatDateTime(a.createdAt)}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
