import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireAuth } from "@/lib/auth";
import { formatDate, formatINR, toNumber } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowLeft, Phone, Mail, MapPin, ShieldCheck } from "lucide-react";
import { CustomerStatementActions } from "@/components/customers/CustomerStatementActions";

export const dynamic = "force-dynamic";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAuth("/admin/login");
  if (!hasPermission(user, "customers.view")) {
    redirect("/admin/dashboard");
  }

  const { id } = await params;
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      invoices: {
        where: { deletedAt: null, status: { not: "CANCELLED" } },
        orderBy: { invoiceDate: "asc" },
      },
      payments: {
        where: { status: "COMPLETED" },
        orderBy: { paymentDate: "asc" },
      },
      convertedLeads: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
      },
      warrantyRecords: {
        orderBy: { warrantyExpiry: "asc" },
      },
    },
  });

  if (!customer || customer.deletedAt) {
    notFound();
  }

  const opening =
    customer.balanceType === "DEBIT"
      ? toNumber(customer.openingBalance)
      : -toNumber(customer.openingBalance);

  // Build chronological Khatabook ledger
  const rawEvents: Array<{
    sortDate: number;
    date: string;
    ref: string;
    description: string;
    debit: number;
    credit: number;
  }> = [];

  for (const inv of customer.invoices) {
    if (inv.docType === "PROFORMA") continue;
    const amt = toNumber(inv.grandTotal);
    rawEvents.push({
      sortDate: inv.invoiceDate.getTime(),
      date: formatDate(inv.invoiceDate),
      ref: inv.invoiceNumber,
      description:
        inv.docType === "CREDIT_NOTE"
          ? `Credit Note (${inv.invoiceNumber})`
          : `Tax Invoice (${inv.invoiceNumber})`,
      debit: inv.docType === "CREDIT_NOTE" ? 0 : amt,
      credit: inv.docType === "CREDIT_NOTE" ? amt : 0,
    });
  }

  for (const pay of customer.payments) {
    rawEvents.push({
      sortDate: pay.paymentDate.getTime(),
      date: formatDate(pay.paymentDate),
      ref: pay.receiptNumber,
      description: `Payment Received (${pay.method}${
        pay.referenceNumber ? ` • ${pay.referenceNumber}` : ""
      })`,
      debit: 0,
      credit: toNumber(pay.amount),
    });
  }

  rawEvents.sort((a, b) => a.sortDate - b.sortDate);

  let running = opening;
  const ledgerRows = [
    {
      date: formatDate(customer.createdAt),
      ref: "OPENING",
      description: "Opening Balance",
      debit: opening > 0 ? opening : 0,
      credit: opening < 0 ? Math.abs(opening) : 0,
      balance: running,
    },
    ...rawEvents.map((ev) => {
      running = running + ev.debit - ev.credit;
      return { ...ev, balance: running };
    }),
  ];

  const totalDebit = ledgerRows.reduce((s, r) => s + r.debit, 0);
  const totalCredit = ledgerRows.reduce((s, r) => s + r.credit, 0);
  const outstandingBalance = running;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/customers">
              <ArrowLeft className="h-4 w-4" /> Customers
            </Link>
          </Button>
          <div>
            <span className="font-mono text-xs font-bold text-blue-600">
              {customer.customerCode}
            </span>
            <h1 className="text-2xl font-bold text-slate-900">{customer.name}</h1>
          </div>
        </div>

        <CustomerStatementActions
          customer={{
            id: customer.id,
            customerCode: customer.customerCode,
            name: customer.name,
            phone: customer.phone,
            gstin: customer.gstin,
          }}
          ledgerRows={ledgerRows}
          outstandingBalance={outstandingBalance}
        />
      </div>

      {/* Khatabook Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Opening Balance</div>
            <div className="text-lg font-bold mt-1">{formatINR(opening)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Total Debit (Billed)</div>
            <div className="text-lg font-bold mt-1 text-slate-900">
              {formatINR(totalDebit)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Total Credit (Received)</div>
            <div className="text-lg font-bold mt-1 text-emerald-600">
              {formatINR(totalCredit)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Outstanding Balance</div>
            <div
              className={`text-lg font-bold mt-1 ${
                outstandingBalance > 0 ? "text-red-600" : "text-emerald-600"
              }`}
            >
              {formatINR(outstandingBalance)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Total Invoices / Queries</div>
            <div className="text-lg font-bold mt-1">
              {customer.invoices.length} / {customer.convertedLeads.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Contact & GST Info */}
      <Card>
        <CardContent className="p-5 flex flex-wrap gap-6 text-sm text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <Phone className="h-4 w-4 text-blue-600" /> {customer.phone}
          </span>
          {customer.email && (
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-4 w-4 text-blue-600" /> {customer.email}
            </span>
          )}
          {customer.address && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-blue-600" /> {customer.address},{" "}
              {customer.city} {customer.state}
            </span>
          )}
          <span className="font-mono text-xs bg-slate-100 px-2.5 py-1 rounded">
            GSTIN: {customer.gstin || "Unregistered"}
          </span>
        </CardContent>
      </Card>

      {/* Khatabook Customer Ledger */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Customer Khatabook Ledger Statement
          </CardTitle>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Ref #</TableHead>
              <TableHead>Particulars</TableHead>
              <TableHead className="text-right">Debit (You Gave)</TableHead>
              <TableHead className="text-right">Credit (You Got)</TableHead>
              <TableHead className="text-right">Running Balance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ledgerRows.map((row, idx) => (
              <TableRow key={idx}>
                <TableCell className="text-xs">{row.date}</TableCell>
                <TableCell className="font-mono text-xs font-semibold">
                  {row.ref}
                </TableCell>
                <TableCell className="text-sm">{row.description}</TableCell>
                <TableCell className="text-right text-red-600 font-medium">
                  {row.debit > 0 ? formatINR(row.debit) : "—"}
                </TableCell>
                <TableCell className="text-right text-emerald-600 font-medium">
                  {row.credit > 0 ? formatINR(row.credit) : "—"}
                </TableCell>
                <TableCell className="text-right font-bold">
                  {formatINR(row.balance)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* Invoices, Queries & Warranties */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invoice History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {customer.invoices.length === 0 ? (
              <p className="text-xs text-slate-500">No invoices yet.</p>
            ) : (
              customer.invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between rounded-lg border p-3 text-xs"
                >
                  <div>
                    <div className="font-mono font-bold text-blue-600">
                      {inv.invoiceNumber}
                    </div>
                    <div className="text-slate-500">
                      {formatDate(inv.invoiceDate)} • Due {formatDate(inv.dueDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">{formatINR(inv.grandTotal)}</div>
                    <Badge variant={inv.status === "PAID" ? "success" : "warning"}>
                      {inv.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-blue-600" /> Query &amp; Warranty History
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {customer.convertedLeads.map((l) => (
              <div key={l.id} className="rounded-lg border p-3 text-xs">
                <div className="font-semibold">
                  {l.leadCode} — {l.subject || l.productInterest}
                </div>
                <div className="text-slate-500 mt-0.5">{l.queryDetails}</div>
              </div>
            ))}
            {customer.warrantyRecords.map((w) => (
              <div
                key={w.id}
                className="rounded-lg border border-blue-100 bg-blue-50/40 p-3 text-xs"
              >
                <div className="font-semibold text-slate-900">
                  Warranty: {w.productName} {w.serialNumber ? `(S/N: ${w.serialNumber})` : ""}
                </div>
                <div className="text-slate-600 mt-0.5">
                  Expires: {formatDate(w.warrantyExpiry)} • Status: {w.status}
                </div>
              </div>
            ))}
            {customer.convertedLeads.length === 0 &&
              customer.warrantyRecords.length === 0 && (
                <p className="text-xs text-slate-500">No linked queries or warranties.</p>
              )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
