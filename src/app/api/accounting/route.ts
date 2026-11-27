import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission } from "@/lib/auth";
import {
  ensureSystemAccounts,
  postDoubleEntry,
  recordExpenseAccounting,
} from "@/lib/accounting";
import { generateCode, toNumber } from "@/lib/utils";
import { logActivity } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiPermission("accounting.view");
  if (auth.error) return auth.error;

  const [
    accounts,
    ledgerEntries,
    expenses,
    expenseCategories,
    vendors,
    otherIncomes,
    invoices,
    payments,
    customers,
  ] = await Promise.all([
    prisma.account.findMany({ orderBy: { code: "asc" } }),
    prisma.ledgerEntry.findMany({
      include: {
        account: { select: { code: true, name: true, type: true } },
        customer: { select: { name: true, customerCode: true } },
      },
      orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
      take: 150,
    }),
    prisma.expense.findMany({
      where: { deletedAt: null },
      include: {
        category: { select: { id: true, name: true, color: true } },
        vendor: { select: { id: true, name: true } },
      },
      orderBy: { expenseDate: "desc" },
    }),
    prisma.expenseCategory.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.vendor.findMany({ orderBy: { name: "asc" } }),
    prisma.otherIncome.findMany({ orderBy: { incomeDate: "desc" } }),
    prisma.invoice.findMany({
      where: { deletedAt: null, docType: "TAX_INVOICE", status: { not: "CANCELLED" } },
      include: { customer: { select: { name: true, customerCode: true } } },
    }),
    prisma.payment.findMany({
      where: { status: "COMPLETED" },
    }),
    prisma.customer.findMany({
      where: { deletedAt: null },
      include: {
        invoices: {
          where: { deletedAt: null, docType: "TAX_INVOICE", status: { not: "CANCELLED" } },
          select: { grandTotal: true, amountPaid: true, balanceDue: true },
        },
      },
    }),
  ]);

  // Accrual Profit & Loss & Sales Breakdown
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfYear = new Date(now.getFullYear(), 0, 1);

  const dailySales = invoices
    .filter((i) => i.invoiceDate >= startOfDay)
    .reduce((s, i) => s + toNumber(i.grandTotal), 0);
  const monthlySales = invoices
    .filter((i) => i.invoiceDate >= startOfMonth)
    .reduce((s, i) => s + toNumber(i.grandTotal), 0);
  const yearlySales = invoices
    .filter((i) => i.invoiceDate >= startOfYear)
    .reduce((s, i) => s + toNumber(i.grandTotal), 0);

  const invoicedRevenueExclTax = invoices.reduce(
    (s, i) => s + toNumber(i.taxableAmount),
    0
  );
  const miscIncomeTotal = otherIncomes.reduce((s, i) => s + toNumber(i.amount), 0);
  const totalExpenses = expenses.reduce((s, e) => s + toNumber(e.totalAmount), 0);
  const cashCollected = payments.reduce((s, p) => s + toNumber(p.amount), 0);
  const outstandingReceivables = invoices.reduce(
    (s, i) => s + toNumber(i.balanceDue),
    0
  );

  // Tax Summary
  const taxSummary = {
    totalTaxable: invoicedRevenueExclTax,
    cgst: invoices.reduce((s, i) => s + toNumber(i.cgstAmount), 0),
    sgst: invoices.reduce((s, i) => s + toNumber(i.sgstAmount), 0),
    igst: invoices.reduce((s, i) => s + toNumber(i.igstAmount), 0),
  };

  const customerBalances = customers
    .map((c) => {
      const opening =
        c.balanceType === "DEBIT"
          ? toNumber(c.openingBalance)
          : -toNumber(c.openingBalance);
      const billed = c.invoices.reduce((s, i) => s + toNumber(i.grandTotal), 0);
      const paid = c.invoices.reduce((s, i) => s + toNumber(i.amountPaid), 0);
      const balance = opening + c.invoices.reduce((s, i) => s + toNumber(i.balanceDue), 0);
      return {
        id: c.id,
        customerCode: c.customerCode,
        name: c.name,
        phone: c.phone,
        billed,
        paid,
        balance,
      };
    })
    .filter((c) => c.billed > 0 || c.balance !== 0);

  return NextResponse.json({
    accounts,
    ledgerEntries,
    expenses,
    expenseCategories,
    vendors,
    otherIncomes,
    reports: {
      dailySales,
      monthlySales,
      yearlySales,
      invoicedRevenueExclTax,
      miscIncomeTotal,
      totalInvoicedInclTax: invoices.reduce((s, i) => s + toNumber(i.grandTotal), 0),
      cashCollected,
      outstandingReceivables,
      totalExpenses,
      netAccrualProfit: invoicedRevenueExclTax + miscIncomeTotal - totalExpenses,
      taxSummary,
      customerBalances,
    },
  });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission([
    "accounting.manage_expenses",
    "accounting.manage_accounts",
  ]);
  if (auth.error) return auth.error;

  const body = await request.json();

  if (body.kind === "expense") {
    const amount = Number(body.amount || 0);
    const taxAmount = Number(body.taxAmount || 0);
    const totalAmount = amount + taxAmount;

    const expense = await prisma.$transaction(async (tx) => {
      const created = await tx.expense.create({
        data: {
          expenseNumber: generateCode("EXP"),
          title: body.title,
          categoryId: body.categoryId,
          vendorId: body.vendorId || null,
          amount,
          taxAmount,
          totalAmount,
          expenseDate: body.expenseDate ? new Date(body.expenseDate) : new Date(),
          paymentMethod: body.paymentMethod || "BANK_TRANSFER",
          referenceNumber: body.referenceNumber || null,
          receiptUrl: body.receiptUrl || null,
          isRecurring: Boolean(body.isRecurring),
          recurrenceInterval: body.isRecurring ? body.recurrenceInterval || "MONTHLY" : null,
          notes: body.notes || null,
          createdById: auth.user.id,
        },
        include: { category: true, vendor: true },
      });

      await recordExpenseAccounting(tx, created, auth.user.id);
      return created;
    });

    await logActivity({
      userId: auth.user.id,
      action: "CREATE",
      module: "ACCOUNTING",
      entityType: "Expense",
      entityId: expense.id,
      summary: `Recorded expense ${expense.expenseNumber}: ${expense.title} (₹${totalAmount})`,
    });

    return NextResponse.json({ expense }, { status: 201 });
  }

  if (body.kind === "other_income") {
    const amount = Number(body.amount || 0);
    const income = await prisma.$transaction(async (tx) => {
      const accounts = await ensureSystemAccounts(tx);
      const created = await tx.otherIncome.create({
        data: {
          incomeNumber: generateCode("INC"),
          title: body.title,
          source: body.source || "Scrap / Misc",
          amount,
          incomeDate: body.incomeDate ? new Date(body.incomeDate) : new Date(),
          paymentMethod: body.paymentMethod || "BANK_TRANSFER",
          referenceNumber: body.referenceNumber || null,
          notes: body.notes || null,
          createdById: auth.user.id,
        },
      });
      const cashOrBankId =
        created.paymentMethod === "CASH" ? accounts["1001"].id : accounts["1002"].id;
      await postDoubleEntry(tx, {
        entryDate: created.incomeDate,
        debitAccountId: cashOrBankId,
        creditAccountId: accounts["4002"].id,
        amount,
        description: `Other Income ${created.incomeNumber}: ${created.title}`,
        referenceType: "OTHER_INCOME",
        referenceId: created.id,
        createdById: auth.user.id,
      });
      return created;
    });
    return NextResponse.json({ income }, { status: 201 });
  }

  if (body.kind === "expense_category") {
    const cat = await prisma.expenseCategory.create({
      data: { name: body.name, color: body.color || "#2563eb" },
    });
    return NextResponse.json({ category: cat }, { status: 201 });
  }

  if (body.kind === "vendor") {
    const vendor = await prisma.vendor.create({
      data: {
        name: body.name,
        phone: body.phone || null,
        email: body.email || null,
        gstin: body.gstin || null,
      },
    });
    return NextResponse.json({ vendor }, { status: 201 });
  }

  return NextResponse.json({ error: "Unknown kind" }, { status: 400 });
}
