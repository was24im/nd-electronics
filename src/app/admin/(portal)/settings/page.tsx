"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Save, Download, CheckCircle2, XCircle } from "lucide-react";
import { formatDateTime } from "@/lib/utils";

interface SettingsPayload {
  business: Record<string, string>;
  invoice: Record<string, string | number>;
  taxes: Array<{
    id: string;
    name: string;
    rate: number;
    cgstRate: number;
    sgstRate: number;
    igstRate: number;
    isDefault: boolean;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    module: string;
    summary: string;
    ipAddress: string | null;
    createdAt: string;
    user?: { name: string; email: string } | null;
  }>;
  integrations: {
    whatsapp: boolean;
    resend: boolean;
    cloudinary: boolean;
    razorpay: boolean;
  };
}

export default function AdminSettingsPage() {
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [biz, setBiz] = useState<Record<string, string>>({});
  const [inv, setInv] = useState<Record<string, string | number>>({});

  async function load() {
    const res = await fetch("/api/settings");
    if (res.ok) {
      const d = await res.json();
      setData(d);
      setBiz(d.business || {});
      setInv(d.invoice || {});
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, []);

  async function saveBusiness(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section: "business", ...biz }),
    });
    if (res.ok) toast.success("Company & GST profile saved");
    else toast.error("Failed to save settings");
  }

  async function saveInvoice(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section: "invoice", ...inv }),
    });
    if (res.ok) toast.success("Invoice & bank settings saved");
    else toast.error("Failed to save invoice settings");
  }

  if (!data) {
    return <div className="p-8 text-sm text-slate-500">Loading settings...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Business Configuration, Backups &amp; Audit Trail
          </h1>
          <p className="text-sm text-slate-500">
            Configure GSTIN, invoice sequences, bank details, integrations, and export database backups.
          </p>
        </div>

        <Button variant="outline" asChild>
          <a href="/api/backup">
            <Download className="h-4 w-4" /> Export Full JSON Backup
          </a>
        </Button>
      </div>

      <Tabs defaultValue="company">
        <TabsList>
          <TabsTrigger value="company">Company &amp; GST</TabsTrigger>
          <TabsTrigger value="billing">Invoice &amp; Bank</TabsTrigger>
          <TabsTrigger value="integrations">Integrations &amp; Tax Slabs</TabsTrigger>
          <TabsTrigger value="audit">Audit Logs ({data.auditLogs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="company">
          <Card>
            <CardHeader>
              <CardTitle>Company Profile &amp; Tax Registration</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={saveBusiness} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Company Name</Label>
                    <Input
                      value={biz.companyName || ""}
                      onChange={(e) => setBiz({ ...biz, companyName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Email</Label>
                    <Input
                      value={biz.email || ""}
                      onChange={(e) => setBiz({ ...biz, email: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Phone</Label>
                    <Input
                      value={biz.phone || ""}
                      onChange={(e) => setBiz({ ...biz, phone: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>WhatsApp Business Number</Label>
                    <Input
                      value={biz.whatsappNumber || ""}
                      onChange={(e) => setBiz({ ...biz, whatsappNumber: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>GSTIN</Label>
                    <Input
                      value={biz.gstin || ""}
                      onChange={(e) => setBiz({ ...biz, gstin: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>PAN</Label>
                    <Input
                      value={biz.pan || ""}
                      onChange={(e) => setBiz({ ...biz, pan: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>City</Label>
                    <Input
                      value={biz.city || ""}
                      onChange={(e) => setBiz({ ...biz, city: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label>State</Label>
                      <Input
                        value={biz.state || ""}
                        onChange={(e) => setBiz({ ...biz, state: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>State Code</Label>
                      <Input
                        value={biz.stateCode || ""}
                        onChange={(e) => setBiz({ ...biz, stateCode: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Registered Address</Label>
                  <Textarea
                    rows={2}
                    value={biz.address || ""}
                    onChange={(e) => setBiz({ ...biz, address: e.target.value })}
                  />
                </div>
                <Button type="submit">
                  <Save className="h-4 w-4" /> Save Company Profile
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="billing">
          <Card>
            <CardHeader>
              <CardTitle>Invoice Numbering &amp; Settlement Bank Details</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={saveInvoice} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label>Invoice Prefix</Label>
                    <Input
                      value={String(inv.invoicePrefix || "")}
                      onChange={(e) => setInv({ ...inv, invoicePrefix: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Quotation Prefix</Label>
                    <Input
                      value={String(inv.quotationPrefix || "")}
                      onChange={(e) => setInv({ ...inv, quotationPrefix: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Receipt Prefix</Label>
                    <Input
                      value={String(inv.receiptPrefix || "")}
                      onChange={(e) => setInv({ ...inv, receiptPrefix: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Bank Name</Label>
                    <Input
                      value={String(inv.bankName || "")}
                      onChange={(e) => setInv({ ...inv, bankName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Account Number</Label>
                    <Input
                      value={String(inv.bankAccountNumber || "")}
                      onChange={(e) =>
                        setInv({ ...inv, bankAccountNumber: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>IFSC &amp; UPI ID</Label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="IFSC"
                        value={String(inv.bankIfsc || "")}
                        onChange={(e) => setInv({ ...inv, bankIfsc: e.target.value })}
                      />
                      <Input
                        placeholder="UPI ID"
                        value={String(inv.upiId || "")}
                        onChange={(e) => setInv({ ...inv, upiId: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Default Payment Terms</Label>
                  <Textarea
                    rows={2}
                    value={String(inv.defaultPaymentTerms || "")}
                    onChange={(e) =>
                      setInv({ ...inv, defaultPaymentTerms: e.target.value })
                    }
                  />
                </div>
                <Button type="submit">
                  <Save className="h-4 w-4" /> Save Invoice Settings
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="integrations" className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">External API Credentials Status</CardTitle>
              <CardDescription>
                Credentials are read exclusively from server-side environment variables.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {[
                { label: "WhatsApp Business Cloud API", ok: data.integrations.whatsapp },
                { label: "Resend Transactional Email", ok: data.integrations.resend },
                { label: "Cloudinary Media CDN (local fallback active)", ok: data.integrations.cloudinary },
                { label: "Razorpay Payment Links", ok: data.integrations.razorpay },
              ].map((it) => (
                <div
                  key={it.label}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <span>{it.label}</span>
                  {it.ok ? (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Configured
                    </Badge>
                  ) : (
                    <Badge variant="warning">
                      <XCircle className="h-3.5 w-3.5 mr-1" /> Not Set in .env
                    </Badge>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Configured Indian GST Slabs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.taxes.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-lg border p-3 text-xs"
                >
                  <span className="font-semibold">{t.name}</span>
                  <span>
                    CGST {t.cgstRate}% + SGST {t.sgstRate}% | IGST {t.igstRate}%
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Module</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Summary</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.auditLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-xs">{formatDateTime(log.createdAt)}</TableCell>
                    <TableCell className="text-xs font-medium">
                      {log.user?.name || "System"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{log.module}</Badge>
                    </TableCell>
                    <TableCell className="text-xs font-mono">{log.action}</TableCell>
                    <TableCell className="text-xs">{log.summary}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
