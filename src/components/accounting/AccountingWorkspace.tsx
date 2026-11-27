"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { Plus, FileDown, CheckCircle, XCircle } from "lucide-react";
import { formatDate, formatINR } from "@/lib/utils";

interface AccountingData {
  accounts: Array<{
    id: string;
    code: string;
    name: string;
    type: string;
    currentBalance: number;
  }>;
  ledgerEntries: Array<{
    id: string;
    entryNumber: string;
    entryDate: string;
    description: string;
    debit: number;
    credit: number;
    balanceAfter: number;
    account: { code: string; name: string };
    customer?: { name: string } | null;
  }>;
  expenses: Array<{
    id: string;
    expenseNumber: string;
    title: string;
    totalAmount: number;
    expenseDate: string;
    paymentMethod: string;
    isRecurring: boolean;
    receiptUrl: string | null;
    category: { name: string; color: string };
    vendor?: { name: string } | null;
  }>;
  expenseCategories: Array<{ id: string; name: string }>;
  vendors: Array<{ id: string; name: string }>;
  otherIncomes: Array<{
    id: string;
    incomeNumber: string;
    title: string;
    source: string;
    amount: number;
    incomeDate: string;
    paymentMethod: string;
  }>;
  reports: {
    dailySales: number;
    monthlySales: number;
    yearlySales: number;
    invoicedRevenueExclTax: number;
    miscIncomeTotal: number;
    totalInvoicedInclTax: number;
    cashCollected: number;
    outstandingReceivables: number;
    totalExpenses: number;
    netAccrualProfit: number;
    taxSummary: {
      totalTaxable: number;
      cgst: number;
      sgst: number;
      igst: number;
    };
    customerBalances: Array<{
      id: string;
      customerCode: string;
      name: string;
      phone: string;
      billed: number;
      paid: number;
      balance: number;
    }>;
  };
}

interface ApprovalItem {
  id: string;
  type: string;
  title: string;
  reason: string;
  requestedAmount: number | null;
  status: string;
  createdAt: string;
  requestedBy: { name: string };
}

export function AccountingWorkspace() {
  const [data, setData] = useState<AccountingData | null>(null);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);

  // Expense modal
  const [expOpen, setExpOpen] = useState(false);
  const [expForm, setExpForm] = useState({
    title: "",
    categoryId: "",
    vendorId: "",
    amount: "",
    taxAmount: "0",
    paymentMethod: "BANK_TRANSFER",
    referenceNumber: "",
    receiptUrl: "",
    isRecurring: false,
    recurrenceInterval: "MONTHLY",
    notes: "",
  });

  // Other income modal
  const [incOpen, setIncOpen] = useState(false);
  const [incForm, setIncForm] = useState({
    title: "",
    source: "Scrap / Service Fee",
    amount: "",
    paymentMethod: "BANK_TRANSFER",
    notes: "",
  });

  async function load() {
    const [aRes, apRes] = await Promise.all([
      fetch("/api/accounting"),
      fetch("/api/approvals"),
    ]);
    if (aRes.ok) {
      const ad = await aRes.json();
      setData(ad);
      if (ad.expenseCategories?.[0] && !expForm.categoryId) {
        setExpForm((f) => ({ ...f, categoryId: ad.expenseCategories[0].id }));
      }
    }
    if (apRes.ok) {
      setApprovals((await apRes.json()).approvals || []);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submitExpense(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/accounting", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "expense",
        ...expForm,
        amount: Number(expForm.amount),
        taxAmount: Number(expForm.taxAmount || 0),
      }),
    });
    if (res.ok) {
      toast.success("Expense recorded & posted to double-entry ledger");
      setExpOpen(false);
      setExpForm({ ...expForm, title: "", amount: "", referenceNumber: "", notes: "" });
      load();
    } else {
      toast.error("Failed to record expense");
    }
  }

  async function submitIncome(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/accounting", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "other_income",
        ...incForm,
        amount: Number(incForm.amount),
      }),
    });
    if (res.ok) {
      toast.success("Other income recorded & posted to ledger");
      setIncOpen(false);
      setIncForm({ ...incForm, title: "", amount: "", notes: "" });
      load();
    }
  }

  async function reviewApproval(id: string, status: "APPROVED" | "REJECTED") {
    const res = await fetch("/api/approvals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      toast.success(`Request ${status.toLowerCase()}`);
      load();
    }
  }

  function exportPnlPdf() {
    if (!data) return;
    const { reports } = data;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("ND Electronics — Financial & GST Report", 14, 18);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleDateString("en-IN")}`, 14, 25);

    autoTable(doc, {
      startY: 32,
      head: [["Metric", "Amount (INR)"]],
      body: [
        ["Daily Sales (Incl. GST)", reports.dailySales.toFixed(2)],
        ["Monthly Sales (Incl. GST)", reports.monthlySales.toFixed(2)],
        ["Yearly Sales (Incl. GST)", reports.yearlySales.toFixed(2)],
        ["Invoiced Revenue (Excl. GST)", reports.invoicedRevenueExclTax.toFixed(2)],
        ["Other Business Income", reports.miscIncomeTotal.toFixed(2)],
        ["Total Operating Expenses", reports.totalExpenses.toFixed(2)],
        ["Accrual Net Profit / Loss", reports.netAccrualProfit.toFixed(2)],
        ["Cash Collected", reports.cashCollected.toFixed(2)],
        ["Outstanding Receivables", reports.outstandingReceivables.toFixed(2)],
        ["Output CGST", reports.taxSummary.cgst.toFixed(2)],
        ["Output SGST", reports.taxSummary.sgst.toFixed(2)],
        ["Output IGST", reports.taxSummary.igst.toFixed(2)],
      ],
    });
    doc.save("nd-electronics-financial-report.pdf");
    toast.success("Financial report PDF exported");
  }

  if (!data) {
    return <div className="p-8 text-sm text-slate-500">Loading accounting ledger...</div>;
  }

  const { reports } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Accounting, Khatabook &amp; Double-Entry Ledger
          </h1>
          <p className="text-sm text-slate-500">
            Accrual Profit &amp; Loss, GST tax summary, expenses, customer receivables, and general journal.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportPnlPdf}>
            <FileDown className="h-4 w-4" /> Export P&amp;L PDF
          </Button>
          <Button variant="outline" onClick={() => setIncOpen(true)}>
            <Plus className="h-4 w-4" /> Other Income
          </Button>
          <Button onClick={() => setExpOpen(true)}>
            <Plus className="h-4 w-4" /> Record Expense
          </Button>
        </div>
      </div>

      {/* Accrual Financial Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Invoiced Revenue (Excl. Tax)</div>
            <div className="text-xl font-bold mt-1">
              {formatINR(reports.invoicedRevenueExclTax)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Total Expenses</div>
            <div className="text-xl font-bold mt-1 text-red-600">
              {formatINR(reports.totalExpenses)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Accrual Net Profit</div>
            <div
              className={`text-xl font-bold mt-1 ${
                reports.netAccrualProfit >= 0 ? "text-emerald-600" : "text-red-600"
              }`}
            >
              {formatINR(reports.netAccrualProfit)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Cash Collected</div>
            <div className="text-xl font-bold mt-1 text-blue-600">
              {formatINR(reports.cashCollected)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Outstanding Receivables</div>
            <div className="text-xl font-bold mt-1 text-amber-600">
              {formatINR(reports.outstandingReceivables)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="reports">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="reports">Financial &amp; GST Reports</TabsTrigger>
          <TabsTrigger value="expenses">Expenses ({data.expenses.length})</TabsTrigger>
          <TabsTrigger value="income">Other Income ({data.otherIncomes.length})</TabsTrigger>
          <TabsTrigger value="khatabook">Customer Balances</TabsTrigger>
          <TabsTrigger value="ledger">Double-Entry Journal</TabsTrigger>
          <TabsTrigger value="approvals">
            Approvals ({approvals.filter((a) => a.status === "PENDING").length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="reports" className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Sales &amp; Profit Summary</CardTitle>
              <CardDescription>
                Profit = Invoiced Revenue (excl. tax) + Other Income − Expenses.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex justify-between py-1 border-b">
                <span>Daily Sales (Incl. GST)</span>
                <span className="font-semibold">{formatINR(reports.dailySales)}</span>
              </div>
              <div className="flex justify-between py-1 border-b">
                <span>Monthly Sales (Incl. GST)</span>
                <span className="font-semibold">{formatINR(reports.monthlySales)}</span>
              </div>
              <div className="flex justify-between py-1 border-b">
                <span>Yearly Sales (Incl. GST)</span>
                <span className="font-semibold">{formatINR(reports.yearlySales)}</span>
              </div>
              <div className="flex justify-between py-1 border-b">
                <span>Other Income</span>
                <span className="font-semibold">{formatINR(reports.miscIncomeTotal)}</span>
              </div>
              <div className="flex justify-between py-1 text-base font-bold">
                <span>Net Accrual Profit</span>
                <span className="text-emerald-600">
                  {formatINR(reports.netAccrualProfit)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Indian GST Output Tax Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <div className="flex justify-between py-1 border-b">
                <span>Total Taxable Sales Value</span>
                <span className="font-semibold">
                  {formatINR(reports.taxSummary.totalTaxable)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b">
                <span>Output CGST</span>
                <span>{formatINR(reports.taxSummary.cgst)}</span>
              </div>
              <div className="flex justify-between py-1 border-b">
                <span>Output SGST</span>
                <span>{formatINR(reports.taxSummary.sgst)}</span>
              </div>
              <div className="flex justify-between py-1 border-b">
                <span>Output IGST</span>
                <span>{formatINR(reports.taxSummary.igst)}</span>
              </div>
              <div className="flex justify-between py-1 font-bold text-base">
                <span>Total GST Liability</span>
                <span>
                  {formatINR(
                    reports.taxSummary.cgst +
                      reports.taxSummary.sgst +
                      reports.taxSummary.igst
                  )}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Chart of Accounts (Live Balances)</CardTitle>
            </CardHeader>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Account Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Current Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.accounts.map((acc) => (
                  <TableRow key={acc.id}>
                    <TableCell className="font-mono text-xs">{acc.code}</TableCell>
                    <TableCell className="font-medium">{acc.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{acc.type}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-bold">
                      {formatINR(acc.currentBalance)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="expenses">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Expense #</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.expenses.map((exp) => (
                  <TableRow key={exp.id}>
                    <TableCell className="font-mono text-xs">{exp.expenseNumber}</TableCell>
                    <TableCell>
                      <div className="font-medium">{exp.title}</div>
                      {exp.isRecurring && (
                        <Badge variant="purple" className="text-[10px]">
                          Recurring
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">{exp.category.name}</TableCell>
                    <TableCell className="text-xs">{formatDate(exp.expenseDate)}</TableCell>
                    <TableCell className="text-xs">{exp.paymentMethod}</TableCell>
                    <TableCell className="text-right font-bold text-red-600">
                      {formatINR(exp.totalAmount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="income">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Income #</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.otherIncomes.map((inc) => (
                  <TableRow key={inc.id}>
                    <TableCell className="font-mono text-xs">{inc.incomeNumber}</TableCell>
                    <TableCell className="font-medium">{inc.title}</TableCell>
                    <TableCell className="text-xs">{inc.source}</TableCell>
                    <TableCell className="text-xs">{formatDate(inc.incomeDate)}</TableCell>
                    <TableCell className="text-right font-bold text-emerald-600">
                      {formatINR(inc.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="khatabook">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Total Billed</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Outstanding</TableHead>
                  <TableHead className="text-right">Ledger</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.customerBalances.map((cb) => (
                  <TableRow key={cb.id}>
                    <TableCell>
                      <div className="font-semibold">{cb.name}</div>
                      <div className="text-xs text-slate-500">
                        {cb.customerCode} • {cb.phone}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">{formatINR(cb.billed)}</TableCell>
                    <TableCell className="text-right text-emerald-600">
                      {formatINR(cb.paid)}
                    </TableCell>
                    <TableCell className="text-right font-bold text-amber-700">
                      {formatINR(cb.balance)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/admin/customers/${cb.id}`}
                        className="text-xs font-semibold text-blue-600 hover:underline"
                      >
                        View Khatabook
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="ledger">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Journal #</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Debit</TableHead>
                  <TableHead className="text-right">Credit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.ledgerEntries.map((le) => (
                  <TableRow key={le.id}>
                    <TableCell className="text-xs">{formatDate(le.entryDate)}</TableCell>
                    <TableCell className="font-mono text-xs">{le.entryNumber}</TableCell>
                    <TableCell className="text-xs font-medium">
                      {le.account.code} — {le.account.name}
                    </TableCell>
                    <TableCell className="text-xs">{le.description}</TableCell>
                    <TableCell className="text-right text-xs font-semibold">
                      {Number(le.debit) > 0 ? formatINR(le.debit) : "—"}
                    </TableCell>
                    <TableCell className="text-right text-xs font-semibold">
                      {Number(le.credit) > 0 ? formatINR(le.credit) : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="approvals">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Requested By</TableHead>
                  <TableHead>Type / Title</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Decision</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {approvals.map((ap) => (
                  <TableRow key={ap.id}>
                    <TableCell className="text-xs font-medium">
                      {ap.requestedBy.name}
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="outline" className="mr-1.5">
                        {ap.type}
                      </Badge>
                      {ap.title}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">{ap.reason}</TableCell>
                    <TableCell>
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
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      {ap.status === "PENDING" && (
                        <>
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => reviewApproval(ap.id, "APPROVED")}
                          >
                            <CheckCircle className="h-3.5 w-3.5" /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => reviewApproval(ap.id, "REJECTED")}
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Expense Modal */}
      <Dialog open={expOpen} onOpenChange={setExpOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Business Expense</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitExpense} className="space-y-3">
            <div className="space-y-1">
              <Label>Title *</Label>
              <Input
                required
                value={expForm.title}
                onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Category</Label>
                <NativeSelect
                  value={expForm.categoryId}
                  onChange={(e) =>
                    setExpForm({ ...expForm, categoryId: e.target.value })
                  }
                >
                  {data.expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Vendor (Optional)</Label>
                <NativeSelect
                  value={expForm.vendorId}
                  onChange={(e) =>
                    setExpForm({ ...expForm, vendorId: e.target.value })
                  }
                >
                  <option value="">None</option>
                  {data.vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Amount (₹) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  required
                  value={expForm.amount}
                  onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>GST / Tax Amount (₹)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={expForm.taxAmount}
                  onChange={(e) =>
                    setExpForm({ ...expForm, taxAmount: e.target.value })
                  }
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={expForm.isRecurring}
                onChange={(e) =>
                  setExpForm({ ...expForm, isRecurring: e.target.checked })
                }
              />
              <span>Recurring Monthly/Periodic Expense</span>
            </label>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea
                rows={2}
                value={expForm.notes}
                onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="submit">Save Expense</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Other Income Modal */}
      <Dialog open={incOpen} onOpenChange={setIncOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Other Income</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitIncome} className="space-y-3">
            <div className="space-y-1">
              <Label>Income Title *</Label>
              <Input
                required
                value={incForm.title}
                onChange={(e) => setIncForm({ ...incForm, title: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Source</Label>
                <Input
                  value={incForm.source}
                  onChange={(e) => setIncForm({ ...incForm, source: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Amount (₹) *</Label>
                <Input
                  type="number"
                  required
                  value={incForm.amount}
                  onChange={(e) => setIncForm({ ...incForm, amount: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="submit">Record Income</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
