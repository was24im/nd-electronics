import { Prisma } from "@prisma/client";
import { toNumber, generateCode } from "@/lib/utils";

export interface LineItemInput {
  productId?: string | null;
  serviceId?: string | null;
  name: string;
  description?: string | null;
  hsnSac?: string | null;
  quantity: number;
  unit?: string;
  rate: number;
  discountPercent?: number;
  taxRate?: number;
}

export interface ComputedLineItem extends LineItemInput {
  unit: string;
  discountPercent: number;
  taxRate: number;
  lineSubtotal: number;
  discountAmount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
}

export interface ComputedDocumentTotals {
  items: ComputedLineItem[];
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  roundOff: number;
  grandTotal: number;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Indian GST computation:
 * - Intra-state (businessStateCode === customerStateCode or !isInterState): splits GST 50/50 into CGST and SGST.
 * - Inter-state (isInterState === true): applies full rate as IGST.
 */
export function computeGstDocumentTotals(
  rawItems: LineItemInput[],
  isInterState: boolean,
  extraDiscount = 0
): ComputedDocumentTotals {
  let subtotal = 0;
  let itemDiscountTotal = 0;
  let taxableAmountTotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  const items: ComputedLineItem[] = rawItems.map((item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const rate = Math.max(0, Number(item.rate) || 0);
    const discountPct = Math.min(100, Math.max(0, Number(item.discountPercent) || 0));
    const taxRate = Math.max(0, Number(item.taxRate ?? 18));

    const lineGross = round2(qty * rate);
    const lineDiscount = round2((lineGross * discountPct) / 100);
    const taxable = round2(lineGross - lineDiscount);

    let cgst = 0;
    let sgst = 0;
    let igst = 0;

    if (isInterState) {
      igst = round2((taxable * taxRate) / 100);
    } else {
      const halfRate = taxRate / 2;
      cgst = round2((taxable * halfRate) / 100);
      sgst = round2((taxable * halfRate) / 100);
    }

    const total = round2(taxable + cgst + sgst + igst);

    subtotal += lineGross;
    itemDiscountTotal += lineDiscount;
    taxableAmountTotal += taxable;
    cgstTotal += cgst;
    sgstTotal += sgst;
    igstTotal += igst;

    return {
      ...item,
      unit: item.unit || "PCS",
      discountPercent: discountPct,
      taxRate,
      lineSubtotal: lineGross,
      discountAmount: lineDiscount,
      taxableAmount: taxable,
      cgstAmount: cgst,
      sgstAmount: sgst,
      igstAmount: igst,
      totalAmount: total,
    };
  });

  const safeExtraDiscount = Math.max(0, round2(extraDiscount));
  const netTaxable = Math.max(0, round2(taxableAmountTotal - safeExtraDiscount));
  const scale = taxableAmountTotal > 0 ? netTaxable / taxableAmountTotal : 1;

  const finalCgst = round2(cgstTotal * scale);
  const finalSgst = round2(sgstTotal * scale);
  const finalIgst = round2(igstTotal * scale);

  const exactGrand = round2(netTaxable + finalCgst + finalSgst + finalIgst);
  const roundedGrand = Math.round(exactGrand);
  const roundOff = round2(roundedGrand - exactGrand);

  return {
    items,
    subtotal: round2(subtotal),
    discountAmount: round2(itemDiscountTotal + safeExtraDiscount),
    taxableAmount: netTaxable,
    cgstAmount: finalCgst,
    sgstAmount: finalSgst,
    igstAmount: finalIgst,
    roundOff,
    grandTotal: roundedGrand,
  };
}

/**
 * Ensures core Chart of Accounts exist inside a transaction or directly.
 */
export async function ensureSystemAccounts(tx: Prisma.TransactionClient) {
  const defaults = [
    { code: "1001", name: "Cash in Hand", type: "ASSET" as const, subType: "CASH", isSystem: true },
    { code: "1002", name: "Business Bank Account", type: "ASSET" as const, subType: "BANK", isSystem: true },
    { code: "1100", name: "Accounts Receivable (Debtors)", type: "ASSET" as const, subType: "RECEIVABLE", isSystem: true },
    { code: "2100", name: "Output GST Payable", type: "LIABILITY" as const, subType: "TAX", isSystem: true },
    { code: "4001", name: "Sales & Service Revenue", type: "INCOME" as const, subType: "SALES", isSystem: true },
    { code: "4002", name: "Other Business Income", type: "INCOME" as const, subType: "OTHER_INCOME", isSystem: true },
    { code: "5001", name: "Operating Expenses", type: "EXPENSE" as const, subType: "OPERATING_EXPENSE", isSystem: true },
  ];

  const map: Record<string, { id: string; code: string; currentBalance: Prisma.Decimal }> = {};
  for (const acc of defaults) {
    const existing = await tx.account.findUnique({ where: { code: acc.code } });
    if (existing) {
      map[acc.code] = existing;
    } else {
      const created = await tx.account.create({ data: acc });
      map[acc.code] = created;
    }
  }
  return map;
}

/**
 * Double-entry posting helper:
 * Asset & Expense accounts increase on DEBIT and decrease on CREDIT.
 * Liability, Equity & Income accounts increase on CREDIT and decrease on DEBIT.
 */
export async function postDoubleEntry(
  tx: Prisma.TransactionClient,
  params: {
    entryDate: Date;
    debitAccountId: string;
    creditAccountId: string;
    amount: number;
    description: string;
    referenceType: string;
    referenceId: string;
    customerId?: string | null;
    vendorId?: string | null;
    invoiceId?: string | null;
    paymentId?: string | null;
    expenseId?: string | null;
    createdById?: string | null;
  }
) {
  if (params.amount <= 0) return;

  const entryNumber = generateCode("JRN");

  const debitAcc = await tx.account.findUniqueOrThrow({ where: { id: params.debitAccountId } });
  const creditAcc = await tx.account.findUniqueOrThrow({ where: { id: params.creditAccountId } });

  const debitIncrease = debitAcc.type === "ASSET" || debitAcc.type === "EXPENSE";
  const newDebitBal = round2(
    toNumber(debitAcc.currentBalance) + (debitIncrease ? params.amount : -params.amount)
  );

  const creditIncrease =
    creditAcc.type === "LIABILITY" || creditAcc.type === "EQUITY" || creditAcc.type === "INCOME";
  const newCreditBal = round2(
    toNumber(creditAcc.currentBalance) + (creditIncrease ? params.amount : -params.amount)
  );

  await tx.account.update({
    where: { id: debitAcc.id },
    data: { currentBalance: newDebitBal },
  });
  await tx.account.update({
    where: { id: creditAcc.id },
    data: { currentBalance: newCreditBal },
  });

  await tx.ledgerEntry.createMany({
    data: [
      {
        entryNumber,
        entryDate: params.entryDate,
        accountId: debitAcc.id,
        customerId: params.customerId ?? null,
        vendorId: params.vendorId ?? null,
        invoiceId: params.invoiceId ?? null,
        paymentId: params.paymentId ?? null,
        expenseId: params.expenseId ?? null,
        debit: params.amount,
        credit: 0,
        balanceAfter: newDebitBal,
        description: params.description,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        createdById: params.createdById ?? null,
      },
      {
        entryNumber,
        entryDate: params.entryDate,
        accountId: creditAcc.id,
        customerId: params.customerId ?? null,
        vendorId: params.vendorId ?? null,
        invoiceId: params.invoiceId ?? null,
        paymentId: params.paymentId ?? null,
        expenseId: params.expenseId ?? null,
        debit: 0,
        credit: params.amount,
        balanceAfter: newCreditBal,
        description: params.description,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        createdById: params.createdById ?? null,
      },
    ],
  });
}

export async function recordInvoiceAccounting(
  tx: Prisma.TransactionClient,
  invoice: {
    id: string;
    invoiceNumber: string;
    docType: string;
    invoiceDate: Date;
    customerId: string;
    taxableAmount: Prisma.Decimal | number;
    cgstAmount: Prisma.Decimal | number;
    sgstAmount: Prisma.Decimal | number;
    igstAmount: Prisma.Decimal | number;
    roundOff: Prisma.Decimal | number;
    grandTotal: Prisma.Decimal | number;
  },
  userId?: string | null
) {
  if (invoice.docType === "PROFORMA") return;
  const accounts = await ensureSystemAccounts(tx);

  const taxable = toNumber(invoice.taxableAmount) + toNumber(invoice.roundOff);
  const tax =
    toNumber(invoice.cgstAmount) +
    toNumber(invoice.sgstAmount) +
    toNumber(invoice.igstAmount);

  if (invoice.docType === "CREDIT_NOTE") {
    if (taxable > 0) {
      await postDoubleEntry(tx, {
        entryDate: invoice.invoiceDate,
        debitAccountId: accounts["4001"].id,
        creditAccountId: accounts["1100"].id,
        amount: round2(taxable),
        description: `Credit Note ${invoice.invoiceNumber} (Revenue Reversal)`,
        referenceType: "CREDIT_NOTE",
        referenceId: invoice.id,
        customerId: invoice.customerId,
        invoiceId: invoice.id,
        createdById: userId,
      });
    }
    if (tax > 0) {
      await postDoubleEntry(tx, {
        entryDate: invoice.invoiceDate,
        debitAccountId: accounts["2100"].id,
        creditAccountId: accounts["1100"].id,
        amount: round2(tax),
        description: `Credit Note ${invoice.invoiceNumber} (GST Reversal)`,
        referenceType: "CREDIT_NOTE",
        referenceId: invoice.id,
        customerId: invoice.customerId,
        invoiceId: invoice.id,
        createdById: userId,
      });
    }
    return;
  }

  // TAX_INVOICE: Debit Accounts Receivable, Credit Sales Revenue & Output GST
  if (taxable > 0) {
    await postDoubleEntry(tx, {
      entryDate: invoice.invoiceDate,
      debitAccountId: accounts["1100"].id,
      creditAccountId: accounts["4001"].id,
      amount: round2(taxable),
      description: `Invoice ${invoice.invoiceNumber} - Sales/Service Revenue`,
      referenceType: "INVOICE",
      referenceId: invoice.id,
      customerId: invoice.customerId,
      invoiceId: invoice.id,
      createdById: userId,
    });
  }
  if (tax > 0) {
    await postDoubleEntry(tx, {
      entryDate: invoice.invoiceDate,
      debitAccountId: accounts["1100"].id,
      creditAccountId: accounts["2100"].id,
      amount: round2(tax),
      description: `Invoice ${invoice.invoiceNumber} - Output GST`,
      referenceType: "INVOICE",
      referenceId: invoice.id,
      customerId: invoice.customerId,
      invoiceId: invoice.id,
      createdById: userId,
    });
  }
}

export async function recordPaymentAccounting(
  tx: Prisma.TransactionClient,
  payment: {
    id: string;
    receiptNumber: string;
    paymentDate: Date;
    amount: Prisma.Decimal | number;
    method: string;
    customerId: string;
    invoiceId?: string | null;
    accountId?: string | null;
  },
  userId?: string | null
) {
  const accounts = await ensureSystemAccounts(tx);
  const cashOrBankId =
    payment.accountId ||
    (payment.method === "CASH" ? accounts["1001"].id : accounts["1002"].id);

  await postDoubleEntry(tx, {
    entryDate: payment.paymentDate,
    debitAccountId: cashOrBankId,
    creditAccountId: accounts["1100"].id,
    amount: round2(toNumber(payment.amount)),
    description: `Payment Receipt ${payment.receiptNumber} (${payment.method})`,
    referenceType: "PAYMENT",
    referenceId: payment.id,
    customerId: payment.customerId,
    invoiceId: payment.invoiceId ?? null,
    paymentId: payment.id,
    createdById: userId,
  });
}

export async function recordExpenseAccounting(
  tx: Prisma.TransactionClient,
  expense: {
    id: string;
    expenseNumber: string;
    title: string;
    expenseDate: Date;
    totalAmount: Prisma.Decimal | number;
    paymentMethod: string;
    vendorId?: string | null;
    accountId?: string | null;
  },
  userId?: string | null
) {
  const accounts = await ensureSystemAccounts(tx);
  const cashOrBankId =
    expense.accountId ||
    (expense.paymentMethod === "CASH" ? accounts["1001"].id : accounts["1002"].id);

  await postDoubleEntry(tx, {
    entryDate: expense.expenseDate,
    debitAccountId: accounts["5001"].id,
    creditAccountId: cashOrBankId,
    amount: round2(toNumber(expense.totalAmount)),
    description: `Expense ${expense.expenseNumber}: ${expense.title}`,
    referenceType: "EXPENSE",
    referenceId: expense.id,
    vendorId: expense.vendorId ?? null,
    expenseId: expense.id,
    createdById: userId,
  });
}
