/**
 * Field-level mappers between the frontend billing domain shapes
 * (`src/features/billing/schemas/*`, major-unit money, lowercase enums)
 * and the Droo-server finance REST API (`/finance/*`, integer minor units
 * — halalas/cents — UPPERCASE enums, paginated `{records}` lists).
 *
 * Backend contract facts these mappers encode (verified against
 * Droo-server `src/finance/*` + `prisma/schema.prisma`, 2026-12-15):
 * - All money columns are `Int` minor units. Frontend amounts are major
 *   units (SAR). Write: `toMinor`, read: `fromMinor`.
 * - Create endpoints VALIDATE client totals against their own calculators.
 *   The safe integration is to OMIT totals and let the backend compute
 *   them (invoices: `calc.engine` — tax on pre-discount subtotal;
 *   bills: `calcBill` — discount as percent, tax after discount).
 * - Envelopes: `{success, data, message}`; lists are either a plain array
 *   or `{records, total, limit, offset}` inside `data`.
 * - Several FE-only fields have no backend column and are dropped on
 *   write (documented per entity below): invoice approval/share fields,
 *   bill `approvalStatus`/`projectId`/`costCenterId` header and item
 *   `accountId`, product `categoryId`, voucher `partyName` (stored in the
 *   first line description), zakat journal links.
 */
import type {
  Account,
  AccountSubType,
  AccountType as FeAccountType,
  CreateAccountDTO,
  UpdateAccountDTO,
} from "../schemas/account";
import { ACCOUNT_SUB_TYPES } from "../schemas/account";
import type { Bill, CreateBillDTO, UpdateBillDTO } from "../schemas/bill";
import type {
  CreateCreditNoteDTO,
  CreditNote,
  UpdateCreditNoteDTO,
} from "../schemas/credit-note";
import type {
  CreateInvoiceDTO,
  Invoice,
  UpdateInvoiceDTO,
} from "../schemas/invoice";
import type {
  CreateJournalEntryDTO,
  JournalEntry,
  JournalLine,
} from "../schemas/journal";
import type {
  CreatePaymentDTO,
  Payment,
} from "../schemas/payment";
import type {
  CreateProductDTO,
  Product,
  UpdateProductDTO,
} from "../schemas/product";
import type {
  CostCenter,
  CreateCostCenterDTO,
  UpdateCostCenterDTO,
} from "../schemas/cost-center";
import type { Voucher, CreateVoucherDTO } from "../schemas/voucher";
import type {
  CreateZakatRecordDTO,
  UpdateZakatRecordDTO,
  ZakatRecord,
} from "../schemas/zakat";
import type { BillingSettings } from "../schemas/settings";

/* ------------------------------------------------------------------ */
/* Money + dates                                                       */
/* ------------------------------------------------------------------ */

/** Major units (SAR) -> integer minor units (halalas). */
export function toMinor(value: unknown): number {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

/** Integer minor units (halalas) -> major units (SAR). */
export function fromMinor(value: unknown): number {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return 0;
  return n / 100;
}

/** Date | ISO string | undefined -> ISO string for JSON payloads. */
export function toIso(value?: Date | string | null): string | undefined {
  if (!value) return undefined;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** Any date-ish value -> Date (hooks ALSO run convertTimestampsToDates). */
export function toDate(value?: Date | string | null): Date | undefined {
  if (!value) return undefined;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Backend datetime -> `yyyy-mm-dd` string used by asset/fiscal schemas. */
export function toDateOnly(value?: Date | string | null): string | undefined {
  const d = toDate(value);
  return d ? d.toISOString().slice(0, 10) : undefined;
}

export function num(value: unknown, fallback = 0): number {
  const n = Number(value ?? fallback);
  return Number.isFinite(n) ? n : fallback;
}

export function str(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const s = String(value);
  return s.length ? s : undefined;
}

/* ------------------------------------------------------------------ */
/* Accounts                                                            */
/* ------------------------------------------------------------------ */

const FE_SUB_TYPES = new Set<string>(ACCOUNT_SUB_TYPES);

const ACCOUNT_TYPE_TO_BE: Record<string, string> = {
  asset: "ASSET",
  liability: "LIABILITY",
  equity: "EQUITY",
  income: "INCOME",
  expense: "EXPENSE",
};
const ACCOUNT_TYPE_FROM_BE: Record<string, FeAccountType> = {
  ASSET: "asset",
  LIABILITY: "liability",
  EQUITY: "equity",
  INCOME: "income",
  EXPENSE: "expense",
};

/**
 * Backend chart templates use coarse subTypes ("current", "operating", …).
 * The frontend accounting engine looks accounts up by FE subType
 * (`cash`, `bank`, `accounts_receivable`, …), so map BE -> FE by account
 * name first (works for both EN/AR seed names), then by type fallback.
 * FE-created accounts already carry FE subTypes and pass through (rule 1).
 */
export function beAccountSubTypeToFe(be: {
  subType?: string | null;
  name?: string | null;
  type?: string | null;
}): AccountSubType {
  const raw = be.subType ?? "";
  if (FE_SUB_TYPES.has(raw)) return raw as AccountSubType;

  const name = (be.name ?? "").toLowerCase();
  const has = (...needles: string[]) => needles.some((n) => name.includes(n));
  const type = be.type ?? "";

  if (has("zakat", "زكاة")) {
    return type === "LIABILITY" ? "zakat_payable" : "zakat_expense";
  }
  if (has("cash on hand", "صندوق")) return "cash";
  if (has("bank", "بنك", "مصرف")) return "bank";
  if (has("receivable", "مدين", "ذمم مدينة")) return "accounts_receivable";
  if (has("inventory", "مخزون", "بضاعة")) return "inventory";
  if (has("prepaid", "مدفوعة مقدم")) return "prepaid_expenses";
  if (has("accumulated depreciation", "مجمع إهلاك", "إهلاك متراكم")) return "fixed_asset";
  if (has("property, plant", "fixed asset", "ممتلكات", "معدات")) return "fixed_asset";
  if (has("share capital", "رأس المال", "راس المال")) return "share_capital";
  if (has("retained earning", "أرباح مبقاة", "ارباح مبقاة")) return "retained_earnings";
  if (has("vat", "قيمة مضافة", "ضريبة القيمة", "tax payable", "ضريبة مستحقة")) return "tax_payable";
  if (has("deferred revenue", "إيرادات مؤجلة", "ايرادات مؤجلة")) return "other_current_liability";
  if (has("trade payable", "accounts payable", "ذمم دائنة", "دائنون")) return "accounts_payable";
  if (has("accrued", "مستحقة")) return "accrued_expenses";
  if (has("service revenue", "إيرادات خدمات", "ايرادات خدمات")) return "service_revenue";
  if (has("sales", "revenue", "مبيعات", "إيرادات", "ايرادات الدخل")) {
    return type === "INCOME" ? "sales_revenue" : "other_income";
  }
  if (has("other income", "إيرادات أخرى")) return "other_income";
  if (has("cost of goods", "cogs", "تكلفة البضاعة")) return "cost_of_goods_sold";
  if (has("salaries", "salari", "رواتب", "أجور")) return "salary_expense";
  if (has("rent", "إيجار")) return "rent_expense";
  if (has("utilit", "مرافق", "كهرباء", "مياه")) return "utility_expense";
  if (has("depreciation", "إهلاك")) return "operating_expense";

  switch (type) {
    case "ASSET":
      return "current_asset";
    case "LIABILITY":
      return "current_liability";
    case "INCOME":
      return "operating_income";
    case "EXPENSE":
      return "operating_expense";
    case "EQUITY":
      return "equity";
    default:
      return "other_current_asset";
  }
}

export function beAccountToFe(a: any): Account {
  return {
    id: a.id,
    code: String(a.code ?? ""),
    name: a.name ?? "",
    type: ACCOUNT_TYPE_FROM_BE[a.type] ?? "asset",
    subType: beAccountSubTypeToFe(a),
    parentId: str(a.parentId),
    description: str(a.description),
    isActive: a.isActive ?? true,
    isSystemAccount: a.isSystemAccount ?? false,
    currency: a.currency ?? "SAR",
    currentBalance: fromMinor(a.currentBalance),
    reconcile: a.reconcile ?? false,
    allowManualEntries: a.allowManualEntries ?? true,
    deprecated: a.deprecated ?? false,
    createdAt: toDate(a.createdAt),
    updatedAt: toDate(a.updatedAt),
  };
}

export function feAccountToBeCreate(dto: CreateAccountDTO): Record<string, unknown> {
  return {
    code: dto.code,
    name: dto.name,
    type: ACCOUNT_TYPE_TO_BE[dto.type] ?? "ASSET",
    subType: dto.subType,
    parentId: dto.parentId || undefined,
    description: dto.description,
    isActive: dto.isActive ?? true,
    isSystemAccount: dto.isSystemAccount ?? false,
    currency: dto.currency ?? "SAR",
    currentBalance: toMinor(dto.currentBalance ?? 0),
    reconcile: dto.reconcile ?? false,
    allowManualEntries: dto.allowManualEntries ?? true,
    deprecated: dto.deprecated ?? false,
  };
}

export function feAccountToBeUpdate(patch: UpdateAccountDTO): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (patch.code !== undefined) body.code = patch.code;
  if (patch.name !== undefined) body.name = patch.name;
  if (patch.type !== undefined) body.type = ACCOUNT_TYPE_TO_BE[patch.type] ?? "ASSET";
  if (patch.subType !== undefined) body.subType = patch.subType;
  if (patch.parentId !== undefined) body.parentId = patch.parentId || null;
  if (patch.description !== undefined) body.description = patch.description;
  if (patch.isActive !== undefined) body.isActive = patch.isActive;
  if (patch.isSystemAccount !== undefined) body.isSystemAccount = patch.isSystemAccount;
  if (patch.currency !== undefined) body.currency = patch.currency;
  if (patch.currentBalance !== undefined) body.currentBalance = toMinor(patch.currentBalance);
  if (patch.reconcile !== undefined) body.reconcile = patch.reconcile;
  if (patch.allowManualEntries !== undefined) body.allowManualEntries = patch.allowManualEntries;
  if (patch.deprecated !== undefined) body.deprecated = patch.deprecated;
  return body;
}

/* ------------------------------------------------------------------ */
/* Invoices                                                            */
/* ------------------------------------------------------------------ */

export const INVOICE_STATUS_TO_BE: Record<string, string> = {
  draft: "DRAFT",
  pending: "PENDING",
  sent: "SENT",
  paid: "PAID",
  overdue: "OVERDUE",
  cancelled: "CANCELLED",
};
export const INVOICE_STATUS_FROM_BE: Record<string, Invoice["status"]> = {
  DRAFT: "draft",
  PENDING: "pending",
  SENT: "sent",
  PAID: "paid",
  OVERDUE: "overdue",
  CANCELLED: "cancelled",
};

export function beInvoiceItemToFe(item: any) {
  return {
    id: item.id,
    productId: str(item.productId),
    description: item.description ?? "",
    quantity: num(item.quantity, 1),
    unitPrice: fromMinor(item.unitPrice),
    taxRate: num(item.taxRate),
    taxRateId: undefined,
    discount: fromMinor(item.discount),
    total: fromMinor(item.total),
  };
}

export function beInvoiceToFe(inv: any): Invoice {
  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber ?? "",
    customerId: str(inv.customerId) ?? "",
    customerName: str(inv.customerName),
    status: INVOICE_STATUS_FROM_BE[inv.status] ?? "draft",
    issueDate: toDate(inv.issueDate) as Date,
    dueDate: toDate(inv.dueDate) as Date,
    items: (inv.items ?? []).map(beInvoiceItemToFe),
    subTotal: fromMinor(inv.subTotal),
    totalTax: fromMinor(inv.totalTax),
    totalDiscount: fromMinor(inv.totalDiscount),
    grandTotal: fromMinor(inv.grandTotal),
    amountPaid: fromMinor(inv.amountPaid),
    currency: inv.currency ?? "SAR",
    notes: str(inv.notes),
    termsAndConditions: str(inv.termsAndConditions),
    journalEntryId: str(inv.journalEntryId),
    createdAt: toDate(inv.createdAt),
    updatedAt: toDate(inv.updatedAt),
  } as Invoice;
}

/**
 * FE -> BE invoice payload. Totals are intentionally OMITTED: the backend
 * recomputes them with its calc engine and rejects mismatched client
 * totals. FE-only fields (shareToken, approval*, postedAt, quotationId,
 * projectId, …) have no backend column and are dropped.
 */
export function feInvoiceItemsToBe(items: Invoice["items"] | undefined) {
  return (items ?? []).map((item) => ({
    description: item.description,
    quantity: Math.trunc(num(item.quantity, 1)),
    unitPrice: toMinor(item.unitPrice),
    taxRate: num(item.taxRate),
    discount: toMinor(item.discount ?? 0),
  }));
}

export function feInvoiceToBeCreate(dto: CreateInvoiceDTO): Record<string, unknown> {
  return {
    invoiceNumber: dto.invoiceNumber,
    status: INVOICE_STATUS_TO_BE[dto.status ?? "draft"] ?? "DRAFT",
    customerId: dto.customerId || undefined,
    customerName: dto.customerName || undefined,
    issueDate: toIso(dto.issueDate),
    dueDate: toIso(dto.dueDate),
    currency: dto.currency ?? "SAR",
    notes: dto.notes,
    termsAndConditions: dto.termsAndConditions,
    items: feInvoiceItemsToBe(dto.items),
  };
}

export function feInvoiceToBeUpdate(patch: UpdateInvoiceDTO): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (patch.invoiceNumber !== undefined) body.invoiceNumber = patch.invoiceNumber;
  if (patch.status !== undefined) body.status = INVOICE_STATUS_TO_BE[patch.status] ?? "DRAFT";
  if (patch.customerId !== undefined) body.customerId = patch.customerId || undefined;
  if (patch.customerName !== undefined) body.customerName = patch.customerName;
  if (patch.issueDate !== undefined) body.issueDate = toIso(patch.issueDate);
  if (patch.dueDate !== undefined) body.dueDate = toIso(patch.dueDate);
  if (patch.currency !== undefined) body.currency = patch.currency;
  if (patch.notes !== undefined) body.notes = patch.notes;
  if (patch.termsAndConditions !== undefined) body.termsAndConditions = patch.termsAndConditions;
  if (patch.items !== undefined) body.items = feInvoiceItemsToBe(patch.items);
  return body;
}

/* ------------------------------------------------------------------ */
/* Bills                                                               */
/* ------------------------------------------------------------------ */

export const BILL_STATUS_TO_BE: Record<string, string> = {
  draft: "DRAFT",
  open: "SENT",
  paid: "PAID",
  overdue: "OVERDUE",
  cancelled: "CANCELLED",
};
export const BILL_STATUS_FROM_BE: Record<string, Bill["status"]> = {
  DRAFT: "draft",
  PENDING: "open",
  SENT: "open",
  POSTED: "open",
  PAID: "paid",
  OVERDUE: "overdue",
  CANCELLED: "cancelled",
};

export function beBillItemToFe(item: any) {
  return {
    id: item.id,
    description: item.description ?? "",
    // Backend BillItem has no accountId column — the expense account chosen
    // in the FE form cannot round-trip. Empty forces a re-pick on edit.
    accountId: "",
    quantity: num(item.quantity, 1),
    unitPrice: fromMinor(item.unitPrice),
    taxRate: num(item.taxRate),
    taxRateId: undefined,
    costCenterId: str(item.costCenterId),
    total: fromMinor(item.total),
  };
}

export function beBillToFe(bill: any): Bill {
  return {
    id: bill.id,
    billNumber: bill.billNumber ?? "",
    vendorId: str(bill.vendorId) ?? "",
    vendorName: str(bill.vendorName),
    status: BILL_STATUS_FROM_BE[bill.status] ?? "draft",
    issueDate: toDate(bill.issueDate) as Date,
    dueDate: toDate(bill.dueDate) as Date,
    items: (bill.items ?? []).map(beBillItemToFe),
    subTotal: fromMinor(bill.subTotal),
    totalTax: fromMinor(bill.totalTax),
    grandTotal: fromMinor(bill.grandTotal),
    amountPaid: fromMinor(bill.amountPaid),
    notes: str(bill.notes),
    currency: bill.currency ?? "SAR",
    createdAt: toDate(bill.createdAt),
    updatedAt: toDate(bill.updatedAt),
  } as Bill;
}

export function feBillItemsToBe(items: Bill["items"] | undefined) {
  return (items ?? []).map((item) => ({
    description: item.description,
    quantity: Math.trunc(num(item.quantity, 1)),
    unitPrice: toMinor(item.unitPrice),
    taxRate: num(item.taxRate),
    discount: 0,
    costCenterId: item.costCenterId || undefined,
  }));
}

export function feBillToBeBody(dto: CreateBillDTO | UpdateBillDTO, companyId?: string) {
  const body: Record<string, unknown> = {};
  if (companyId) body.companyId = companyId;
  if ("billNumber" in dto && dto.billNumber !== undefined) body.billNumber = dto.billNumber;
  if ("vendorId" in dto && dto.vendorId !== undefined) body.vendorId = dto.vendorId || undefined;
  if ("vendorName" in dto && dto.vendorName !== undefined) body.vendorName = dto.vendorName;
  if ("status" in dto && dto.status !== undefined)
    body.status = BILL_STATUS_TO_BE[dto.status] ?? "DRAFT";
  if ("issueDate" in dto && dto.issueDate !== undefined) body.issueDate = toIso(dto.issueDate);
  if ("dueDate" in dto && dto.dueDate !== undefined) body.dueDate = toIso(dto.dueDate);
  if ("currency" in dto && dto.currency !== undefined) body.currency = dto.currency;
  if ("notes" in dto && dto.notes !== undefined) body.notes = dto.notes;
  if ("termsAndConditions" in dto && dto.termsAndConditions !== undefined)
    body.termsAndConditions = dto.termsAndConditions;
  if ("items" in dto && dto.items !== undefined) body.items = feBillItemsToBe(dto.items);
  return body;
}

/* ------------------------------------------------------------------ */
/* Payments                                                            */
/* ------------------------------------------------------------------ */

export const PAYMENT_METHODS_BE = [
  "CASH",
  "BANK_TRANSFER",
  "CREDIT_CARD",
  "DEBIT_CARD",
  "CHEQUE",
  "ONLINE_PAYMENT",
  "OTHER",
] as const;
export type PaymentMethodBe = (typeof PAYMENT_METHODS_BE)[number];

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank Transfer",
  CREDIT_CARD: "Credit Card",
  DEBIT_CARD: "Debit Card",
  CHEQUE: "Cheque",
  ONLINE_PAYMENT: "Online Payment",
  OTHER: "Other",
};

/** Map FE methodId/methodName (free-form settings.me) to the BE enum. */
export function fePaymentMethodToBe(methodId?: string, methodName?: string): PaymentMethodBe {
  const idUpper = (methodId ?? "").toUpperCase();
  if ((PAYMENT_METHODS_BE as readonly string[]).includes(idUpper)) {
    return idUpper as PaymentMethodBe;
  }
  const name = `${methodId ?? ""} ${methodName ?? ""}`.toLowerCase();
  if (/debit|مدين|خصم/.test(name)) return "DEBIT_CARD";
  if (/credit|ائتمان|بطاق/.test(name)) return "CREDIT_CARD";
  if (/cheq|check|شيك/.test(name)) return "CHEQUE";
  if (/online|إلكترون|الكترون/.test(name)) return "ONLINE_PAYMENT";
  if (/bank|transfer|تحويل|بنك|مصرف/.test(name)) return "BANK_TRANSFER";
  if (/cash|نقد|كاش|صندوق/.test(name)) return "CASH";
  return "OTHER";
}

export function bePaymentToFe(p: any): Payment {
  const method = String(p.paymentMethod ?? "OTHER");
  return {
    id: p.id,
    type: p.type === "PAYMENT" ? "vendor" : "customer",
    invoiceId: str(p.invoiceId),
    billId: str(p.billId),
    amount: fromMinor(p.amount),
    date: toDate(p.paidAt) as Date,
    methodId: method,
    methodName: PAYMENT_METHOD_LABELS[method] ?? method,
    reference: str(p.reference),
    notes: str(p.notes),
    voucherId: str(p.voucherId),
    // Extra passthrough (not in the FE schema): the bank-reconciliation
    // hook uses it to mark payments that have a posted journal.
    journalEntryId: str(p.journalEntryId),
    currency: p.currency ?? "SAR",
    createdAt: toDate(p.createdAt),
    updatedAt: toDate(p.updatedAt),
  } as Payment;
}

export function fePaymentToBeCreate(
  companyId: string,
  dto: CreatePaymentDTO & { type?: string },
): Record<string, unknown> {
  return {
    companyId,
    type: dto.type === "vendor" ? "PAYMENT" : "RECEIPT",
    paymentMethod: fePaymentMethodToBe(dto.methodId, dto.methodName),
    amount: toMinor(dto.amount),
    currency: dto.currency ?? "SAR",
    reference: dto.reference,
    notes: dto.notes,
    paidAt: toIso(dto.date),
    invoiceId: dto.invoiceId || undefined,
    billId: dto.billId || undefined,
  };
}

/* ------------------------------------------------------------------ */
/* Journal entries                                                     */
/* ------------------------------------------------------------------ */

export const JOURNAL_STATUS_FROM_BE: Record<string, JournalEntry["status"]> = {
  DRAFT: "draft",
  POSTED: "posted",
  CANCELLED: "cancelled",
};

export function beJournalLineToFe(line: any): JournalLine {
  return {
    id: line.id,
    accountId: line.accountId ?? "",
    partnerId: str(line.partnerId),
    description: str(line.description),
    debit: fromMinor(line.debit),
    credit: fromMinor(line.credit),
    taxId: str(line.taxId),
    taxAmount: line.taxAmount === null || line.taxAmount === undefined ? 0 : fromMinor(line.taxAmount),
    analyticAccountId: str(line.analyticAccountId),
    costCenterId: str(line.costCenterId),
    maturityDate: toDate(line.maturityDate),
  } as JournalLine;
}

export function beJournalEntryToFe(entry: any): JournalEntry {
  const lines = (entry.items ?? []).map(beJournalLineToFe);
  return {
    id: entry.id,
    journalNumber: entry.journalNumber ?? "",
    journalTypeId: entry.journal?.code ?? entry.journalId,
    date: toDate(entry.date) as Date,
    reference: str(entry.reference),
    notes: str(entry.memo),
    lines,
    totalDebit: fromMinor(entry.totalDebit),
    totalCredit: fromMinor(entry.totalCredit),
    currency: entry.currency ?? "SAR",
    status: JOURNAL_STATUS_FROM_BE[entry.status] ?? "draft",
    sourceType: (entry.sourceType ?? "manual") as JournalEntry["sourceType"],
    sourceId: str(entry.sourceId),
    reversalOfId: str(entry.reversalOfId),
    createdAt: toDate(entry.createdAt),
    updatedAt: toDate(entry.updatedAt),
    postedAt: toDate(entry.postedAt),
    postedBy: str(entry.postedById),
  } as JournalEntry;
}

export function feJournalLinesToBe(lines: JournalLine[] | undefined) {
  return (lines ?? []).map((line) => ({
    accountId: line.accountId,
    description: line.description ?? "",
    debit: toMinor(line.debit ?? 0),
    credit: toMinor(line.credit ?? 0),
    partnerId: line.partnerId || undefined,
    taxId: line.taxId || undefined,
    taxAmount: line.taxAmount ? toMinor(line.taxAmount) : undefined,
    analyticAccountId: line.analyticAccountId || undefined,
    costCenterId: line.costCenterId || undefined,
    maturityDate: toIso(line.maturityDate),
  }));
}

export function feJournalEntryToBeCreate(
  dto: CreateJournalEntryDTO,
  journalId: string,
): Record<string, unknown> {
  return {
    journalId,
    date: toIso(dto.date),
    reference: dto.reference ?? "",
    notes: dto.notes,
    currency: dto.currency ?? "SAR",
    sourceType: dto.sourceType ?? "manual",
    sourceId: dto.sourceId,
    partnerId: dto.partnerId,
    reversalOfId: dto.reversalOfId,
    lines: feJournalLinesToBe(dto.lines),
  };
}

/* ------------------------------------------------------------------ */
/* Vouchers                                                            */
/* ------------------------------------------------------------------ */

export function beVoucherToFe(v: any): Voucher {
  const items: any[] = v.items ?? [];
  const partyItem = items.find((i) => i.partyId);
  return {
    id: v.id,
    voucherType: v.type === "PAYMENT" ? "disbursement" : "receipt",
    voucherNumber: v.voucherNumber ?? "",
    date: toDate(v.date) as Date,
    amount: fromMinor(v.totalDebit),
    currency: "SAR",
    // Backend has no partyName column: the facade stores it as the first
    // line's description when synthesizing items (see billing-api).
    partyName: items[0]?.description ?? "",
    partyId: str(partyItem?.partyId ?? items[0]?.partyId),
    reference: str(v.reference),
    notes: str(v.memo),
    createdAt: toDate(v.createdAt),
    updatedAt: toDate(v.updatedAt),
  } as Voucher;
}

export function feVoucherToBeBase(dto: CreateVoucherDTO): Record<string, unknown> {
  return {
    voucherNumber: dto.voucherNumber,
    type: dto.voucherType === "disbursement" ? "PAYMENT" : "RECEIPT",
    date: toIso(dto.date),
    reference: dto.reference,
    memo: dto.notes,
  };
}

/* ------------------------------------------------------------------ */
/* Credit notes                                                        */
/* ------------------------------------------------------------------ */

export const CREDIT_NOTE_STATUS_FROM_BE: Record<string, CreditNote["status"]> = {
  DRAFT: "draft",
  ISSUED: "posted",
  APPLIED: "posted",
  CANCELLED: "cancelled",
};
export const CREDIT_NOTE_STATUS_TO_BE: Record<string, string> = {
  draft: "DRAFT",
  posted: "ISSUED",
  cancelled: "CANCELLED",
};

export function beCreditNoteToFe(cn: any): CreditNote {
  return {
    id: cn.id,
    type: "credit_note",
    noteNumber: cn.creditNoteNumber ?? "",
    date: toDate(cn.issueDate) as Date,
    partnerId: str(cn.customerId) ?? "",
    partnerName: str(cn.customerName) ?? "",
    invoiceId: str(cn.invoiceId),
    reason: str(cn.reason),
    status: CREDIT_NOTE_STATUS_FROM_BE[cn.status] ?? "draft",
    items: (cn.items ?? []).map((item: any) => ({
      id: item.id,
      description: item.description ?? "",
      quantity: num(item.quantity, 1),
      unitPrice: fromMinor(item.unitPrice),
      taxRate: num(item.taxRate),
      costCenterId: str(item.costCenterId),
      total: fromMinor(item.total),
    })),
    subTotal: fromMinor(cn.subTotal),
    totalTax: fromMinor(cn.totalTax),
    grandTotal: fromMinor(cn.grandTotal),
    currency: cn.currency ?? "SAR",
    notes: str(cn.notes),
    createdAt: toDate(cn.createdAt),
    updatedAt: toDate(cn.updatedAt),
  } as CreditNote;
}

export function feCreditNoteItemsToBe(items: CreditNote["items"] | undefined) {
  return (items ?? []).map((item) => ({
    description: item.description,
    quantity: Math.trunc(num(item.quantity, 1)),
    unitPrice: toMinor(item.unitPrice),
    taxRate: num(item.taxRate),
  }));
}

export function feCreditNoteToBeBody(
  dto: CreateCreditNoteDTO | UpdateCreditNoteDTO,
  companyId?: string,
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (companyId) body.companyId = companyId;
  if ("noteNumber" in dto && dto.noteNumber !== undefined) body.creditNoteNumber = dto.noteNumber;
  if ("partnerId" in dto && dto.partnerId !== undefined) body.customerId = dto.partnerId || undefined;
  if ("partnerName" in dto && dto.partnerName !== undefined) body.customerName = dto.partnerName;
  if ("invoiceId" in dto && dto.invoiceId !== undefined) body.invoiceId = dto.invoiceId || undefined;
  if ("date" in dto && dto.date !== undefined) body.issueDate = toIso(dto.date);
  if ("reason" in dto && dto.reason !== undefined) body.reason = dto.reason;
  if ("currency" in dto && dto.currency !== undefined) body.currency = dto.currency;
  if ("notes" in dto && dto.notes !== undefined) body.notes = dto.notes;
  if ("items" in dto && dto.items !== undefined) body.items = feCreditNoteItemsToBe(dto.items);
  return body;
}

/* ------------------------------------------------------------------ */
/* Products, cost centers, tax rates                                   */
/* ------------------------------------------------------------------ */

export function beProductToFe(
  p: any,
  resolveUnitId?: (unitOfMeasure?: string | null) => string | undefined,
): Product {
  return {
    id: p.id,
    type: p.type === "SERVICE" ? "service" : "goods",
    name: p.name ?? "",
    sku: str(p.sku),
    description: str(p.description),
    price: fromMinor(p.salePrice),
    unitId: resolveUnitId ? resolveUnitId(str(p.unitOfMeasure)) : str(p.unitOfMeasure),
    categoryId: undefined,
    taxRateId: str(p.taxRateId),
    isActive: p.isActive ?? true,
    createdAt: toDate(p.createdAt),
    updatedAt: toDate(p.updatedAt),
  } as Product;
}

export function feProductToBeCreate(
  dto: CreateProductDTO,
  resolved: { unitOfMeasure?: string; taxRateId?: string },
): Record<string, unknown> {
  return {
    name: dto.name,
    sku: dto.sku || undefined,
    description: dto.description,
    type: dto.type === "service" ? "SERVICE" : "GOODS",
    unitOfMeasure: resolved.unitOfMeasure,
    salePrice: toMinor(dto.price),
    taxRateId: resolved.taxRateId,
    isActive: dto.isActive ?? true,
  };
}

export function feProductToBeUpdate(
  dto: UpdateProductDTO,
  resolved: { unitOfMeasure?: string; taxRateId?: string },
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (dto.name !== undefined) body.name = dto.name;
  if (dto.sku !== undefined) body.sku = dto.sku || undefined;
  if (dto.description !== undefined) body.description = dto.description;
  if (dto.type !== undefined) body.type = dto.type === "service" ? "SERVICE" : "GOODS";
  if (resolved.unitOfMeasure !== undefined) body.unitOfMeasure = resolved.unitOfMeasure;
  if (dto.price !== undefined) body.salePrice = toMinor(dto.price);
  if (resolved.taxRateId !== undefined) body.taxRateId = resolved.taxRateId;
  if (dto.isActive !== undefined) body.isActive = dto.isActive;
  return body;
}

export function beCostCenterToFe(c: any): CostCenter {
  return {
    id: c.id,
    code: c.code ?? "",
    name: c.name ?? "",
    description: str(c.description),
    parentId: str(c.parentId),
    isActive: c.isActive ?? true,
    createdAt: toDate(c.createdAt),
    updatedAt: toDate(c.updatedAt),
  } as CostCenter;
}

export function feCostCenterToBe(
  dto: CreateCostCenterDTO | UpdateCostCenterDTO,
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if ("code" in dto && dto.code !== undefined) body.code = dto.code;
  if ("name" in dto && dto.name !== undefined) body.name = dto.name;
  if ("description" in dto && dto.description !== undefined) body.description = dto.description;
  if ("parentId" in dto && dto.parentId !== undefined) body.parentId = dto.parentId || undefined;
  if ("isActive" in dto && dto.isActive !== undefined) body.isActive = dto.isActive;
  return body;
}

/** Backend TaxRate.rate is stored as percent × 10000 (see tax-rates.service). */
export interface TaxRateRecord {
  id: string;
  name: string;
  rate: number;
  isDefault: boolean;
  isActive: boolean;
  description?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export function beTaxRateToFe(t: any): TaxRateRecord {
  return {
    id: t.id,
    name: t.name ?? "",
    rate: num(t.rate) / 10000,
    isDefault: t.isDefault ?? false,
    isActive: t.isActive ?? true,
    description: str(t.description),
    createdAt: toDate(t.createdAt),
    updatedAt: toDate(t.updatedAt),
  };
}

/* ------------------------------------------------------------------ */
/* Zakat                                                               */
/* ------------------------------------------------------------------ */

export const ZAKAT_STATUS_FROM_BE: Record<string, ZakatRecord["status"]> = {
  DRAFT: "draft",
  CALCULATED: "accrued",
  SUBMITTED: "accrued",
  PAID: "paid",
};
export const ZAKAT_STATUS_TO_BE: Record<string, string> = {
  draft: "DRAFT",
  accrued: "CALCULATED",
  paid: "PAID",
};

export function beZakatToFe(r: any): ZakatRecord {
  const details = (r.calculationDetails ?? {}) as Record<string, unknown>;
  const zakatDue = fromMinor(r.zakatAmount);
  const amountPaid = fromMinor(r.paidAmount);
  return {
    id: r.id,
    fiscalYear: r.fiscalYear ?? "",
    periodEnd: toDate(r.calculationDate) as Date,
    eligibleAssets: fromMinor(details.eligibleAssets),
    currentLiabilities: fromMinor(details.currentLiabilities),
    zakatBase: fromMinor(r.zakatBase),
    rate: num(details.rate),
    zakatDue,
    amountPaid,
    remainingDue: Math.max(0, zakatDue - amountPaid),
    currency: String(details.currency ?? "SAR"),
    status: ZAKAT_STATUS_FROM_BE[r.status] ?? "draft",
    notes: str(r.notes),
    paidAt: toDate(r.paidAt),
    dueDate: toDate(r.dueDate),
    createdAt: toDate(r.createdAt),
    updatedAt: toDate(r.updatedAt),
  } as ZakatRecord;
}

export function feZakatToBeCreate(dto: CreateZakatRecordDTO): Record<string, unknown> {
  return {
    fiscalYear: dto.fiscalYear,
    status: ZAKAT_STATUS_TO_BE[dto.status ?? "draft"] ?? "DRAFT",
    calculationDate: toIso(dto.periodEnd),
    zakatBase: toMinor(dto.zakatBase),
    zakatAmount: toMinor(dto.zakatDue),
    notes: dto.notes,
    calculationDetails: {
      eligibleAssets: toMinor(dto.eligibleAssets ?? 0),
      currentLiabilities: toMinor(dto.currentLiabilities ?? 0),
      rate: dto.rate ?? 0,
      zakatDue: toMinor(dto.zakatDue),
      currency: dto.currency ?? "SAR",
    },
  };
}

export function feZakatToBeUpdate(patch: UpdateZakatRecordDTO): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (patch.fiscalYear !== undefined) body.fiscalYear = patch.fiscalYear;
  if (patch.status !== undefined) body.status = ZAKAT_STATUS_TO_BE[patch.status] ?? "DRAFT";
  if (patch.periodEnd !== undefined) body.calculationDate = toIso(patch.periodEnd);
  if (patch.zakatBase !== undefined) body.zakatBase = toMinor(patch.zakatBase);
  if (patch.zakatDue !== undefined) body.zakatAmount = toMinor(patch.zakatDue);
  if (patch.paidAt !== undefined) body.paidAt = toIso(patch.paidAt);
  if (patch.notes !== undefined) body.notes = patch.notes;
  if (
    patch.eligibleAssets !== undefined ||
    patch.currentLiabilities !== undefined ||
    patch.rate !== undefined ||
    patch.currency !== undefined
  ) {
    body.calculationDetails = {
      ...(patch.eligibleAssets !== undefined ? { eligibleAssets: toMinor(patch.eligibleAssets) } : {}),
      ...(patch.currentLiabilities !== undefined
        ? { currentLiabilities: toMinor(patch.currentLiabilities) }
        : {}),
      ...(patch.rate !== undefined ? { rate: patch.rate } : {}),
      ...(patch.currency !== undefined ? { currency: patch.currency } : {}),
    };
  }
  return body;
}

/* ------------------------------------------------------------------ */
/* Bank accounts / reconciliations / fixed assets / fiscal periods     */
/* (backend-first shapes consumed by the rewired hooks)                */
/* ------------------------------------------------------------------ */

export interface BankAccountRecord {
  id: string;
  accountId: string;
  name: string;
  accountNumber: string;
  iban?: string;
  swift?: string;
  currency: string;
  openingBalance: number;
  currentBalance: number;
  fees: number;
  isActive: boolean;
  isReconciled: boolean;
  lastReconciledAt?: Date;
}

export function beBankAccountToFe(b: any): BankAccountRecord {
  return {
    id: b.id,
    accountId: b.accountId ?? "",
    name: b.name ?? "",
    accountNumber: b.accountNumber ?? "",
    iban: str(b.iban),
    swift: str(b.swift),
    currency: b.currency ?? "SAR",
    openingBalance: fromMinor(b.openingBalance),
    currentBalance: fromMinor(b.currentBalance),
    fees: fromMinor(b.fees),
    isActive: b.isActive ?? true,
    isReconciled: b.isReconciled ?? false,
    lastReconciledAt: toDate(b.lastReconciledAt),
  };
}

export interface BankReconciliationRecord {
  id: string;
  bankAccountId: string;
  statementDate?: Date;
  statementBalance: number;
  bookBalance: number;
  difference: number;
  status: string;
  reconciledAt?: Date;
  reconciledById?: string;
}

export function beBankReconciliationToFe(r: any): BankReconciliationRecord {
  return {
    id: r.id,
    bankAccountId: r.bankAccountId ?? "",
    statementDate: toDate(r.statementDate),
    statementBalance: fromMinor(r.statementBalance),
    bookBalance: fromMinor(r.bookBalance),
    difference: fromMinor(r.difference),
    status: r.status ?? "draft",
    reconciledAt: toDate(r.reconciledAt),
    reconciledById: str(r.reconciledById),
  };
}

export interface FiscalPeriodRecord {
  id: string;
  name: string;
  startDate?: Date;
  endDate?: Date;
  isClosed: boolean;
  closedAt?: Date;
}

export function beFiscalPeriodToFe(p: any): FiscalPeriodRecord {
  return {
    id: p.id,
    name: p.name ?? "",
    startDate: toDate(p.startDate),
    endDate: toDate(p.endDate),
    isClosed: p.isClosed ?? false,
    closedAt: toDate(p.closedAt),
  };
}

/** Raw backend fixed-asset row (with depreciation entries) -> FE shape. */
export function beFixedAssetToFe(a: any) {
  const years = num(a.usefulLifeMonths) > 0 ? Math.round(num(a.usefulLifeMonths) / 12) : 0;
  return {
    id: a.id,
    assetCode: a.assetNumber ?? "",
    name: a.name ?? "",
    category: (a.category ?? "equipment") as any,
    description: str(a.description),
    notes: str(a.description),
    purchaseDate: toDateOnly(a.purchaseDate) ?? "",
    purchaseCost: fromMinor(a.purchaseCost),
    salvageValue: fromMinor(a.salvageValue),
    usefulLifeYears: years,
    depreciationMethod:
      a.depreciationMethod === "DECLINING_BALANCE" ? "declining_balance" : "straight_line",
    location: str(a.location),
    assignedToId: str(a.assignedToId),
    accumulatedDepreciation: fromMinor(a.accumulatedDepreciation),
    currentBookValue: fromMinor(a.currentValue),
    status: (a.status ?? "active") as any,
    disposedAt: toDate(a.disposedAt),
    disposalValue:
      a.disposalValue === null || a.disposalValue === undefined ? undefined : fromMinor(a.disposalValue),
    depreciationEntries: (a.depreciationEntries ?? []).map((e: any) => ({
      id: e.id,
      periodStart: toDate(e.periodStart),
      periodEnd: toDate(e.periodEnd),
      depreciation: fromMinor(e.depreciation),
      accumulated: fromMinor(e.accumulated),
      bookValue: fromMinor(e.bookValue),
    })),
    createdAt: toDate(a.createdAt),
    updatedAt: toDate(a.updatedAt),
  };
}

export const FIXED_ASSET_CATEGORY_VALUES = [
  "equipment",
  "vehicle",
  "real_estate",
  "furniture",
  "it_hardware",
] as const;

/* ------------------------------------------------------------------ */
/* Reports (amounts arrive in minor units)                             */
/* ------------------------------------------------------------------ */

export interface TrialBalanceRow {
  accountId: string;
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
}

export interface GeneralLedgerRow {
  accountId: string;
  accountCode: string;
  accountName: string;
  date?: Date;
  description?: string;
  debit: number;
  credit: number;
  balance: number;
  journalEntryId?: string;
}

export interface ReportPeriod {
  fromDate?: string;
  toDate?: string;
}

export function mapTrialBalance(data: any): TrialBalanceRow[] {
  const rows = Array.isArray(data) ? data : (data?.records ?? data?.rows ?? []);
  return (rows as any[]).map((r) => ({
    accountId: r.accountId ?? "",
    accountCode: r.accountCode ?? "",
    accountName: r.accountName ?? "",
    debit: fromMinor(r.debitBalance ?? r.debit),
    credit: fromMinor(r.creditBalance ?? r.credit),
  }));
}

export function mapGeneralLedger(data: any): GeneralLedgerRow[] {
  const rows = Array.isArray(data) ? data : (data?.records ?? data?.rows ?? []);
  return (rows as any[]).map((r) => ({
    accountId: r.accountId ?? "",
    accountCode: r.accountCode ?? "",
    accountName: r.accountName ?? "",
    date: toDate(r.date),
    description: str(r.description),
    debit: fromMinor(r.debit),
    credit: fromMinor(r.credit),
    balance: fromMinor(r.balance),
    journalEntryId: str(r.journalEntryId),
  }));
}

export interface ProfitLossReport {
  revenue: number;
  expenses: number;
  netProfit: number;
  currency: string;
}

export function mapProfitLoss(data: any): ProfitLossReport {
  return {
    revenue: fromMinor(data?.revenue),
    expenses: fromMinor(data?.expenses),
    netProfit: fromMinor(data?.netProfit),
    currency: data?.currency ?? "SAR",
  };
}

export interface BalanceSheetReport {
  assets: number;
  liabilities: number;
  equity: number;
  netIncome: number;
  currency: string;
}

export function mapBalanceSheet(data: any): BalanceSheetReport {
  return {
    assets: fromMinor(data?.assets),
    liabilities: fromMinor(data?.liabilities),
    equity: fromMinor(data?.equity),
    netIncome: fromMinor(data?.netIncome),
    currency: data?.currency ?? "SAR",
  };
}

/* ------------------------------------------------------------------ */
/* Billing settings                                                    */
/* ------------------------------------------------------------------ */

export interface BillingExtras {
  zakatRate?: number;
  zakatSequence?: BillingSettings["zakatSequence"];
  productCategories?: Array<{ id: string; name: string; description?: string }>;
  productUnits?: Array<{ id: string; name: string; abbreviation?: string }>;
}

export const EXTRAS_KEY = "__drooBillingExtras";

export function readBillingExtras(profile: unknown): BillingExtras {
  if (!profile || typeof profile !== "object") return {};
  const extras = (profile as Record<string, unknown>)[EXTRAS_KEY];
  if (!extras || typeof extras !== "object") return {};
  return extras as BillingExtras;
}

function parseSequence(value: unknown, fallbackPrefix: string) {
  const seq = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return {
    prefix: String(seq.prefix ?? fallbackPrefix),
    nextNumber: num(seq.nextNumber, 1),
    padding: num(seq.padding, 4),
    suffix: str(seq.suffix),
  };
}

function parseCurrencies(value: unknown): BillingSettings["currencies"] {
  if (Array.isArray(value)) return value as BillingSettings["currencies"];
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (Array.isArray(obj.list)) return obj.list as BillingSettings["currencies"];
    const enabled = Array.isArray(obj.enabled) ? (obj.enabled as string[]) : [];
    const base = String(obj.base ?? enabled[0] ?? "SAR");
    const codes = enabled.length ? enabled : [base];
    return codes.map((code) => ({
      code,
      symbol: code,
      name: code,
      isDefault: code === base,
    }));
  }
  return [{ code: "SAR", symbol: "SAR", name: "Saudi Riyal", isDefault: true }];
}

function parsePaymentMethods(value: unknown): BillingSettings["paymentMethods"] {
  if (Array.isArray(value)) return value as BillingSettings["paymentMethods"];
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (Array.isArray(obj.list)) return obj.list as BillingSettings["paymentMethods"];
    const enabled = Array.isArray(obj.enabled) ? (obj.enabled as string[]) : [];
    return enabled.map((id) => ({ id: String(id), name: String(id), isActive: true }));
  }
  return [];
}

/**
 * Raw BE settings row + tax-rates list -> FE BillingSettings.
 * Taxes come from the dedicated /finance/tax-rates endpoints when present,
 * falling back to the legacy settings.taxes JSON array.
 */
export function beSettingsToFe(
  raw: any,
  taxRates: TaxRateRecord[],
): BillingSettings {
  const profile = (raw?.companyProfile ?? {}) as Record<string, unknown>;
  const extras = readBillingExtras(profile);
  const { [EXTRAS_KEY]: _extras, ...cleanProfile } = profile;

  const taxesFromJson = Array.isArray(raw?.taxes)
    ? (raw.taxes as BillingSettings["taxes"])
    : undefined;

  return {
    companyProfile: cleanProfile as BillingSettings["companyProfile"],
    currencies: parseCurrencies(raw?.currencies),
    taxes:
      taxRates.length > 0
        ? taxRates.map((t) => ({
            id: t.id,
            name: t.name,
            rate: t.rate,
            isDefault: t.isDefault,
            isActive: t.isActive,
          }))
        : taxesFromJson ?? [],
    paymentMethods: parsePaymentMethods(raw?.paymentMethods),
    invoiceSequence: parseSequence(raw?.invoiceSequence, "INV-"),
    quotationSequence: raw?.quotationSequence
      ? parseSequence(raw.quotationSequence, "QUO-")
      : undefined,
    estimateSequence: raw?.estimateSequence
      ? parseSequence(raw.estimateSequence, "EST-")
      : undefined,
    proposalSequence: raw?.proposalSequence
      ? parseSequence(raw.proposalSequence, "PRP-")
      : undefined,
    zakatSequence: extras.zakatSequence ?? {
      prefix: "ZKT-",
      nextNumber: 1,
      padding: 4,
    },
    zakatRate: num(extras.zakatRate, 2.5),
  } as BillingSettings;
}

export function sequenceToBe(seq: BillingSettings["invoiceSequence"] | undefined) {
  if (!seq) return undefined;
  return {
    prefix: seq.prefix,
    nextNumber: seq.nextNumber,
    padding: seq.padding,
    ...(seq.suffix ? { suffix: seq.suffix } : {}),
  };
}

/** FE settings (possibly partial) -> BE settings PUT body. */
export function feSettingsToBeBody(
  patch: Partial<BillingSettings>,
  currentRaw: any,
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  const currentProfile = (currentRaw?.companyProfile ?? {}) as Record<string, unknown>;
  const currentExtras = readBillingExtras(currentProfile);

  if (patch.companyProfile !== undefined || patch.zakatRate !== undefined || patch.zakatSequence !== undefined) {
    const extras: BillingExtras = { ...currentExtras };
    if (patch.zakatRate !== undefined) extras.zakatRate = patch.zakatRate;
    if (patch.zakatSequence !== undefined) extras.zakatSequence = patch.zakatSequence;
    body.companyProfile = {
      ...currentProfile,
      ...(patch.companyProfile ?? {}),
      [EXTRAS_KEY]: extras,
    };
  }

  if (patch.currencies !== undefined) {
    const list = patch.currencies ?? [];
    const base = list.find((c) => c.isDefault)?.code ?? list[0]?.code ?? "SAR";
    body.currencies = {
      base,
      enabled: list.map((c) => c.code),
      list,
    };
  }

  if (patch.taxes !== undefined) {
    // Stored verbatim as a fallback; the facade also syncs /tax-rates.
    body.taxes = patch.taxes;
  }

  if (patch.paymentMethods !== undefined) {
    const list = patch.paymentMethods ?? [];
    body.paymentMethods = {
      enabled: list.filter((m) => m.isActive !== false).map((m) => m.id),
      list,
    };
  }

  if (patch.invoiceSequence !== undefined) body.invoiceSequence = sequenceToBe(patch.invoiceSequence);
  if (patch.quotationSequence !== undefined) body.quotationSequence = sequenceToBe(patch.quotationSequence);
  if (patch.estimateSequence !== undefined) body.estimateSequence = sequenceToBe(patch.estimateSequence);
  if (patch.proposalSequence !== undefined) body.proposalSequence = sequenceToBe(patch.proposalSequence);

  return body;
}
