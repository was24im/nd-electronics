"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { formatDateTime, formatINR } from "@/lib/utils";
import { Send } from "lucide-react";

interface ApprovalReq {
  id: string;
  type: string;
  title: string;
  reason: string;
  requestedAmount: number | null;
  status: string;
  reviewNote: string | null;
  createdAt: string;
}

export default function StaffApprovalsPage() {
  const [approvals, setApprovals] = useState<ApprovalReq[]>([]);
  const [type, setType] = useState("DISCOUNT");
  const [title, setTitle] = useState("");
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState("");

  async function load() {
    const res = await fetch("/api/approvals");
    if (res.ok) {
      setApprovals((await res.json()).approvals || []);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/approvals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        title,
        reason,
        requestedAmount: amount ? Number(amount) : null,
      }),
    });
    if (res.ok) {
      toast.success("Approval request submitted to Admin");
      setTitle("");
      setReason("");
      setAmount("");
      load();
    } else {
      toast.error("Failed to submit request");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Admin Approval Requests
        </h1>
        <p className="text-sm text-slate-500">
          Request authorization for special discounts, invoice cancellations, or credit notes.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">Submit New Request</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-3">
              <div className="space-y-1">
                <Label>Request Type</Label>
                <NativeSelect value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="DISCOUNT">Special Discount</option>
                  <option value="CANCELLATION">Invoice Cancellation</option>
                  <option value="CREDIT_NOTE">Credit Note / Refund</option>
                  <option value="OTHER">Other Exception</option>
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Title / Reference *</Label>
                <Input
                  required
                  placeholder="e.g. 10% Bulk Discount for NDE-QT-1002"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Amount Involved (₹)</Label>
                <Input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Justification / Reason *</Label>
                <Textarea
                  required
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
              <Button type="submit">
                <Send className="h-4 w-4" /> Request Admin Approval
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-base">My Submitted Requests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {approvals.map((ap) => (
              <div
                key={ap.id}
                className="rounded-xl border p-3.5 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-sm text-slate-900">
                    {ap.title}
                  </div>
                  <Badge
                    variant={
                      ap.status === "APPROVED"
                        ? "success"
                        : ap.status === "REJECTED"
                        ? "destructive"
                        : "warning"
                    }
                  >
                    {ap.status}
                  </Badge>
                </div>
                <div className="text-slate-600">{ap.reason}</div>
                <div className="flex justify-between text-slate-400 pt-1">
                  <span>
                    {ap.type}{" "}
                    {ap.requestedAmount ? `• ${formatINR(ap.requestedAmount)}` : ""}
                  </span>
                  <span>{formatDateTime(ap.createdAt)}</span>
                </div>
              </div>
            ))}
            {approvals.length === 0 && (
              <p className="text-xs text-slate-500">No requests submitted yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
