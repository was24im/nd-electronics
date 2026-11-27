"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Plus,
  Download,
  Search,
  Kanban,
  List,
  Phone,
  ArrowRight,
  UserPlus,
} from "lucide-react";
import { formatDate, formatINR } from "@/lib/utils";

export const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "FOLLOW_UP_REQUIRED",
  "PENDING",
  "IN_PROGRESS",
  "QUOTATION_SENT",
  "CONVERTED",
  "COMPLETED",
  "LOST",
] as const;

export interface LeadRecord {
  id: string;
  leadCode: string;
  customerName: string;
  phone: string;
  email: string | null;
  city: string | null;
  subject: string | null;
  queryDetails: string;
  productInterest: string | null;
  source: string;
  priority: string;
  status: string;
  followUpDate: string | null;
  estimatedValue: number | null;
  createdAt: string;
  assignedTo?: { id: string; name: string } | null;
  convertedCustomer?: { id: string; customerCode: string; name: string } | null;
}

const PRIORITY_BADGE: Record<string, "secondary" | "default" | "warning" | "destructive"> = {
  LOW: "secondary",
  MEDIUM: "default",
  HIGH: "warning",
  URGENT: "destructive",
};

export function CrmWorkspace({
  initialLeads,
  staffOptions,
  basePath,
  canAssign,
}: {
  initialLeads: LeadRecord[];
  staffOptions: Array<{ id: string; name: string }>;
  basePath: "/admin/crm" | "/staff/leads";
  canAssign: boolean;
}) {
  const [leads, setLeads] = useState<LeadRecord[]>(initialLeads);
  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState("CONTACTED");
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);

  // New lead modal
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    customerName: "",
    phone: "",
    email: "",
    city: "",
    subject: "",
    productInterest: "",
    queryDetails: "",
    source: "PHONE",
    priority: "MEDIUM",
    followUpDate: "",
    estimatedValue: "",
    assignedToId: staffOptions[0]?.id || "",
  });

  const filtered = leads.filter((l) => {
    const matchStatus = !statusFilter || l.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      l.leadCode.toLowerCase().includes(q) ||
      l.customerName.toLowerCase().includes(q) ||
      l.phone.toLowerCase().includes(q) ||
      (l.subject || "").toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  async function handleStatusChange(leadId: string, nextStatus: string) {
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, status: nextStatus } : l))
    );
    const res = await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      toast.success(`Lead moved to ${nextStatus.replaceAll("_", " ")}`);
    } else {
      toast.error("Failed to update lead status");
    }
  }

  async function handleCreateLead(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        estimatedValue: form.estimatedValue ? Number(form.estimatedValue) : null,
        followUpDate: form.followUpDate || null,
        assignedToId: form.assignedToId || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Could not create lead");
      return;
    }
    setLeads((prev) => [data.lead, ...prev]);
    if (data.duplicateWarning) {
      toast.warning(data.duplicateWarning);
    } else {
      toast.success(`Lead ${data.lead.leadCode} created`);
    }
    setCreateOpen(false);
    setForm({
      customerName: "",
      phone: "",
      email: "",
      city: "",
      subject: "",
      productInterest: "",
      queryDetails: "",
      source: "PHONE",
      priority: "MEDIUM",
      followUpDate: "",
      estimatedValue: "",
      assignedToId: staffOptions[0]?.id || "",
    });
  }

  async function handleBulkUpdate() {
    if (selectedIds.length === 0) return;
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bulkAction: "status",
        ids: selectedIds,
        status: bulkStatus,
      }),
    });
    if (res.ok) {
      setLeads((prev) =>
        prev.map((l) =>
          selectedIds.includes(l.id) ? { ...l, status: bulkStatus } : l
        )
      );
      setSelectedIds([]);
      toast.success(`Updated ${selectedIds.length} leads`);
    }
  }

  async function convertLead(leadId: string) {
    const res = await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ convertToCustomer: true }),
    });
    const data = await res.json();
    if (res.ok) {
      setLeads((prev) =>
        prev.map((l) =>
          l.id === leadId
            ? { ...l, status: "CONVERTED", convertedCustomer: data.customer }
            : l
        )
      );
      toast.success(
        data.createdNew
          ? `Converted to customer ${data.customer.customerCode}`
          : `Linked to existing customer ${data.customer.customerCode}`
      );
    } else {
      toast.error(data.error || "Conversion failed");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            CRM — Leads &amp; Query Pipeline
          </h1>
          <p className="text-sm text-slate-500">
            Drag cards across stages or manage leads in table view with timeline &amp; conversion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === "kanban" ? "bg-slate-900 text-white" : "text-slate-600"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" /> Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === "table" ? "bg-slate-900 text-white" : "text-slate-600"
              }`}
            >
              <List className="h-3.5 w-3.5" /> Table
            </button>
          </div>

          <Button variant="outline" asChild>
            <a href="/api/leads?format=csv" download="nd-electronics-leads.csv">
              <Download className="h-4 w-4" /> Export CSV
            </a>
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> New Lead
          </Button>
        </div>
      </div>

      {/* Filters + Bulk Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search ID, name, phone..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <NativeSelect
            className="w-48"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            {LEAD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st.replaceAll("_", " ")}
              </option>
            ))}
          </NativeSelect>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-600">
              {selectedIds.length} selected:
            </span>
            <NativeSelect
              className="w-40 h-8 text-xs"
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
            >
              {LEAD_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.replaceAll("_", " ")}
                </option>
              ))}
            </NativeSelect>
            <Button size="sm" onClick={handleBulkUpdate}>
              Apply Bulk Status
            </Button>
          </div>
        )}
      </div>

      {/* KANBAN BOARD */}
      {viewMode === "kanban" ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {LEAD_STATUSES.map((status) => {
            const colLeads = filtered.filter((l) => l.status === status);
            return (
              <div
                key={status}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedLeadId) {
                    handleStatusChange(draggedLeadId, status);
                    setDraggedLeadId(null);
                  }
                }}
                className="w-72 shrink-0 rounded-xl border border-slate-200 bg-slate-100/80 p-3 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    {status.replaceAll("_", " ")}
                  </span>
                  <Badge variant="secondary">{colLeads.length}</Badge>
                </div>

                <div className="space-y-2.5 min-h-[120px]">
                  {colLeads.map((lead) => (
                    <div
                      key={lead.id}
                      draggable
                      onDragStart={() => setDraggedLeadId(lead.id)}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs cursor-grab active:cursor-grabbing hover:border-blue-400 transition-colors space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-semibold text-blue-600">
                          {lead.leadCode}
                        </span>
                        <Badge variant={PRIORITY_BADGE[lead.priority] || "default"}>
                          {lead.priority}
                        </Badge>
                      </div>
                      <div>
                        <Link
                          href={`${basePath}/${lead.id}`}
                          className="font-semibold text-sm text-slate-900 hover:text-blue-600"
                        >
                          {lead.customerName}
                        </Link>
                        <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <Phone className="h-3 w-3" /> {lead.phone}
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {lead.subject || lead.queryDetails}
                      </p>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                        <span>{lead.assignedTo?.name || "Unassigned"}</span>
                        {lead.estimatedValue && (
                          <span className="font-semibold text-slate-800">
                            {formatINR(lead.estimatedValue)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">
                  <input
                    type="checkbox"
                    checked={
                      filtered.length > 0 && selectedIds.length === filtered.length
                    }
                    onChange={(e) =>
                      setSelectedIds(
                        e.target.checked ? filtered.map((l) => l.id) : []
                      )
                    }
                  />
                </TableHead>
                <TableHead>Lead ID</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Requirement</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Assigned</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Follow-up</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((lead) => (
                <TableRow key={lead.id}>
                  <TableCell>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(lead.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked
                            ? [...prev, lead.id]
                            : prev.filter((id) => id !== lead.id)
                        )
                      }
                    />
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold text-blue-600">
                    <Link href={`${basePath}/${lead.id}`} className="hover:underline">
                      {lead.leadCode}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-slate-900">{lead.customerName}</div>
                    <div className="text-xs text-slate-500">{lead.phone}</div>
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-xs">
                    {lead.subject || lead.queryDetails}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{lead.source}</Badge>
                  </TableCell>
                  <TableCell className="text-xs">
                    {lead.assignedTo?.name || "Unassigned"}
                  </TableCell>
                  <TableCell>
                    <NativeSelect
                      className="h-8 text-xs w-40"
                      value={lead.status}
                      onChange={(e) => handleStatusChange(lead.id, e.target.value)}
                    >
                      {LEAD_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st.replaceAll("_", " ")}
                        </option>
                      ))}
                    </NativeSelect>
                  </TableCell>
                  <TableCell className="text-xs">
                    {formatDate(lead.followUpDate)}
                  </TableCell>
                  <TableCell className="text-right space-x-1">
                    {!lead.convertedCustomer && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => convertLead(lead.id)}
                        title="Convert to Customer"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" asChild>
                      <Link href={`${basePath}/${lead.id}`}>
                        Details <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Create Lead Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Create New CRM Lead / Query</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateLead} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Customer Name *</Label>
                <Input
                  required
                  value={form.customerName}
                  onChange={(e) =>
                    setForm({ ...form, customerName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Phone *</Label>
                <Input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>City</Label>
                <Input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Lead Source</Label>
                <NativeSelect
                  value={form.source}
                  onChange={(e) => setForm({ ...form, source: e.target.value })}
                >
                  <option value="PHONE">Phone Call</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="WALK_IN">Walk-In</option>
                  <option value="WEBSITE">Website</option>
                  <option value="REFERRAL">Referral</option>
                  <option value="MANUAL">Manual</option>
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Priority</Label>
                <NativeSelect
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Follow-up Date</Label>
                <Input
                  type="date"
                  value={form.followUpDate}
                  onChange={(e) =>
                    setForm({ ...form, followUpDate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Estimated Value (₹)</Label>
                <Input
                  type="number"
                  value={form.estimatedValue}
                  onChange={(e) =>
                    setForm({ ...form, estimatedValue: e.target.value })
                  }
                />
              </div>
            </div>

            {canAssign && (
              <div className="space-y-1">
                <Label>Assign To Staff</Label>
                <NativeSelect
                  value={form.assignedToId}
                  onChange={(e) =>
                    setForm({ ...form, assignedToId: e.target.value })
                  }
                >
                  <option value="">Unassigned</option>
                  {staffOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            )}

            <div className="space-y-1">
              <Label>Subject / Product Interest</Label>
              <Input
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <Label>Query Details *</Label>
              <Textarea
                required
                rows={3}
                value={form.queryDetails}
                onChange={(e) =>
                  setForm({ ...form, queryDetails: e.target.value })
                }
              />
            </div>

            <DialogFooter>
              <Button type="submit">Create Lead</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
