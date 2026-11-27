"use client";

import { useEffect, useState } from "react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Plus,
  FileDown,
  Printer,
  MessageCircle,
  Mail,
  CreditCard,
  Search,
  Trash2,
  ArrowRightLeft,
  Link2,
} from "lucide-react";
import { formatDate, formatINR, toNumber } from "@/lib/utils";
import { computeGstDocumentTotals, type LineItemInput } from "@/lib/accounting";

interface CustomerOpt {
  id: string;
  customerCode: string;
  name: string;
  phone: string;
  email: string | null;
  state: string | null;
  stateCode: string | null;
  gstin: string | null;
}

interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  hsnCode: string | null;
  unit: string;
  price: number;
  taxRate: number;
}

interface CatalogService {
  id: string;
  code: string;
  name: string;
  sacCode: string | null;
  basePrice: number;
  taxRate: number;
}

interface InvoiceRec {
  id: string;
  invoiceNumber: string;
  docType: string;
  status: string;
  invoiceDate: string;
  dueDate: string;
  placeOfSupply: string | null;
  isInterState: boolean;
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  roundOff: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  terms: string | null;
  notes: string | null;
  razorpayPaymentLink: string | null;
  customer: CustomerOpt;
  items: Array<{
    id: string;
    name: string;
    hsnSac: string | null;
    quantity: number;
    unit: string;
    rate: number;
    discountPercent: number;
    taxRate: number;
    taxableAmount: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    totalAmount: number;
  }>;
  payments: Array<{
    id: string;
    receiptNumber: string;
    paymentDate: string;
    amount: number;
    method: string;
    referenceNumber: string | null;
  }>;
}

interface QuotationRec {
  id: string;
  quotationNumber: string;
  status: string;
  issueDate: string;
  validUntil: string | null;
  totalAmount: number;
  convertedInvoiceId: string | null;
  customer?: { id: string; name: string; customerCode: string } | null;
  lead?: { leadCode: string; customerName: string } | null;
}

const STATUS_BADGE: Record<string, "default" | "success" | "warning" | "destructive" | "secondary"> = {
  DRAFT: "secondary",
  SENT: "default",
  PARTIALLY_PAID: "warning",
  PAID: "success",
  OVERDUE: "destructive",
  CANCELLED: "secondary",
};

export function BillingWorkspace({
  canRecordPayment = true,
  canDeleteInvoice = false,
}: {
  canRecordPayment?: boolean;
  canDeleteInvoice?: boolean;
}) {
  const [invoices, setInvoices] = useState<InvoiceRec[]>([]);
  const [quotations, setQuotations] = useState<QuotationRec[]>([]);
  const [customers, setCustomers] = useState<CustomerOpt[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [services, setServices] = useState<CatalogService[]>([]);
  const [business, setBusiness] = useState<Record<string, string>>({});
  const [invSettings, setInvSettings] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createKind, setCreateKind] = useState<"TAX_INVOICE" | "PROFORMA" | "CREDIT_NOTE" | "QUOTATION">("TAX_INVOICE");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [isInterState, setIsInterState] = useState(false);
  const [isDraft, setIsDraft] = useState(false);
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 86400_000 * 15).toISOString().slice(0, 10)
  );
  const [extraDiscount, setExtraDiscount] = useState("0");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<LineItemInput[]>([
    { name: "", hsnSac: "", quantity: 1, unit: "UNIT", rate: 0, discountPercent: 0, taxRate: 18 },
  ]);

  // Active Preview / Payment Modals
  const [previewInv, setPreviewInv] = useState<InvoiceRec | null>(null);
  const [payInv, setPayInv] = useState<InvoiceRec | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("UPI");
  const [payRef, setPayRef] = useState("");
  const [payWa, setPayWa] = useState(true);

  async function load() {
    const [iRes, qRes, cRes, catRes] = await Promise.all([
      fetch("/api/invoices"),
      fetch("/api/quotations"),
      fetch("/api/customers"),
      fetch("/api/catalog"),
    ]);
    if (iRes.ok) setInvoices((await iRes.json()).invoices || []);
    if (qRes.ok) setQuotations((await qRes.json()).quotations || []);
    if (cRes.ok) setCustomers((await cRes.json()).customers || []);
    if (catRes.ok) {
      const cd = await catRes.json();
      setProducts(cd.products || []);
      setServices(cd.services || []);
      setBusiness(cd.businessSettings || {});
      setInvSettings(cd.invoiceSettings || {});
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const liveTotals = computeGstDocumentTotals(
    items,
    isInterState,
    Number(extraDiscount || 0)
  );

  function handleCustomerSelect(custId: string) {
    setSelectedCustomerId(custId);
    const cust = customers.find((c) => c.id === custId);
    if (cust && business.stateCode && cust.stateCode) {
      setIsInterState(cust.stateCode !== business.stateCode);
    }
  }

  function applyCatalogItem(idx: number, value: string) {
    if (!value) return;
    const [kind, id] = value.split(":");
    if (kind === "P") {
      const p = products.find((x) => x.id === id);
      if (p) {
        setItems((prev) =>
          prev.map((it, i) =>
            i === idx
              ? {
                  ...it,
                  productId: p.id,
                  serviceId: null,
                  name: p.name,
                  hsnSac: p.hsnCode || "",
                  unit: p.unit,
                  rate: Number(p.price),
                  taxRate: Number(p.taxRate),
                }
              : it
          )
        );
      }
    } else if (kind === "S") {
      const s = services.find((x) => x.id === id);
      if (s) {
        setItems((prev) =>
          prev.map((it, i) =>
            i === idx
              ? {
                  ...it,
                  productId: null,
                  serviceId: s.id,
                  name: s.name,
                  hsnSac: s.sacCode || "",
                  unit: "JOB",
                  rate: Number(s.basePrice),
                  taxRate: Number(s.taxRate),
                }
              : it
          )
        );
      }
    }
  }

  async function submitDocument(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCustomerId) {
      toast.error("Please select a customer");
      return;
    }

    const endpoint = createKind === "QUOTATION" ? "/api/quotations" : "/api/invoices";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: selectedCustomerId,
        docType: createKind === "QUOTATION" ? undefined : createKind,
        isDraft,
        isInterState,
        dueDate,
        extraDiscount: Number(extraDiscount || 0),
        notes,
        items,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to generate document");
      return;
    }

    toast.success(
      createKind === "QUOTATION"
        ? `Quotation ${data.quotation.quotationNumber} created`
        : `Invoice ${data.invoice.invoiceNumber} generated`
    );
    setCreateOpen(false);
    load();
  }

  async function convertQuotation(id: string) {
    const res = await fetch("/api/quotations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, convertToInvoice: true }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success(`Converted to Tax Invoice ${d.invoice.invoiceNumber}`);
      load();
    } else {
      toast.error(d.error || "Conversion failed");
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payInv) return;
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        invoiceId: payInv.id,
        amount: Number(payAmount),
        method: payMethod,
        referenceNumber: payRef,
        sendWhatsApp: payWa,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || "Payment failed");
      return;
    }
    toast.success(`Payment receipt ${d.payment.receiptNumber} recorded!`);
    setPayInv(null);
    load();
  }

  async function runInvoiceAction(
    inv: InvoiceRec,
    action: "send_whatsapp" | "send_email" | "create_razorpay_link" | "finalize_draft" | "cancel"
  ) {
    const res = await fetch("/api/invoices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: inv.id, action }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(d.error || d.message || "Action failed");
      return;
    }
    if (action === "send_whatsapp") {
      if (d.success) toast.success("Invoice sent via WhatsApp!");
      else toast.info(d.message || "Logged to WhatsApp Queue.");
    } else if (action === "send_email") {
      if (d.success) toast.success("Invoice emailed to customer!");
      else toast.info(d.message || "Configure RESEND_API_KEY in .env to send emails.");
    } else if (action === "create_razorpay_link") {
      toast.success("Razorpay payment link generated!");
      load();
    } else {
      toast.success("Invoice updated");
      load();
    }
  }

  function downloadInvoicePdf(inv: InvoiceRec) {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(business.companyName || "ND Electronics", 14, 18);
    doc.setFontSize(9);
    doc.text(
      `${business.address || ""}, ${business.city || ""} | GSTIN: ${business.gstin || "N/A"}`,
      14,
      24
    );
    doc.setFontSize(13);
    doc.text(`${inv.docType.replace("_", " ")} : ${inv.invoiceNumber}`, 14, 34);
    doc.setFontSize(9);
    doc.text(`Date: ${formatDate(inv.invoiceDate)}   |   Due: ${formatDate(inv.dueDate)}`, 14, 40);
    doc.text(
      `Bill To: ${inv.customer.name} (${inv.customer.phone})  |  GSTIN: ${
        inv.customer.gstin || "Unregistered"
      }`,
      14,
      46
    );
    doc.text(`Place of Supply: ${inv.placeOfSupply || "Karnataka"}`, 14, 52);

    autoTable(doc, {
      startY: 58,
      head: [["Item", "HSN/SAC", "Qty", "Rate", "Taxable", "GST %", "Total (Rs.)"]],
      body: inv.items.map((it) => [
        it.name,
        it.hsnSac || "-",
        `${it.quantity} ${it.unit}`,
        Number(it.rate).toFixed(2),
        Number(it.taxableAmount).toFixed(2),
        `${it.taxRate}%`,
        Number(it.totalAmount).toFixed(2),
      ]),
    });

    const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    doc.setFontSize(10);
    doc.text(`Taxable Value: Rs. ${toNumber(inv.taxableAmount).toFixed(2)}`, 130, finalY);
    if (inv.isInterState) {
      doc.text(`IGST: Rs. ${toNumber(inv.igstAmount).toFixed(2)}`, 130, finalY + 6);
    } else {
      doc.text(`CGST: Rs. ${toNumber(inv.cgstAmount).toFixed(2)}`, 130, finalY + 6);
      doc.text(`SGST: Rs. ${toNumber(inv.sgstAmount).toFixed(2)}`, 130, finalY + 12);
    }
    doc.setFontSize(12);
    doc.text(`Grand Total: Rs. ${toNumber(inv.grandTotal).toFixed(2)}`, 130, finalY + 20);
    doc.setFontSize(9);
    doc.text(
      `Paid: Rs. ${toNumber(inv.amountPaid).toFixed(2)}  |  Balance Due: Rs. ${toNumber(
        inv.balanceDue
      ).toFixed(2)}`,
      14,
      finalY + 20
    );
    if (invSettings.bankName) {
      doc.text(
        `Bank: ${invSettings.bankName} A/C ${invSettings.bankAccountNumber} IFSC ${invSettings.bankIfsc} | UPI: ${invSettings.upiId || ""}`,
        14,
        finalY + 30
      );
    }

    doc.save(`${inv.invoiceNumber}.pdf`);
    toast.success(`Downloaded ${inv.invoiceNumber}.pdf`);
  }

  const filteredInvoices = invoices.filter((inv) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      inv.invoiceNumber.toLowerCase().includes(q) ||
      inv.customer.name.toLowerCase().includes(q) ||
      inv.customer.phone.includes(q)
    );
  });

  const allPayments = invoices.flatMap((inv) =>
    inv.payments.map((p) => ({
      ...p,
      invoiceNumber: inv.invoiceNumber,
      customerName: inv.customer.name,
    }))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            GST Billing, Quotations &amp; Receipts
          </h1>
          <p className="text-sm text-slate-500">
            Indian GST-compliant invoicing (CGST/SGST/IGST, HSN/SAC), proforma, credit notes &amp; payment reconciliation.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setCreateKind("QUOTATION");
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New Quotation
          </Button>
          <Button
            onClick={() => {
              setCreateKind("TAX_INVOICE");
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Generate Invoice
          </Button>
        </div>
      </div>

      <Tabs defaultValue="invoices" className="no-print">
        <TabsList>
          <TabsTrigger value="invoices">Invoices ({invoices.length})</TabsTrigger>
          <TabsTrigger value="quotations">Quotations ({quotations.length})</TabsTrigger>
          <TabsTrigger value="receipts">Payment Receipts ({allPayments.length})</TabsTrigger>
          <TabsTrigger value="catalog">Products &amp; Services</TabsTrigger>
        </TabsList>

        <TabsContent value="invoices" className="space-y-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search invoice #, customer name, phone..."
              className="pl-9 bg-white"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Date / Due</TableHead>
                  <TableHead>GST Split</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Balance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvoices.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => setPreviewInv(inv)}
                        className="font-mono text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                      >
                        {inv.invoiceNumber}
                      </button>
                      <div className="text-[10px] text-slate-400">
                        {inv.docType.replace("_", " ")}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-slate-900">{inv.customer.name}</div>
                      <div className="text-xs text-slate-500">{inv.customer.phone}</div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div>{formatDate(inv.invoiceDate)}</div>
                      <div className="text-slate-400">Due {formatDate(inv.dueDate)}</div>
                    </TableCell>
                    <TableCell className="text-xs">
                      {inv.isInterState
                        ? `IGST ${formatINR(inv.igstAmount)}`
                        : `C+S ${formatINR(
                            toNumber(inv.cgstAmount) + toNumber(inv.sgstAmount)
                          )}`}
                    </TableCell>
                    <TableCell className="font-semibold">
                      {formatINR(inv.grandTotal)}
                    </TableCell>
                    <TableCell className="font-semibold text-amber-700">
                      {formatINR(inv.balanceDue)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE[inv.status] || "default"}>
                        {inv.status.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => downloadInvoicePdf(inv)}
                        title="Download PDF"
                      >
                        <FileDown className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => runInvoiceAction(inv, "send_whatsapp")}
                        title="Send via WhatsApp"
                      >
                        <MessageCircle className="h-4 w-4 text-emerald-600" />
                      </Button>
                      {canRecordPayment &&
                        toNumber(inv.balanceDue) > 0 &&
                        inv.status !== "CANCELLED" &&
                        inv.docType !== "PROFORMA" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPayInv(inv);
                              setPayAmount(String(toNumber(inv.balanceDue)));
                            }}
                          >
                            <CreditCard className="h-3.5 w-3.5" /> Pay
                          </Button>
                        )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="quotations">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quotation #</TableHead>
                  <TableHead>Customer / Lead</TableHead>
                  <TableHead>Date / Valid Until</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {quotations.map((q) => (
                  <TableRow key={q.id}>
                    <TableCell className="font-mono text-xs font-bold text-blue-600">
                      {q.quotationNumber}
                    </TableCell>
                    <TableCell className="text-sm">
                      {q.customer?.name || q.lead?.customerName || "—"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatDate(q.issueDate)} • Valid {formatDate(q.validUntil)}
                    </TableCell>
                    <TableCell className="font-semibold">
                      {formatINR(q.totalAmount)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={q.status === "CONVERTED" ? "success" : "default"}>
                        {q.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {!q.convertedInvoiceId && q.customer && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => convertQuotation(q.id)}
                        >
                          <ArrowRightLeft className="h-3.5 w-3.5" /> Convert to Invoice
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="receipts">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Receipt #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Method / Ref</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allPayments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs font-bold text-emerald-700">
                      {p.receiptNumber}
                    </TableCell>
                    <TableCell>{p.customerName}</TableCell>
                    <TableCell className="font-mono text-xs">{p.invoiceNumber}</TableCell>
                    <TableCell className="text-xs">{formatDate(p.paymentDate)}</TableCell>
                    <TableCell className="text-xs">
                      {p.method} {p.referenceNumber ? `• ${p.referenceNumber}` : ""}
                    </TableCell>
                    <TableCell className="text-right font-bold text-emerald-600">
                      {formatINR(p.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="catalog" className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Products ({products.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold">{p.name}</div>
                    <div className="text-slate-500">
                      SKU: {p.sku} • HSN: {p.hsnCode || "—"} • GST: {p.taxRate}%
                    </div>
                  </div>
                  <div className="font-bold">{formatINR(p.price)}</div>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Services ({services.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {services.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-lg border p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold">{s.name}</div>
                    <div className="text-slate-500">
                      Code: {s.code} • SAC: {s.sacCode || "—"} • GST: {s.taxRate}%
                    </div>
                  </div>
                  <div className="font-bold">{formatINR(s.basePrice)}</div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* CREATE DOCUMENT MODAL */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Create GST Billing Document</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitDocument} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <Label>Document Type</Label>
                <NativeSelect
                  value={createKind}
                  onChange={(e) => setCreateKind(e.target.value as typeof createKind)}
                >
                  <option value="TAX_INVOICE">Tax Invoice (GST)</option>
                  <option value="PROFORMA">Proforma Invoice</option>
                  <option value="CREDIT_NOTE">Credit Note</option>
                  <option value="QUOTATION">Quotation</option>
                </NativeSelect>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Customer *</Label>
                <NativeSelect
                  required
                  value={selectedCustomerId}
                  onChange={(e) => handleCustomerSelect(e.target.value)}
                >
                  <option value="">Select customer...</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.customerCode} — {c.name} ({c.state || "KA"})
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Due / Valid Until</Label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isInterState}
                  onChange={(e) => setIsInterState(e.target.checked)}
                />
                <span>Inter-State Supply (Apply IGST instead of CGST + SGST)</span>
              </label>
              {createKind !== "QUOTATION" && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDraft}
                    onChange={(e) => setIsDraft(e.target.checked)}
                  />
                  <span>Save as Draft (do not post to ledger yet)</span>
                </label>
              )}
            </div>

            {/* Line Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Line Items</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setItems((prev) => [
                      ...prev,
                      {
                        name: "",
                        hsnSac: "",
                        quantity: 1,
                        unit: "UNIT",
                        rate: 0,
                        discountPercent: 0,
                        taxRate: 18,
                      },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Add Row
                </Button>
              </div>

              {items.map((it, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 sm:grid-cols-12 items-end rounded-lg border bg-slate-50 p-2.5"
                >
                  <div className="sm:col-span-4 space-y-1">
                    <NativeSelect
                      className="h-8 text-xs mb-1"
                      onChange={(e) => applyCatalogItem(idx, e.target.value)}
                      defaultValue=""
                    >
                      <option value="">Quick pick from catalog...</option>
                      {products.map((p) => (
                        <option key={p.id} value={`P:${p.id}`}>
                          [Product] {p.name} (₹{p.price})
                        </option>
                      ))}
                      {services.map((s) => (
                        <option key={s.id} value={`S:${s.id}`}>
                          [Service] {s.name} (₹{s.basePrice})
                        </option>
                      ))}
                    </NativeSelect>
                    <Input
                      required
                      placeholder="Item name *"
                      className="h-8 text-xs"
                      value={it.name}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, name: e.target.value } : row
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="text-[10px]">HSN/SAC</Label>
                    <Input
                      className="h-8 text-xs"
                      value={it.hsnSac || ""}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, hsnSac: e.target.value } : row
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <Label className="text-[10px]">Qty</Label>
                    <Input
                      type="number"
                      min="1"
                      className="h-8 text-xs"
                      value={it.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, quantity: Number(e.target.value) }
                              : row
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="text-[10px]">Rate (₹)</Label>
                    <Input
                      type="number"
                      min="0"
                      className="h-8 text-xs"
                      value={it.rate}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, rate: Number(e.target.value) } : row
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <Label className="text-[10px]">Disc %</Label>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      className="h-8 text-xs"
                      value={it.discountPercent || 0}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, discountPercent: Number(e.target.value) }
                              : row
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <Label className="text-[10px]">GST %</Label>
                    <Input
                      type="number"
                      className="h-8 text-xs"
                      value={it.taxRate ?? 18}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, taxRate: Number(e.target.value) }
                              : row
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-1 text-right">
                    {items.length > 1 && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() =>
                          setItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 items-start">
              <div className="space-y-2">
                <div className="space-y-1">
                  <Label>Extra Discount (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={extraDiscount}
                    onChange={(e) => setExtraDiscount(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Notes</Label>
                  <Textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>

              <div className="rounded-xl border bg-slate-50 p-4 text-sm space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-600">Taxable Value</span>
                  <span className="font-medium">{formatINR(liveTotals.taxableAmount)}</span>
                </div>
                {isInterState ? (
                  <div className="flex justify-between">
                    <span className="text-slate-600">IGST</span>
                    <span>{formatINR(liveTotals.igstAmount)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-600">CGST</span>
                      <span>{formatINR(liveTotals.cgstAmount)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">SGST</span>
                      <span>{formatINR(liveTotals.sgstAmount)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-600">Round Off</span>
                  <span>{liveTotals.roundOff.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 text-base font-bold text-slate-900">
                  <span>Grand Total</span>
                  <span>{formatINR(liveTotals.grandTotal)}</span>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button type="submit" size="lg">
                Save &amp; Generate
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* INVOICE PREVIEW & ACTIONS MODAL */}
      <Dialog open={Boolean(previewInv)} onOpenChange={(o) => !o && setPreviewInv(null)}>
        <DialogContent className="max-w-3xl">
          {previewInv && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 no-print">
                <DialogTitle>{previewInv.invoiceNumber}</DialogTitle>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => downloadInvoicePdf(previewInv)}>
                    <FileDown className="h-4 w-4" /> PDF
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => window.print()}>
                    <Printer className="h-4 w-4" /> Print
                  </Button>
                  <Button
                    size="sm"
                    variant="success"
                    onClick={() => runInvoiceAction(previewInv, "send_whatsapp")}
                  >
                    <MessageCircle className="h-4 w-4" /> WhatsApp
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => runInvoiceAction(previewInv, "send_email")}
                  >
                    <Mail className="h-4 w-4" /> Email
                  </Button>
                  {toNumber(previewInv.balanceDue) > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => runInvoiceAction(previewInv, "create_razorpay_link")}
                    >
                      <Link2 className="h-4 w-4" /> Razorpay Link
                    </Button>
                  )}
                  {previewInv.status === "DRAFT" && (
                    <Button
                      size="sm"
                      onClick={() => runInvoiceAction(previewInv, "finalize_draft")}
                    >
                      Finalize &amp; Post
                    </Button>
                  )}
                  {canDeleteInvoice && previewInv.status !== "CANCELLED" && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => runInvoiceAction(previewInv, "cancel")}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </div>

              <div className="space-y-4 text-sm">
                <div className="flex justify-between">
                  <div>
                    <div className="text-lg font-bold">{business.companyName}</div>
                    <div className="text-xs text-slate-500">
                      {business.address}, {business.city} | GSTIN: {business.gstin}
                    </div>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-bold text-base">{previewInv.invoiceNumber}</div>
                    <div>Date: {formatDate(previewInv.invoiceDate)}</div>
                    <div>Due: {formatDate(previewInv.dueDate)}</div>
                  </div>
                </div>

                <div className="rounded-lg bg-slate-50 p-3 text-xs">
                  <div className="font-semibold">Bill To: {previewInv.customer.name}</div>
                  <div>
                    {previewInv.customer.phone} • GSTIN:{" "}
                    {previewInv.customer.gstin || "Unregistered"} • Place of Supply:{" "}
                    {previewInv.placeOfSupply}
                  </div>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>HSN/SAC</TableHead>
                      <TableHead>Qty</TableHead>
                      <TableHead>Rate</TableHead>
                      <TableHead>GST</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewInv.items.map((it) => (
                      <TableRow key={it.id}>
                        <TableCell className="text-xs font-medium">{it.name}</TableCell>
                        <TableCell className="text-xs">{it.hsnSac || "—"}</TableCell>
                        <TableCell className="text-xs">
                          {it.quantity} {it.unit}
                        </TableCell>
                        <TableCell className="text-xs">{formatINR(it.rate)}</TableCell>
                        <TableCell className="text-xs">{it.taxRate}%</TableCell>
                        <TableCell className="text-right text-xs font-semibold">
                          {formatINR(it.totalAmount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <div className="flex justify-between items-end pt-2 border-t text-xs">
                  <div className="text-slate-500 space-y-1">
                    <div>
                      Bank: {invSettings.bankName} • A/C {invSettings.bankAccountNumber} • IFSC{" "}
                      {invSettings.bankIfsc}
                    </div>
                    {previewInv.razorpayPaymentLink && (
                      <div>
                        Pay Online:{" "}
                        <a
                          href={previewInv.razorpayPaymentLink}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 underline"
                        >
                          {previewInv.razorpayPaymentLink}
                        </a>
                      </div>
                    )}
                  </div>
                  <div className="text-right space-y-1">
                    <div>Taxable: {formatINR(previewInv.taxableAmount)}</div>
                    {previewInv.isInterState ? (
                      <div>IGST: {formatINR(previewInv.igstAmount)}</div>
                    ) : (
                      <div>
                        CGST: {formatINR(previewInv.cgstAmount)} | SGST:{" "}
                        {formatINR(previewInv.sgstAmount)}
                      </div>
                    )}
                    <div className="text-base font-bold">
                      Grand Total: {formatINR(previewInv.grandTotal)}
                    </div>
                    <div className="text-amber-700 font-semibold">
                      Balance Due: {formatINR(previewInv.balanceDue)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* RECORD PAYMENT MODAL */}
      <Dialog open={Boolean(payInv)} onOpenChange={(o) => !o && setPayInv(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Payment — {payInv?.invoiceNumber}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRecordPayment} className="space-y-3">
            <div className="space-y-1">
              <Label>Amount Received (₹) *</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Payment Method</Label>
                <NativeSelect
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                >
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT/IMPS)</option>
                  <option value="CASH">Cash</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CARD">Card</option>
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>UTR / Reference #</Label>
                <Input
                  placeholder="Optional"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={payWa}
                onChange={(e) => setPayWa(e.target.checked)}
              />
              <span>Send WhatsApp payment confirmation receipt</span>
            </label>
            <DialogFooter>
              <Button type="submit">Record &amp; Post to Ledger</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
