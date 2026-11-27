"use client";

import { useState } from "react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FileDown, MessageCircle, Loader2 } from "lucide-react";

export function CustomerStatementActions({
  customer,
  ledgerRows,
  outstandingBalance,
}: {
  customer: {
    id: string;
    customerCode: string;
    name: string;
    phone: string;
    gstin: string | null;
  };
  ledgerRows: Array<{
    date: string;
    ref: string;
    description: string;
    debit: number;
    credit: number;
    balance: number;
  }>;
  outstandingBalance: number;
}) {
  const [sending, setSending] = useState(false);

  function downloadPdf() {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("ND Electronics — Customer Account Statement", 14, 18);
    doc.setFontSize(10);
    doc.text(`Customer: ${customer.name} (${customer.customerCode})`, 14, 26);
    doc.text(`Phone: ${customer.phone}  |  GSTIN: ${customer.gstin || "N/A"}`, 14, 32);
    doc.text(
      `Closing Outstanding Balance: Rs. ${outstandingBalance.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
      })}`,
      14,
      38
    );

    autoTable(doc, {
      startY: 45,
      head: [["Date", "Reference", "Particulars", "Debit (Rs.)", "Credit (Rs.)", "Balance (Rs.)"]],
      body: ledgerRows.map((r) => [
        r.date,
        r.ref,
        r.description,
        r.debit > 0 ? r.debit.toFixed(2) : "-",
        r.credit > 0 ? r.credit.toFixed(2) : "-",
        r.balance.toFixed(2),
      ]),
    });

    doc.save(`${customer.customerCode}-statement.pdf`);
    toast.success("Customer statement PDF downloaded");
  }

  async function sendWhatsAppReminder() {
    setSending(true);
    try {
      const res = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: customer.id,
          recipientPhone: customer.phone,
          templateSlug: "payment-reminder",
          variables: {
            customer_name: customer.name,
            invoice_number: "Account Balance",
            amount: outstandingBalance.toFixed(2),
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("WhatsApp payment reminder sent!");
      } else {
        toast.info(data.message || "Reminder logged as QUEUED (configure WhatsApp Cloud API in .env).");
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" onClick={downloadPdf}>
        <FileDown className="h-4 w-4" /> Download PDF Statement
      </Button>
      {outstandingBalance > 0 && (
        <Button variant="success" onClick={sendWhatsAppReminder} disabled={sending}>
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <MessageCircle className="h-4 w-4" />
          )}
          Send WhatsApp Reminder
        </Button>
      )}
    </div>
  );
}
