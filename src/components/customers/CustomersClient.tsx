"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { Plus, Search, ArrowRight, Download } from "lucide-react";
import { formatINR } from "@/lib/utils";

export interface CustomerRow {
  id: string;
  customerCode: string;
  name: string;
  phone: string;
  email: string | null;
  city: string | null;
  gstin: string | null;
  totalBilled: number;
  totalPaid: number;
  outstandingBalance: number;
  invoiceCount: number;
  queryCount: number;
}

export function CustomersClient({
  initialCustomers,
  basePath,
  canCreate,
}: {
  initialCustomers: CustomerRow[];
  basePath: string;
  canCreate: boolean;
}) {
  const [customers, setCustomers] = useState<CustomerRow[]>(initialCustomers);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    companyName: "",
    address: "",
    city: "Bengaluru",
    state: "Karnataka",
    stateCode: "29",
    pincode: "",
    gstin: "",
    openingBalance: "0",
    balanceType: "DEBIT",
    notes: "",
  });

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      c.customerCode.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.gstin || "").toLowerCase().includes(q)
    );
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        openingBalance: Number(form.openingBalance || 0),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Could not create customer");
      return;
    }
    setCustomers((prev) => [
      {
        ...data.customer,
        totalBilled: 0,
        totalPaid: 0,
        outstandingBalance: Number(data.customer.openingBalance || 0),
        invoiceCount: 0,
        queryCount: 0,
      },
      ...prev,
    ]);
    setOpen(false);
    toast.success(`Customer ${data.customer.customerCode} added`);
  }

  function exportCsv() {
    const headers = [
      "Customer ID",
      "Name",
      "Phone",
      "Email",
      "GSTIN",
      "Total Billed",
      "Total Paid",
      "Outstanding",
    ];
    const rows = filtered.map((c) => [
      c.customerCode,
      `"${c.name}"`,
      c.phone,
      c.email || "",
      c.gstin || "",
      c.totalBilled,
      c.totalPaid,
      c.outstandingBalance,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "nd-electronics-customers.csv";
    a.click();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Customer Database &amp; Khatabook Directory
          </h1>
          <p className="text-sm text-slate-500">
            Centralized customer profiles with phone duplicate protection and live balances.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={exportCsv}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          {canCreate && (
            <Button onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" /> Add Customer
            </Button>
          )}
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <Input
          placeholder="Search customer code, name, phone, GSTIN..."
          className="pl-9 bg-white"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer ID</TableHead>
              <TableHead>Name &amp; Contact</TableHead>
              <TableHead>GSTIN / City</TableHead>
              <TableHead>Total Billed</TableHead>
              <TableHead>Total Paid</TableHead>
              <TableHead>Outstanding</TableHead>
              <TableHead className="text-right">Ledger</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-mono text-xs font-semibold text-blue-600">
                  {c.customerCode}
                </TableCell>
                <TableCell>
                  <div className="font-semibold text-slate-900">{c.name}</div>
                  <div className="text-xs text-slate-500">
                    {c.phone} {c.email ? `• ${c.email}` : ""}
                  </div>
                </TableCell>
                <TableCell className="text-xs">
                  <div>{c.gstin || "Unregistered"}</div>
                  <div className="text-slate-500">{c.city || "—"}</div>
                </TableCell>
                <TableCell className="font-medium">{formatINR(c.totalBilled)}</TableCell>
                <TableCell className="text-emerald-600 font-medium">
                  {formatINR(c.totalPaid)}
                </TableCell>
                <TableCell>
                  <Badge variant={c.outstandingBalance > 0 ? "warning" : "success"}>
                    {formatINR(c.outstandingBalance)}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`${basePath}/${c.id}`}>
                      Open Ledger <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Add New Customer</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Customer / Company Name *</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Phone Number *</Label>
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
                <Label>GSTIN (Optional)</Label>
                <Input
                  placeholder="29AABCN1234F1Z5"
                  value={form.gstin}
                  onChange={(e) => setForm({ ...form, gstin: e.target.value })}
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
                <Label>State &amp; Code (GST)</Label>
                <div className="flex gap-2">
                  <Input
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                  />
                  <Input
                    className="w-20"
                    placeholder="29"
                    value={form.stateCode}
                    onChange={(e) => setForm({ ...form, stateCode: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Opening Balance (₹)</Label>
                <Input
                  type="number"
                  value={form.openingBalance}
                  onChange={(e) =>
                    setForm({ ...form, openingBalance: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Balance Type</Label>
                <NativeSelect
                  value={form.balanceType}
                  onChange={(e) =>
                    setForm({ ...form, balanceType: e.target.value })
                  }
                >
                  <option value="DEBIT">Receivable (To Collect)</option>
                  <option value="CREDIT">Advance Credit</option>
                </NativeSelect>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Address</Label>
              <Textarea
                rows={2}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="submit">Save Customer</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
