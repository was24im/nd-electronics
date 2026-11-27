"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import {
  ArrowLeft,
  Phone,
  Mail,
  UserPlus,
  Send,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { formatDate, formatDateTime, formatINR } from "@/lib/utils";
import { LEAD_STATUSES } from "@/components/crm/CrmWorkspace";

interface LeadDetail {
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
  internalNotes: string | null;
  assignedToId: string | null;
  assignedTo?: { id: string; name: string } | null;
  convertedCustomer?: { id: string; customerCode: string; name: string } | null;
  activities: Array<{
    id: string;
    type: string;
    title: string;
    description: string | null;
    createdAt: string;
    user?: { name: string } | null;
  }>;
}

export function LeadDetailView({
  leadId,
  backHref,
  customerBaseHref,
}: {
  leadId: string;
  backHref: string;
  customerBaseHref: string;
}) {
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [staff, setStaff] = useState<Array<{ id: string; name: string }>>([]);
  const [comment, setComment] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const [lRes, sRes] = await Promise.all([
        fetch(`/api/leads/${leadId}`),
        fetch("/api/staff"),
      ]);
      if (lRes.ok) {
        const d = await lRes.json();
        setLead(d.lead);
        setFollowUpDate(
          d.lead.followUpDate ? String(d.lead.followUpDate).slice(0, 10) : ""
        );
      }
      if (sRes.ok) {
        const sd = await sRes.json();
        setStaff(sd.staff || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadId]);

  async function updateLead(patch: Record<string, unknown>) {
    const res = await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      toast.success("Lead updated");
      await load();
    } else {
      const d = await res.json();
      toast.error(d.error || "Update failed");
    }
  }

  async function addComment(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    const res = await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ comment: comment.trim() }),
    });
    if (res.ok) {
      setComment("");
      toast.success("Note added to timeline");
      await load();
    }
  }

  async function convertToCustomer() {
    const res = await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ convertToCustomer: true }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success(`Customer ${d.customer.customerCode} linked!`);
      await load();
    } else {
      toast.error(d.error || "Failed to convert");
    }
  }

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Loading lead details...</div>;
  }
  if (!lead) {
    return <div className="p-8 text-sm text-red-600">Lead not found.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild>
            <Link href={backHref}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-blue-600">
                {lead.leadCode}
              </span>
              <Badge>{lead.status.replaceAll("_", " ")}</Badge>
              <Badge variant="outline">{lead.source}</Badge>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
              {lead.customerName}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {lead.convertedCustomer ? (
            <Button variant="outline" asChild>
              <Link href={`${customerBaseHref}/${lead.convertedCustomer.id}`}>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Customer:{" "}
                {lead.convertedCustomer.customerCode}
              </Link>
            </Button>
          ) : (
            <Button onClick={convertToCustomer}>
              <UserPlus className="h-4 w-4" /> Convert to Customer
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Query &amp; Contact Info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center gap-2 text-slate-700">
                <Phone className="h-4 w-4 text-blue-600" /> {lead.phone}
              </div>
              {lead.email && (
                <div className="flex items-center gap-2 text-slate-700">
                  <Mail className="h-4 w-4 text-blue-600" /> {lead.email}
                </div>
              )}
              <div>
                <span className="text-xs font-semibold text-slate-500">Product / Subject</span>
                <p className="font-medium text-slate-900">
                  {lead.productInterest || lead.subject || "—"}
                </p>
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-500">Description</span>
                <p className="text-slate-700 whitespace-pre-line">{lead.queryDetails}</p>
              </div>
              {lead.estimatedValue && (
                <div>
                  <span className="text-xs font-semibold text-slate-500">Estimated Value</span>
                  <p className="font-bold text-slate-900">
                    {formatINR(lead.estimatedValue)}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pipeline Controls &amp; Assignment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label>Status</Label>
                <NativeSelect
                  value={lead.status}
                  onChange={(e) => updateLead({ status: e.target.value })}
                >
                  {LEAD_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st.replaceAll("_", " ")}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              {staff.length > 0 && (
                <div className="space-y-1">
                  <Label>Assigned Staff</Label>
                  <NativeSelect
                    value={lead.assignedToId || ""}
                    onChange={(e) =>
                      updateLead({ assignedToId: e.target.value || null })
                    }
                  >
                    <option value="">Unassigned</option>
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              )}

              <div className="space-y-1">
                <Label>Follow-up Reminder Date (auto-creates task)</Label>
                <div className="flex gap-2">
                  <Input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                  />
                  <Button
                    variant="secondary"
                    onClick={() => updateLead({ followUpDate: followUpDate || null })}
                  >
                    Set
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Timeline & Internal Notes */}
        <div className="lg:col-span-7 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add Internal Note</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={addComment} className="space-y-3">
                <Textarea
                  rows={3}
                  placeholder="Log call outcome, site visit summary, or follow-up note..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
                <Button type="submit" size="sm">
                  <Send className="h-3.5 w-3.5" /> Post Note to Timeline
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600" /> Interaction Timeline
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {lead.activities.map((act) => (
                <div
                  key={act.id}
                  className="relative pl-5 border-l-2 border-blue-200 space-y-1"
                >
                  <div className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-blue-600" />
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">{act.title}</span>
                    <span className="text-slate-400">
                      {formatDateTime(act.createdAt)}
                    </span>
                  </div>
                  {act.description && (
                    <p className="text-xs text-slate-600">{act.description}</p>
                  )}
                  {act.user?.name && (
                    <div className="text-[11px] text-slate-400">
                      By {act.user.name}
                    </div>
                  )}
                </div>
              ))}
              {lead.followUpDate && (
                <div className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
                  Next scheduled follow-up: {formatDate(lead.followUpDate)}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function AdminLeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <LeadDetailView
      leadId={id}
      backHref="/admin/crm"
      customerBaseHref="/admin/customers"
    />
  );
}
