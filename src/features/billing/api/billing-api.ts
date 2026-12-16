/**
 * BillingService facade — the single integration point between the
 * frontend billing feature and the Droo-server finance REST API
 * (`/finance/*`, see `docs/FINANCE_BACKEND_INTEGRATION.md`).
 *
 * The recoverable frontend hooks/pages were written against a local
 * CRUD service with namespaces (`BillingService.invoices.getAll`, …)
 * returning `{ data }` and FE-shaped records (major-unit money,
 * lowercase enums, `Date` objects). The previous implementation of
 * that contract was removed, leaving every billing hook broken.
 *
 * This module re-implements the SAME contract on top of the real
 * backend endpoints, translating shapes via `finance-mappers.ts`:
 * - money major <-> minor units (halalas)
 * - status/enum vocabularies
 * - paginated `{records}` lists -> FE arrays (limit=500)
 * - totals omitted on writes (backend calculators are authoritative)
 * - FE-only fields dropped on write; a few session-only fields that
 *   FE posting flows need immediately (bill item `accountId`) are
 *   restored onto create/update responses from the request payload.
 *
 * `companyId` parameters are kept for signature compatibility; the
 * backend resolves the tenant from the membership token (and create
 * DTOs accept an optional companyId that must match it).
 */
import { createApi } from "@reduxjs/toolkit/query/react";
import { apiClient } from "@/lib/api-client";
import { axiosBaseQuery } from "@/api/axios-base-query";
import type { Account, CreateAccountDTO, UpdateAccountDTO } from "../schemas/account";
import type { Bill, CreateBillDTO, UpdateBillDTO } from "../schemas/bill";
import type {
  CreateCreditNoteDTO,
  CreditNote,
  UpdateCreditNoteDTO,
} from "../schemas/credit-note";
import type { GenericDocument, CreateGenericDocumentDTO } from "../schemas/generic-document";
import { invoiceToGenericDocument } from "../schemas/generic-document";
import type {
  CreateInvoiceDTO,
  Invoice,
  UpdateInvoiceDTO,
} from "../schemas/invoice";
import type {
  CreateJournalEntryDTO,
  JournalEntry,
  UpdateJournalEntryDTO,
} from "../schemas/journal";
import type { Payment, CreatePaymentDTO } from "../schemas/payment";
import type {
  CreateProductDTO,
  Product,
  ProductCategory,
  ProductUnit,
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
import {
  beAccountToFe,
  beBankAccountToFe,
  beBankReconciliationToFe,
  beBillToFe,
  beCostCenterToFe,
  beCreditNoteToFe,
  beFiscalPeriodToFe,
  beFixedAssetToFe,
  beInvoiceToFe,
  beJournalEntryToFe,
  bePaymentToFe,
  beProductToFe,
  beSettingsToFe,
  beTaxRateToFe,
  beVoucherToFe,
  beZakatToFe,
  feAccountToBeCreate,
  feAccountToBeUpdate,
  feBillItemsToBe,
  feBillToBeBody,
  feCostCenterToBe,
  feCreditNoteToBeBody,
  feCreditNoteItemsToBe,
  feInvoiceItemsToBe,
  feInvoiceToBeCreate,
  feInvoiceToBeUpdate,
  feJournalEntryToBeCreate,
  feJournalLinesToBe,
  fePaymentMethodToBe,
  fePaymentToBeCreate,
  feProductToBeCreate,
  feProductToBeUpdate,
  feSettingsToBeBody,
  feVoucherToBeBase,
  feZakatToBeCreate,
  feZakatToBeUpdate,
  fromMinor,
  mapBalanceSheet,
  mapGeneralLedger,
  mapProfitLoss,
  mapTrialBalance,
  num,
  readBillingExtras,
  toDate,
  toIso,
  toMinor,
  EXTRAS_KEY,
  type BalanceSheetReport,
  type BankAccountRecord,
  type BankReconciliationRecord,
  type BillingExtras,
  type FiscalPeriodRecord,
  type GeneralLedgerRow,
  type ProfitLossReport,
  type TaxRateRecord,
  type TrialBalanceRow,
} from "./finance-mappers";

export type {
  BalanceSheetReport,
  BankAccountRecord,
  BankReconciliationRecord,
  FiscalPeriodRecord,
  GeneralLedgerRow,
  ProfitLossReport,
  TaxRateRecord,
  TrialBalanceRow,
} from "./finance-mappers";

/* ------------------------------------------------------------------ */
/* HTTP helpers (envelope unwrap)                                      */
/* ------------------------------------------------------------------ */

const LIST_LIMIT = 500;

async function req(promise: Promise<any>): Promise<any> {
  const res = await promise;
  const body = res?.data;
  return body && typeof body === "object" && "data" in body ? body.data : body;
}

function recordsOf(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.records)) return data.records;
  if (Array.isArray(data?.rows)) return data.rows;
  return [];
}

async function getList(path: string, params?: Record<string, unknown>): Promise<any[]> {
  const data = await req(
    apiClient.get(path, { params: { limit: LIST_LIMIT, offset: 0, ...(params ?? {}) } }),
  );
  return recordsOf(data);
}

function errMessage(err: any): string {
  return (
    err?.response?.data?.error?.message ||
    err?.response?.data?.message ||
    err?.message ||
    "Request failed"
  );
}

function isStatus(err: any, status: number): boolean {
  return err?.response?.status === status;
}

/** FE invoice types enrichment never persisted by the BE (productId on items). */
function restoreInvoiceItemRefs(inv: Invoice, items?: Invoice["items"]): Invoice {
  if (!items || !inv.items) return inv;
  inv.items.forEach((item, i) => {
    const src = items[i];
    if (!src) return;
    item.productId = item.productId ?? src.productId;
    (item as any).taxRateId = (item as any).taxRateId ?? (src as any).taxRateId;
  });
  return inv;
}

/** Bill item accountId has no BE column: restore from the request payload. */
function restoreBillItemAccounts(bill: Bill, items?: Bill["items"]): Bill {
  if (!items || !bill.items) return bill;
  bill.items.forEach((item, i) => {
    if (!item.accountId && items[i]?.accountId) item.accountId = items[i].accountId;
  });
  return bill;
}

/* ------------------------------------------------------------------ */
/* Settings + catalog (categories/units live in settings extras)       */
/* ------------------------------------------------------------------ */

async function getRawSettings(): Promise<any> {
  return req(apiClient.get("/finance/periods/settings"));
}

async function fetchTaxRatesBe(): Promise<TaxRateRecord[]> {
  try {
    const rows = await getList("/finance/tax-rates");
    return rows.map(beTaxRateToFe);
  } catch {
    return [];
  }
}

async function syncTaxRates(companyId: string, feTaxes: BillingSettings["taxes"]): Promise<void> {
  const current = await fetchTaxRatesBe();
  const keptIds = new Set<string>();
  for (const tax of feTaxes ?? []) {
    const match =
      current.find((c) => c.id === tax.id) ?? current.find((c) => c.name === tax.name);
    const payload = {
      companyId,
      name: tax.name,
      rate: tax.rate, // percent; the backend stores percent × 10000
      isDefault: tax.isDefault ?? false,
      isActive: tax.isActive ?? true,
    };
    if (match) {
      keptIds.add(match.id);
      await req(apiClient.put(`/finance/tax-rates/${match.id}`, payload));
    } else {
      await req(apiClient.post("/finance/tax-rates", payload));
    }
  }
  const feIds = new Set((feTaxes ?? []).map((t) => t.id));
  const feNames = new Set((feTaxes ?? []).map((t) => t.name));
  for (const be of current) {
    if (!keptIds.has(be.id) && !feIds.has(be.id) && !feNames.has(be.name)) {
      try {
        await req(apiClient.delete(`/finance/tax-rates/${be.id}`));
      } catch {
        /* default tax rates cannot be deleted server-side; keep them */
      }
    }
  }
}

async function getCatalogExtras(): Promise<BillingExtras> {
  try {
    const raw = await getRawSettings();
    return readBillingExtras(raw?.companyProfile);
  } catch {
    return {};
  }
}

async function saveCatalogExtras(patch: BillingExtras): Promise<void> {
  const raw = await getRawSettings().catch(() => ({}));
  const profile = (raw?.companyProfile ?? {}) as Record<string, unknown>;
  const extras = { ...readBillingExtras(profile), ...patch };
  await req(
    apiClient.put("/finance/periods/settings", {
      companyProfile: { ...profile, [EXTRAS_KEY]: extras },
    }),
  );
}

function slugId(prefix: string, name: string): string {
  return `${prefix}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "item"}`;
}

/* ------------------------------------------------------------------ */
/* Accounts                                                            */
/* ------------------------------------------------------------------ */

const accountsNs = {
  async getAll(_companyId: string): Promise<{ data: Account[] }> {
    const rows = await getList("/finance/accounts");
    return { data: rows.map(beAccountToFe) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: Account }> {
    const row = await req(apiClient.get(`/finance/accounts/${id}`));
    return { data: beAccountToFe(row) };
  },
  async create(_companyId: string, dto: CreateAccountDTO): Promise<{ data: Account }> {
    const row = await req(apiClient.post("/finance/accounts", feAccountToBeCreate(dto)));
    return { data: beAccountToFe(row) };
  },
  async update(_companyId: string, id: string, patch: UpdateAccountDTO): Promise<{ data: Account }> {
    const row = await req(apiClient.put(`/finance/accounts/${id}`, feAccountToBeUpdate(patch)));
    return { data: beAccountToFe(row) };
  },
  async delete(_companyId: string, id: string): Promise<{ data: Account }> {
    await req(apiClient.post(`/finance/accounts/${id}/deactivate`));
    return accountsNs.getById(_companyId, id);
  },
  async seedDefaults(_companyId: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.post("/finance/accounts/seed", {}));
    return { data };
  },
};

/* ------------------------------------------------------------------ */
/* Invoices                                                            */
/* ------------------------------------------------------------------ */

const invoicesNs = {
  async getAll(_companyId: string): Promise<{ data: Invoice[] }> {
    const rows = await getList("/finance/invoices");
    return { data: rows.map(beInvoiceToFe) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: Invoice }> {
    const row = await req(apiClient.get(`/finance/invoices/${id}`));
    return { data: beInvoiceToFe(row) };
  },
  async create(companyId: string, dto: CreateInvoiceDTO): Promise<{ data: Invoice }> {
    const body = { companyId, ...feInvoiceToBeCreate(dto) };
    try {
      const row = await req(apiClient.post("/finance/invoices", body));
      return { data: restoreInvoiceItemRefs(beInvoiceToFe(row), dto.items) };
    } catch (err: any) {
      // FE customerIds may be CRM contacts that were never mirrored into
      // the backend Customer table; the BE rejects unknown customerIds.
      // Retry once with the name only so the invoice still records.
      if (dto.customerId && /customer not found/i.test(errMessage(err))) {
        const retry = { ...body, customerId: undefined };
        const row = await req(apiClient.post("/finance/invoices", retry));
        return { data: restoreInvoiceItemRefs(beInvoiceToFe(row), dto.items) };
      }
      throw err;
    }
  },
  async update(_companyId: string, id: string, patch: UpdateInvoiceDTO): Promise<{ data: Invoice }> {
    const row = await req(apiClient.put(`/finance/invoices/${id}`, feInvoiceToBeUpdate(patch)));
    return { data: restoreInvoiceItemRefs(beInvoiceToFe(row), patch.items) };
  },
  async delete(_companyId: string, id: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.delete(`/finance/invoices/${id}`));
    return { data };
  },
};

/* ------------------------------------------------------------------ */
/* Bills                                                               */
/* ------------------------------------------------------------------ */

const billsNs = {
  async getAll(_companyId: string): Promise<{ data: Bill[] }> {
    const rows = await getList("/finance/bills");
    return { data: rows.map(beBillToFe) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: Bill }> {
    const row = await req(apiClient.get(`/finance/bills/${id}`));
    return { data: beBillToFe(row) };
  },
  async create(companyId: string, dto: CreateBillDTO): Promise<{ data: Bill }> {
    const row = await req(
      apiClient.post("/finance/bills", { companyId, ...feBillToBeBody(dto) }),
    );
    return { data: restoreBillItemAccounts(beBillToFe(row), dto.items) };
  },
  async update(_companyId: string, id: string, patch: UpdateBillDTO): Promise<{ data: Bill }> {
    const row = await req(apiClient.put(`/finance/bills/${id}`, feBillToBeBody(patch)));
    return { data: restoreBillItemAccounts(beBillToFe(row), patch.items) };
  },
  async delete(_companyId: string, id: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.delete(`/finance/bills/${id}`));
    return { data };
  },
  async post(_companyId: string, id: string): Promise<{ data: JournalEntry }> {
    const row = await req(apiClient.post(`/finance/bills/${id}/post`, {}));
    return { data: beJournalEntryToFe(row) };
  },
  async cancel(_companyId: string, id: string): Promise<{ data: Bill }> {
    const row = await req(apiClient.post(`/finance/bills/${id}/cancel`, {}));
    return { data: beBillToFe(row) };
  },
};

/* ------------------------------------------------------------------ */
/* Payments                                                            */
/* ------------------------------------------------------------------ */

async function executePayment(
  companyId: string,
  kind: "customer" | "vendor",
  params: { invoiceId?: string; billId?: string; payment: Partial<CreatePaymentDTO> & { amount: number } },
): Promise<{ payment: Payment }> {
  const { payment } = params;
  const base = {
    companyId,
    paymentMethod: fePaymentMethodToBe(payment.methodId, payment.methodName),
    amount: toMinor(payment.amount),
    currency: payment.currency ?? "SAR",
    reference: payment.reference,
    notes: payment.notes,
    paidAt: toIso(payment.date),
  };
  const row =
    kind === "customer"
      ? await req(
          apiClient.post("/finance/payments/customer", {
            ...base,
            type: "RECEIPT",
            invoiceId: params.invoiceId,
          }),
        )
      : await req(
          apiClient.post("/finance/payments/vendor", {
            ...base,
            type: "PAYMENT",
            billId: params.billId,
          }),
        );
  return { payment: bePaymentToFe(row) };
}

const paymentsNs = {
  async getAll(_companyId: string): Promise<{ data: Payment[] }> {
    const rows = await getList("/finance/payments");
    return { data: rows.map(bePaymentToFe) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: Payment }> {
    const row = await req(apiClient.get(`/finance/payments/${id}`));
    return { data: bePaymentToFe(row) };
  },
  async create(companyId: string, dto: CreatePaymentDTO): Promise<{ data: Payment }> {
    const row = await req(apiClient.post("/finance/payments", fePaymentToBeCreate(companyId, dto)));
    return { data: bePaymentToFe(row) };
  },
  /**
   * The backend has no payment update endpoint. `voucherId` linking
   * (create-voucher flow) therefore cannot persist; return the current
   * payment unchanged instead of failing the caller.
   */
  async update(companyId: string, id: string, _patch: Partial<CreatePaymentDTO>): Promise<{ data: Payment }> {
    return paymentsNs.getById(companyId, id);
  },
  async executeCustomerPaymentTransaction(
    companyId: string,
    params: { invoiceId: string; payment: Partial<CreatePaymentDTO> & { amount: number } },
  ): Promise<{ payment: Payment }> {
    return executePayment(companyId, "customer", params);
  },
  async executeVendorPaymentTransaction(
    companyId: string,
    params: { billId?: string; payment: Partial<CreatePaymentDTO> & { amount: number } },
  ): Promise<{ payment: Payment }> {
    return executePayment(companyId, "vendor", params);
  },
};

/* ------------------------------------------------------------------ */
/* Journals + postJournalWithBalances                                  */
/* ------------------------------------------------------------------ */

const journalBookCache = new Map<string, string>();

async function resolveJournalBookId(companyId: string, dto: CreateJournalEntryDTO): Promise<string> {
  const cached = journalBookCache.get(companyId);
  if (cached) return cached;

  const pick = (books: any[]): string | undefined => {
    const byIdOrCode =
      books.find((b) => b.id === dto.journalTypeId) ??
      books.find((b) => b.code === dto.journalTypeId);
    if (byIdOrCode) return byIdOrCode.id;
    const prefix = (dto.journalNumber ?? "").split("-")[0]?.toUpperCase();
    return (
      books.find((b) => b.code === "GEN")?.id ??
      books.find((b) => prefix && b.code === prefix)?.id ??
      books[0]?.id
    );
  };

  let books = recordsOf(await req(apiClient.get("/finance/journals")));
  let id = pick(books);
  if (!id) {
    try {
      await req(apiClient.post("/finance/journals/seed", {}));
      books = recordsOf(await req(apiClient.get("/finance/journals")));
      id = pick(books);
    } catch {
      /* fall through to manual creation */
    }
  }
  if (!id) {
    const created = await req(
      apiClient.post("/finance/journals", { code: "GEN", name: "General Journal" }),
    );
    id = created.id;
  }
  const resolved = id as string;
  journalBookCache.set(companyId, resolved);
  return resolved;
}

async function findExistingPostedEntry(
  dto: CreateJournalEntryDTO,
): Promise<JournalEntry | null> {
  if (!dto.sourceId || !dto.sourceType || dto.sourceType === "manual") return null;
  try {
    const rows = await getList("/finance/journals/entries", {
      sourceType: dto.sourceType,
      sourceId: dto.sourceId,
      limit: 5,
      offset: 0,
    });
    const posted = rows.find((r) => r.status === "POSTED");
    return posted ? beJournalEntryToFe(posted) : null;
  } catch {
    return null;
  }
}

const journalsNs = {
  async getAll(_companyId: string): Promise<{ data: JournalEntry[] }> {
    const rows = await getList("/finance/journals/entries");
    return { data: rows.map(beJournalEntryToFe) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: JournalEntry }> {
    const row = await req(apiClient.get(`/finance/journals/entries/${id}`));
    return { data: beJournalEntryToFe(row) };
  },
  async update(_companyId: string, id: string, patch: UpdateJournalEntryDTO): Promise<{ data: JournalEntry }> {
    const body: Record<string, unknown> = {};
    if (patch.date !== undefined) body.date = toIso(patch.date);
    if (patch.reference !== undefined) body.reference = patch.reference;
    if (patch.notes !== undefined) body.notes = patch.notes;
    if (patch.currency !== undefined) body.currency = patch.currency;
    if (patch.sourceType !== undefined) body.sourceType = patch.sourceType;
    if (patch.sourceId !== undefined) body.sourceId = patch.sourceId;
    if (patch.partnerId !== undefined) body.partnerId = patch.partnerId;
    if (patch.lines !== undefined) body.lines = feJournalLinesToBe(patch.lines);
    const row = await req(apiClient.put(`/finance/journals/entries/${id}`, body));
    return { data: beJournalEntryToFe(row) };
  },
  async post(_companyId: string, id: string): Promise<{ data: JournalEntry }> {
    const row = await req(apiClient.post(`/finance/journals/entries/${id}/post`, {}));
    return { data: beJournalEntryToFe(row) };
  },
  async reverse(_companyId: string, id: string): Promise<{ data: JournalEntry }> {
    const row = await req(apiClient.post(`/finance/journals/entries/${id}/reverse`, {}));
    return { data: beJournalEntryToFe(row) };
  },
  async getBooks(_companyId: string): Promise<{ data: any[] }> {
    const rows = recordsOf(await req(apiClient.get("/finance/journals")));
    return { data: rows };
  },
  async seedDefaults(_companyId: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.post("/finance/journals/seed", {}));
    return { data };
  },
};

/**
 * FE posting contract used by hooks/accounting-engine: build an entry,
 * optionally post it, get the FE-shaped entry back (NOT `{data}`).
 * Implemented as BE draft-create + post against a resolved journal book.
 */
async function postJournalWithBalances(
  companyId: string,
  dto: CreateJournalEntryDTO,
): Promise<JournalEntry> {
  const existing = await findExistingPostedEntry(dto);
  if (existing) return existing;

  const journalId = await resolveJournalBookId(companyId, dto);
  const created = await req(
    apiClient.post("/finance/journals/entries", feJournalEntryToBeCreate(dto, journalId)),
  );
  if (dto.status && dto.status !== "draft") {
    const posted = await req(
      apiClient.post(`/finance/journals/entries/${created.id}/post`, {}),
    );
    return beJournalEntryToFe(posted);
  }
  return beJournalEntryToFe(created);
}

/* ------------------------------------------------------------------ */
/* Vouchers                                                            */
/* ------------------------------------------------------------------ */

async function resolveVoucherAccounts(companyId: string): Promise<{
  cashId?: string;
  arId?: string;
  apId?: string;
}> {
  const { data: accounts } = await accountsNs.getAll(companyId);
  const bySubType = (subType: string) => accounts.find((a) => a.subType === subType)?.id;
  return {
    cashId: bySubType("cash") ?? bySubType("bank"),
    arId: bySubType("accounts_receivable"),
    apId: bySubType("accounts_payable"),
  };
}

const vouchersNs = {
  async getAll(_companyId: string): Promise<{ data: Voucher[] }> {
    const rows = await getList("/finance/vouchers");
    return { data: rows.map(beVoucherToFe) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: Voucher }> {
    const row = await req(apiClient.get(`/finance/vouchers/${id}`));
    return { data: beVoucherToFe(row) };
  },
  async create(companyId: string, dto: CreateVoucherDTO): Promise<{ data: Voucher }> {
    const { cashId, arId, apId } = await resolveVoucherAccounts(companyId);
    const amount = toMinor(dto.amount);
    const partyType = dto.voucherType === "receipt" ? "customer" : "vendor";
    let items: Array<Record<string, unknown>>;
    if (dto.voucherType === "receipt") {
      if (!cashId || !arId) throw new Error("Cash/bank or receivable account not configured");
      items = [
        { accountId: cashId, description: dto.partyName, debit: amount, credit: 0, partyId: dto.partyId, partyType },
        { accountId: arId, description: dto.invoiceNumber ?? dto.partyName, debit: 0, credit: amount, partyId: dto.partyId, partyType },
      ];
    } else {
      if (!cashId || !apId) throw new Error("Cash/bank or payable account not configured");
      items = [
        { accountId: apId, description: dto.partyName, debit: amount, credit: 0, partyId: dto.partyId, partyType },
        { accountId: cashId, description: dto.billNumber ?? dto.partyName, debit: 0, credit: amount, partyId: dto.partyId, partyType },
      ];
    }
    const row = await req(
      apiClient.post("/finance/vouchers", {
        companyId,
        ...feVoucherToBeBase(dto),
        items,
      }),
    );
    return { data: beVoucherToFe(row) };
  },
  async update(_companyId: string, id: string, patch: Partial<CreateVoucherDTO>): Promise<{ data: Voucher }> {
    const body: Record<string, unknown> = {};
    if (patch.voucherNumber !== undefined) body.voucherNumber = patch.voucherNumber;
    if (patch.voucherType !== undefined)
      body.type = patch.voucherType === "disbursement" ? "PAYMENT" : "RECEIPT";
    if (patch.date !== undefined) body.date = toIso(patch.date);
    if (patch.reference !== undefined) body.reference = patch.reference;
    if (patch.notes !== undefined) body.memo = patch.notes;
    const row = await req(apiClient.put(`/finance/vouchers/${id}`, body));
    return { data: beVoucherToFe(row) };
  },
  async delete(_companyId: string, id: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.delete(`/finance/vouchers/${id}`));
    return { data };
  },
  async post(_companyId: string, id: string): Promise<{ data: Voucher }> {
    const row = await req(apiClient.post(`/finance/vouchers/${id}/post`, {}));
    return { data: beVoucherToFe(row) };
  },
};

/* ------------------------------------------------------------------ */
/* Credit notes                                                        */
/* ------------------------------------------------------------------ */

const creditNotesNs = {
  async getAll(_companyId: string): Promise<{ data: CreditNote[] }> {
    const rows = await getList("/finance/credit-notes");
    return { data: rows.map(beCreditNoteToFe) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: CreditNote }> {
    const row = await req(apiClient.get(`/finance/credit-notes/${id}`));
    return { data: beCreditNoteToFe(row) };
  },
  async create(companyId: string, dto: CreateCreditNoteDTO): Promise<{ data: CreditNote }> {
    // Always create as DRAFT, then post: the BE post endpoint is the
    // status transition (ISSUED), the FE only knows draft/posted.
    const created = await req(
      apiClient.post("/finance/credit-notes", {
        companyId,
        ...feCreditNoteToBeBody(dto),
        status: "DRAFT",
      }),
    );
    if (dto.status === "posted") {
      const posted = await req(apiClient.post(`/finance/credit-notes/${created.id}/post`, {}));
      return { data: beCreditNoteToFe(posted) };
    }
    if (dto.status === "cancelled") {
      const cancelled = await req(apiClient.post(`/finance/credit-notes/${created.id}/cancel`, {}));
      return { data: beCreditNoteToFe(cancelled) };
    }
    return { data: beCreditNoteToFe(created) };
  },
  async update(_companyId: string, id: string, patch: UpdateCreditNoteDTO): Promise<{ data: CreditNote }> {
    const body = feCreditNoteToBeBody(patch);
    let row = await req(apiClient.put(`/finance/credit-notes/${id}`, body));
    if (patch.status === "posted" && row.status === "DRAFT") {
      row = await req(apiClient.post(`/finance/credit-notes/${id}/post`, {}));
    } else if (patch.status === "cancelled" && row.status !== "CANCELLED") {
      row = await req(apiClient.post(`/finance/credit-notes/${id}/cancel`, {}));
    }
    return { data: beCreditNoteToFe(row) };
  },
  async delete(_companyId: string, id: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.delete(`/finance/credit-notes/${id}`));
    return { data };
  },
  async post(_companyId: string, id: string): Promise<{ data: CreditNote }> {
    const row = await req(apiClient.post(`/finance/credit-notes/${id}/post`, {}));
    return { data: beCreditNoteToFe(row) };
  },
  async applyCreditNote(
    _companyId: string,
    id: string,
    params: { invoiceId: string; amount: number },
  ): Promise<{ data: CreditNote }> {
    const row = await req(
      apiClient.post(`/finance/credit-notes/${id}/apply`, {
        invoiceId: params.invoiceId,
        amount: toMinor(params.amount),
      }),
    );
    return { data: beCreditNoteToFe(row) };
  },
  async cancel(_companyId: string, id: string): Promise<{ data: CreditNote }> {
    const row = await req(apiClient.post(`/finance/credit-notes/${id}/cancel`, {}));
    return { data: beCreditNoteToFe(row) };
  },
};

/* ------------------------------------------------------------------ */
/* Products (+ categories/units stored in billing-settings extras)     */
/* ------------------------------------------------------------------ */

async function resolveProductRefs(
  dto: Partial<CreateProductDTO>,
): Promise<{ unitOfMeasure?: string; taxRateId?: string }> {
  const resolved: { unitOfMeasure?: string; taxRateId?: string } = {};
  if (dto.unitId !== undefined) {
    const extras = await getCatalogExtras();
    const units = extras.productUnits ?? [];
    const byId = units.find((u) => u.id === dto.unitId);
    const byName = units.find((u) => u.name === dto.unitId);
    resolved.unitOfMeasure = byId?.name ?? byName?.name ?? (dto.unitId || undefined);
  }
  if (dto.taxRateId !== undefined) {
    if (!dto.taxRateId) {
      resolved.taxRateId = undefined;
    } else {
      const rates = await fetchTaxRatesBe();
      const match = rates.find((t) => t.id === dto.taxRateId) ?? rates.find((t) => t.name === dto.taxRateId);
      resolved.taxRateId = match?.id;
    }
  }
  return resolved;
}

async function productUnitResolver(): Promise<(uom?: string | null) => string | undefined> {
  const extras = await getCatalogExtras();
  const units = extras.productUnits ?? [];
  return (uom) => {
    if (!uom) return undefined;
    return units.find((u) => u.name === uom)?.id ?? uom;
  };
}

const productsNs = {
  async getAll(_companyId: string): Promise<{ data: Product[] }> {
    const rows = await getList("/finance/products");
    const resolveUnitId = await productUnitResolver();
    return { data: rows.map((r) => beProductToFe(r, resolveUnitId)) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: Product }> {
    const row = await req(apiClient.get(`/finance/products/${id}`));
    const resolveUnitId = await productUnitResolver();
    return { data: beProductToFe(row, resolveUnitId) };
  },
  async create(companyId: string, dto: CreateProductDTO): Promise<{ data: Product }> {
    const resolved = await resolveProductRefs(dto);
    const row = await req(
      apiClient.post("/finance/products", { companyId, ...feProductToBeCreate(dto, resolved) }),
    );
    const resolveUnitId = await productUnitResolver();
    return { data: beProductToFe(row, resolveUnitId) };
  },
  async update(_companyId: string, id: string, patch: UpdateProductDTO): Promise<{ data: Product }> {
    const resolved = await resolveProductRefs(patch);
    const row = await req(
      apiClient.put(`/finance/products/${id}`, feProductToBeUpdate(patch, resolved)),
    );
    const resolveUnitId = await productUnitResolver();
    return { data: beProductToFe(row, resolveUnitId) };
  },
  async delete(_companyId: string, id: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.delete(`/finance/products/${id}`));
    return { data };
  },
  async adjustStock(
    _companyId: string,
    id: string,
    params: { quantity: number; type?: string; reference?: string },
  ): Promise<{ data: Product }> {
    const row = await req(
      apiClient.post(`/finance/products/${id}/adjust-stock`, {
        quantity: Math.trunc(num(params.quantity)),
        type: params.type,
        reference: params.reference,
      }),
    );
    const resolveUnitId = await productUnitResolver();
    return { data: beProductToFe(row, resolveUnitId) };
  },
};

const productCategoriesNs = {
  async getAll(_companyId: string): Promise<{ data: ProductCategory[] }> {
    const extras = await getCatalogExtras();
    return { data: (extras.productCategories ?? []) as ProductCategory[] };
  },
  async create(
    _companyId: string,
    dto: { name: string; description?: string },
  ): Promise<{ data: ProductCategory }> {
    const extras = await getCatalogExtras();
    const categories = extras.productCategories ?? [];
    const existing = categories.find((c) => c.name === dto.name);
    if (existing) return { data: existing as ProductCategory };
    const created = { id: slugId("cat", dto.name), name: dto.name, description: dto.description };
    await saveCatalogExtras({ productCategories: [...categories, created] });
    return { data: created as ProductCategory };
  },
  async update(
    _companyId: string,
    id: string,
    patch: Partial<{ name: string; description?: string }>,
  ): Promise<{ data: ProductCategory }> {
    const extras = await getCatalogExtras();
    const categories = (extras.productCategories ?? []).map((c) =>
      c.id === id ? { ...c, ...patch } : c,
    );
    await saveCatalogExtras({ productCategories: categories });
    return { data: categories.find((c) => c.id === id) as ProductCategory };
  },
  async delete(_companyId: string, id: string): Promise<{ data: unknown }> {
    const extras = await getCatalogExtras();
    const categories = (extras.productCategories ?? []).filter((c) => c.id !== id);
    await saveCatalogExtras({ productCategories: categories });
    return { data: { removed: true } };
  },
};

const productUnitsNs = {
  async getAll(_companyId: string): Promise<{ data: ProductUnit[] }> {
    const extras = await getCatalogExtras();
    return { data: (extras.productUnits ?? []) as ProductUnit[] };
  },
  async create(
    _companyId: string,
    dto: { name: string; abbreviation?: string },
  ): Promise<{ data: ProductUnit }> {
    const extras = await getCatalogExtras();
    const units = extras.productUnits ?? [];
    const existing = units.find((u) => u.name === dto.name);
    if (existing) return { data: existing as ProductUnit };
    const created = { id: slugId("unit", dto.name), name: dto.name, abbreviation: dto.abbreviation };
    await saveCatalogExtras({ productUnits: [...units, created] });
    return { data: created as ProductUnit };
  },
  async update(
    _companyId: string,
    id: string,
    patch: Partial<{ name: string; abbreviation?: string }>,
  ): Promise<{ data: ProductUnit }> {
    const extras = await getCatalogExtras();
    const units = (extras.productUnits ?? []).map((u) => (u.id === id ? { ...u, ...patch } : u));
    await saveCatalogExtras({ productUnits: units });
    return { data: units.find((u) => u.id === id) as ProductUnit };
  },
  async delete(_companyId: string, id: string): Promise<{ data: unknown }> {
    const extras = await getCatalogExtras();
    const units = (extras.productUnits ?? []).filter((u) => u.id !== id);
    await saveCatalogExtras({ productUnits: units });
    return { data: { removed: true } };
  },
};

/* ------------------------------------------------------------------ */
/* Cost centers, zakat, tax rates                                      */
/* ------------------------------------------------------------------ */

const costCentersNs = {
  async getAll(_companyId: string): Promise<{ data: CostCenter[] }> {
    const rows = await getList("/finance/cost-centers");
    return { data: rows.map(beCostCenterToFe) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: CostCenter }> {
    const row = await req(apiClient.get(`/finance/cost-centers/${id}`));
    return { data: beCostCenterToFe(row) };
  },
  async create(companyId: string, dto: CreateCostCenterDTO): Promise<{ data: CostCenter }> {
    const row = await req(
      apiClient.post("/finance/cost-centers", { companyId, ...feCostCenterToBe(dto) }),
    );
    return { data: beCostCenterToFe(row) };
  },
  async update(_companyId: string, id: string, patch: UpdateCostCenterDTO): Promise<{ data: CostCenter }> {
    const row = await req(apiClient.put(`/finance/cost-centers/${id}`, feCostCenterToBe(patch)));
    return { data: beCostCenterToFe(row) };
  },
  async delete(_companyId: string, id: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.delete(`/finance/cost-centers/${id}`));
    return { data };
  },
};

const zakatRecordsNs = {
  async getAll(_companyId: string): Promise<{ data: ZakatRecord[] }> {
    const rows = await getList("/finance/zakat");
    return { data: rows.map(beZakatToFe) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: ZakatRecord }> {
    const row = await req(apiClient.get(`/finance/zakat/${id}`));
    return { data: beZakatToFe(row) };
  },
  async create(companyId: string, dto: CreateZakatRecordDTO): Promise<{ data: ZakatRecord }> {
    const row = await req(
      apiClient.post("/finance/zakat", { companyId, ...feZakatToBeCreate(dto) }),
    );
    return { data: beZakatToFe(row) };
  },
  async update(_companyId: string, id: string, patch: UpdateZakatRecordDTO): Promise<{ data: ZakatRecord }> {
    const row = await req(apiClient.put(`/finance/zakat/${id}`, feZakatToBeUpdate(patch)));
    return { data: beZakatToFe(row) };
  },
  async delete(_companyId: string, id: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.delete(`/finance/zakat/${id}`));
    return { data };
  },
  async calculate(
    _companyId: string,
    params: {
      fiscalYear: string;
      calculationDate?: Date | string;
      eligibleAssets?: number;
      currentLiabilities?: number;
      rate?: number;
    },
  ): Promise<{ data: ZakatRecord }> {
    const row = await req(
      apiClient.post("/finance/zakat/calculate", {
        fiscalYear: params.fiscalYear,
        calculationDate: toIso(params.calculationDate),
        eligibleAssets: params.eligibleAssets === undefined ? undefined : toMinor(params.eligibleAssets),
        currentLiabilities:
          params.currentLiabilities === undefined ? undefined : toMinor(params.currentLiabilities),
        rate: params.rate,
      }),
    );
    return { data: beZakatToFe(row) };
  },
  async markPaid(
    _companyId: string,
    id: string,
    params: { paidAt?: Date | string; notes?: string },
  ): Promise<{ data: ZakatRecord }> {
    const row = await req(
      apiClient.post(`/finance/zakat/${id}/pay`, {
        paidAt: toIso(params.paidAt),
        notes: params.notes,
      }),
    );
    return { data: beZakatToFe(row) };
  },
};

const taxRatesNs = {
  async getAll(_companyId: string): Promise<{ data: TaxRateRecord[] }> {
    return { data: await fetchTaxRatesBe() };
  },
  async create(
    companyId: string,
    dto: { name: string; rate: number; isDefault?: boolean; isActive?: boolean; description?: string },
  ): Promise<{ data: TaxRateRecord }> {
    const row = await req(apiClient.post("/finance/tax-rates", { companyId, ...dto }));
    return { data: beTaxRateToFe(row) };
  },
  async update(
    _companyId: string,
    id: string,
    dto: Partial<{ name: string; rate: number; isDefault?: boolean; isActive?: boolean; description?: string }>,
  ): Promise<{ data: TaxRateRecord }> {
    const row = await req(apiClient.put(`/finance/tax-rates/${id}`, dto));
    return { data: beTaxRateToFe(row) };
  },
  async delete(_companyId: string, id: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.delete(`/finance/tax-rates/${id}`));
    return { data };
  },
  async setDefault(_companyId: string, id: string): Promise<{ data: TaxRateRecord }> {
    const row = await req(apiClient.post(`/finance/tax-rates/${id}/set-default`, {}));
    return { data: beTaxRateToFe(row) };
  },
};

/* ------------------------------------------------------------------ */
/* Billing settings                                                    */
/* ------------------------------------------------------------------ */

async function getSettingsMapped(_companyId: string): Promise<BillingSettings> {
  try {
    const [raw, taxRates] = await Promise.all([getRawSettings(), fetchTaxRatesBe()]);
    return beSettingsToFe(raw, taxRates);
  } catch (err: any) {
    // Roles without finance.settings.view (e.g. employee) still need a
    // usable settings object for read-only billing screens.
    if (isStatus(err, 403)) return beSettingsToFe(null, []);
    throw err;
  }
}

const settingsNs = {
  async get(companyId: string): Promise<{ data: BillingSettings }> {
    return { data: await getSettingsMapped(companyId) };
  },
  async update(companyId: string, patch: Partial<BillingSettings>): Promise<{ data: BillingSettings }> {
    const currentRaw = await getRawSettings().catch(() => ({}));
    const body = feSettingsToBeBody(patch, currentRaw);
    if (Object.keys(body).length > 0) {
      await req(apiClient.put("/finance/periods/settings", body));
    }
    if (patch.taxes !== undefined) {
      try {
        await syncTaxRates(companyId, patch.taxes);
      } catch {
        /* taxes JSON fallback already stored; sync is best-effort */
      }
    }
    return { data: await getSettingsMapped(companyId) };
  },
};

/* ------------------------------------------------------------------ */
/* Bank accounts + reconciliations + fixed assets + fiscal periods     */
/* ------------------------------------------------------------------ */

const bankAccountsNs = {
  async getAll(_companyId: string): Promise<{ data: BankAccountRecord[] }> {
    const rows = await getList("/finance/bank-accounts");
    return { data: rows.map(beBankAccountToFe) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: BankAccountRecord }> {
    const row = await req(apiClient.get(`/finance/bank-accounts/${id}`));
    return { data: beBankAccountToFe(row) };
  },
  async create(
    companyId: string,
    dto: {
      accountId: string;
      name: string;
      accountNumber?: string;
      iban?: string;
      swift?: string;
      currency?: string;
      openingBalance?: number;
      fees?: number;
    },
  ): Promise<{ data: BankAccountRecord }> {
    const row = await req(
      apiClient.post("/finance/bank-accounts", {
        companyId,
        accountId: dto.accountId,
        name: dto.name,
        accountNumber: dto.accountNumber,
        iban: dto.iban,
        swift: dto.swift,
        currency: dto.currency ?? "SAR",
        openingBalance: toMinor(dto.openingBalance ?? 0),
        fees: toMinor(dto.fees ?? 0),
      }),
    );
    return { data: beBankAccountToFe(row) };
  },
  async update(
    _companyId: string,
    id: string,
    patch: Partial<{
      name: string;
      accountNumber?: string;
      iban?: string;
      swift?: string;
      currency?: string;
      openingBalance?: number;
      fees?: number;
      isActive?: boolean;
    }>,
  ): Promise<{ data: BankAccountRecord }> {
    const body: Record<string, unknown> = { ...patch };
    if (patch.openingBalance !== undefined) body.openingBalance = toMinor(patch.openingBalance);
    if (patch.fees !== undefined) body.fees = toMinor(patch.fees);
    const row = await req(apiClient.put(`/finance/bank-accounts/${id}`, body));
    return { data: beBankAccountToFe(row) };
  },
  async delete(_companyId: string, id: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.delete(`/finance/bank-accounts/${id}`));
    return { data };
  },
};

const bankReconciliationsNs = {
  async getAll(_companyId: string): Promise<{ data: BankReconciliationRecord[] }> {
    const rows = await getList("/finance/bank-reconciliations");
    return { data: rows.map(beBankReconciliationToFe) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: BankReconciliationRecord }> {
    const row = await req(apiClient.get(`/finance/bank-reconciliations/${id}`));
    return { data: beBankReconciliationToFe(row) };
  },
  async create(
    companyId: string,
    dto: {
      bankAccountId: string;
      statementDate?: Date | string;
      statementBalance?: number;
      bookBalance?: number;
    },
  ): Promise<{ data: BankReconciliationRecord }> {
    const row = await req(
      apiClient.post("/finance/bank-reconciliations", {
        companyId,
        bankAccountId: dto.bankAccountId,
        statementDate: toIso(dto.statementDate),
        statementBalance: toMinor(dto.statementBalance ?? 0),
        bookBalance: toMinor(dto.bookBalance ?? 0),
      }),
    );
    return { data: beBankReconciliationToFe(row) };
  },
  async complete(_companyId: string, id: string): Promise<{ data: BankReconciliationRecord }> {
    const row = await req(apiClient.post(`/finance/bank-reconciliations/${id}/complete`, {}));
    return { data: beBankReconciliationToFe(row) };
  },
  async delete(_companyId: string, id: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.delete(`/finance/bank-reconciliations/${id}`));
    return { data };
  },
  async getUnmatched(
    _companyId: string,
    bankAccountId: string,
    statementDate: Date | string,
  ): Promise<{ data: { reconciliation: BankReconciliationRecord | null; payments: Payment[] } }> {
    const data = await req(
      apiClient.get("/finance/bank-reconciliations/unmatched", {
        params: { bankAccountId, statementDate: toIso(statementDate) },
      }),
    );
    return {
      data: {
        reconciliation: data?.reconciliation ? beBankReconciliationToFe(data.reconciliation) : null,
        payments: (data?.payments ?? []).map(bePaymentToFe),
      },
    };
  },
};

const fixedAssetsNs = {
  async getAll(_companyId: string): Promise<{ data: any[] }> {
    const rows = await getList("/finance/fixed-assets");
    return { data: rows.map(beFixedAssetToFe) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: any }> {
    const row = await req(apiClient.get(`/finance/fixed-assets/${id}`));
    return { data: beFixedAssetToFe(row) };
  },
  async create(companyId: string, dto: any): Promise<{ data: any }> {
    const row = await req(
      apiClient.post("/finance/fixed-assets", {
        companyId,
        assetNumber: dto.assetNumber ?? dto.assetCode,
        name: dto.name,
        description: dto.description ?? dto.notes,
        category: dto.category,
        purchaseDate: toIso(dto.purchaseDate),
        purchaseCost: toMinor(dto.purchaseCost ?? 0),
        salvageValue: toMinor(dto.salvageValue ?? 0),
        usefulLifeMonths: dto.usefulLifeMonths ?? Math.round(num(dto.usefulLifeYears) * 12),
        location: dto.location,
        assignedToId: dto.assignedToId || undefined,
      }),
    );
    return { data: beFixedAssetToFe(row) };
  },
  async update(_companyId: string, id: string, dto: any): Promise<{ data: any }> {
    const body: Record<string, unknown> = {};
    if (dto.name !== undefined) body.name = dto.name;
    if (dto.category !== undefined) body.category = dto.category;
    if (dto.location !== undefined) body.location = dto.location;
    if (dto.assignedToId !== undefined) body.assignedToId = dto.assignedToId || undefined;
    if (dto.description !== undefined || dto.notes !== undefined)
      body.description = dto.description ?? dto.notes;
    const row = await req(apiClient.put(`/finance/fixed-assets/${id}`, body));
    return { data: beFixedAssetToFe(row) };
  },
  async delete(_companyId: string, id: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.delete(`/finance/fixed-assets/${id}`));
    return { data };
  },
  async dispose(
    _companyId: string,
    id: string,
    params?: { disposalDate?: Date | string; disposalValue?: number; reason?: string },
  ): Promise<{ data: any }> {
    const row = await req(
      apiClient.post(`/finance/fixed-assets/${id}/dispose`, {
        disposalDate: toIso(params?.disposalDate),
        disposalValue: params?.disposalValue === undefined ? undefined : toMinor(params.disposalValue),
        reason: params?.reason,
      }),
    );
    return { data: beFixedAssetToFe(row) };
  },
  async runDepreciation(
    _companyId: string,
    params: { periodStart: Date | string; periodEnd: Date | string },
  ): Promise<{ data: any }> {
    const data = await req(
      apiClient.post("/finance/fixed-assets/depreciation/run", {
        periodStart: toIso(params.periodStart),
        periodEnd: toIso(params.periodEnd),
      }),
    );
    return { data };
  },
};

const fiscalPeriodsNs = {
  async getAll(_companyId: string): Promise<{ data: FiscalPeriodRecord[] }> {
    const data = await req(apiClient.get("/finance/periods"));
    return { data: recordsOf(data).map(beFiscalPeriodToFe) };
  },
  async getById(_companyId: string, id: string): Promise<{ data: FiscalPeriodRecord }> {
    const row = await req(apiClient.get(`/finance/periods/${id}`));
    return { data: beFiscalPeriodToFe(row) };
  },
  async create(
    _companyId: string,
    dto: { name: string; startDate: Date | string; endDate: Date | string },
  ): Promise<{ data: FiscalPeriodRecord }> {
    const row = await req(
      apiClient.post("/finance/periods", {
        name: dto.name,
        startDate: toIso(dto.startDate),
        endDate: toIso(dto.endDate),
      }),
    );
    return { data: beFiscalPeriodToFe(row) };
  },
  async update(
    _companyId: string,
    id: string,
    patch: Partial<{ name: string; startDate: Date | string; endDate: Date | string; isClosed: boolean }>,
  ): Promise<{ data: FiscalPeriodRecord }> {
    const body: Record<string, unknown> = {};
    if (patch.name !== undefined) body.name = patch.name;
    if (patch.startDate !== undefined) body.startDate = toIso(patch.startDate);
    if (patch.endDate !== undefined) body.endDate = toIso(patch.endDate);
    if (patch.isClosed !== undefined) body.isClosed = patch.isClosed;
    const row = await req(apiClient.put(`/finance/periods/${id}`, body));
    return { data: beFiscalPeriodToFe(row) };
  },
  async close(_companyId: string, id: string): Promise<{ data: FiscalPeriodRecord }> {
    const row = await req(apiClient.post(`/finance/periods/${id}/close`, {}));
    return { data: beFiscalPeriodToFe(row) };
  },
};

/* ------------------------------------------------------------------ */
/* Reports + document accounting posting                               */
/* ------------------------------------------------------------------ */

const reportsNs = {
  async trialBalance(_companyId: string, asOf?: Date | string): Promise<{ data: TrialBalanceRow[] }> {
    const data = await req(
      apiClient.get("/finance/reports/trial-balance", { params: { asOf: toIso(asOf) } }),
    );
    return { data: mapTrialBalance(data) };
  },
  async generalLedger(
    _companyId: string,
    params: { accountId?: string; fromDate?: Date | string; toDate?: Date | string; limit?: number; offset?: number },
  ): Promise<{ data: GeneralLedgerRow[] }> {
    const data = await req(
      apiClient.get("/finance/reports/general-ledger", {
        params: {
          accountId: params.accountId,
          fromDate: toIso(params.fromDate),
          toDate: toIso(params.toDate),
          limit: params.limit ?? LIST_LIMIT,
          offset: params.offset ?? 0,
        },
      }),
    );
    return { data: mapGeneralLedger(data) };
  },
  async profitLoss(
    _companyId: string,
    params: { fromDate?: Date | string; toDate?: Date | string },
  ): Promise<{ data: ProfitLossReport }> {
    const data = await req(
      apiClient.get("/finance/reports/profit-loss", {
        params: { fromDate: toIso(params.fromDate), toDate: toIso(params.toDate) },
      }),
    );
    return { data: mapProfitLoss(data) };
  },
  async balanceSheet(_companyId: string, asOf?: Date | string): Promise<{ data: BalanceSheetReport }> {
    const data = await req(
      apiClient.get("/finance/reports/balance-sheet", { params: { asOf: toIso(asOf) } }),
    );
    return { data: mapBalanceSheet(data) };
  },
};

const documentAccountingNs = {
  async postInvoice(_companyId: string, invoiceId: string): Promise<{ data: JournalEntry }> {
    const row = await req(apiClient.post(`/finance/documents/invoices/${invoiceId}/post`, {}));
    return { data: beJournalEntryToFe(row) };
  },
  async postBill(_companyId: string, billId: string): Promise<{ data: JournalEntry }> {
    const row = await req(apiClient.post(`/finance/documents/bills/${billId}/post`, {}));
    return { data: beJournalEntryToFe(row) };
  },
  async postPayment(_companyId: string, paymentId: string): Promise<{ data: JournalEntry }> {
    const row = await req(apiClient.post(`/finance/documents/payments/${paymentId}/post`, {}));
    return { data: beJournalEntryToFe(row) };
  },
  async postVoucher(_companyId: string, voucherId: string): Promise<{ data: JournalEntry }> {
    const row = await req(apiClient.post(`/finance/documents/vouchers/${voucherId}/post`, {}));
    return { data: beJournalEntryToFe(row) };
  },
  async getDefaultAccounts(_companyId: string): Promise<{ data: unknown }> {
    const data = await req(apiClient.get("/finance/documents/default-accounts"));
    return { data };
  },
};

/* ------------------------------------------------------------------ */
/* Sequence number reservation                                         */
/* ------------------------------------------------------------------ */

const SEQUENCE_TYPES: Record<string, { type: string; prefix: string; padding: number; settingsKey?: "invoice" | "zakat" }> = {
  invoice: { type: "invoice", prefix: "INV-", padding: 4, settingsKey: "invoice" },
  bill: { type: "bill", prefix: "BILL-", padding: 4 },
  receipt: { type: "receipt_voucher", prefix: "RV-", padding: 4 },
  disbursement: { type: "payment_voucher", prefix: "PV-", padding: 4 },
  credit_note: { type: "credit_note", prefix: "CN-", padding: 4 },
  payment: { type: "payment", prefix: "PAY-", padding: 4 },
  zakat: { type: "zakat", prefix: "ZKT-", padding: 4, settingsKey: "zakat" },
  quotation: { type: "quotation", prefix: "QUO-", padding: 4 },
  estimate: { type: "estimate", prefix: "EST-", padding: 4 },
  proposal: { type: "proposal", prefix: "PRP-", padding: 4 },
};

async function reserveSequence(companyId: string, kind: string): Promise<string> {
  const spec = SEQUENCE_TYPES[kind] ?? { type: kind, prefix: `${kind.toUpperCase()}-`, padding: 4 };
  try {
    const data = await req(apiClient.post(`/finance/periods/sequences/next/${spec.type}`, {}));
    if (data?.number) return String(data.number);
  } catch {
    /* sequence missing or no manage permission — try to create + retry */
  }
  try {
    // Seed the backend sequence from billing settings when available so
    // numbering continues where the FE settings left off.
    let prefix = spec.prefix;
    let padding = spec.padding;
    let nextNumber = 1;
    try {
      const settings = await getSettingsMapped(companyId);
      const seq = spec.settingsKey === "zakat" ? settings.zakatSequence : settings.invoiceSequence;
      if (spec.settingsKey && seq) {
        prefix = seq.prefix || prefix;
        padding = seq.padding || padding;
        nextNumber = seq.nextNumber || 1;
      }
    } catch {
      /* defaults */
    }
    await req(
      apiClient.post("/finance/periods/sequences", {
        type: spec.type,
        prefix,
        padding,
        nextNumber,
      }),
    );
    const data = await req(apiClient.post(`/finance/periods/sequences/next/${spec.type}`, {}));
    if (data?.number) return String(data.number);
  } catch {
    /* fall through to the settings-based local generation */
  }
  // Last resort: generate from settings JSON (sequences there are kept in
  // sync by the settings screens) without persisting the increment.
  const settings = await getSettingsMapped(companyId).catch(() => null);
  const seq = spec.settingsKey === "zakat" ? settings?.zakatSequence : settings?.invoiceSequence;
  const prefix = seq?.prefix || spec.prefix;
  const padding = seq?.padding || spec.padding;
  const next = seq?.nextNumber || 1;
  const key = `droo.seq.${spec.type}`;
  try {
    const stored = Number(localStorage.getItem(key) ?? "0");
    const value = Math.max(next, stored + 1);
    localStorage.setItem(key, String(value));
    return `${prefix}${String(value).padStart(padding, "0")}`;
  } catch {
    return `${prefix}${String(next).padStart(padding, "0")}`;
  }
}

/* ------------------------------------------------------------------ */
/* Generic documents (backend has invoices only)                       */
/* ------------------------------------------------------------------ */

function genericCreateToInvoiceDto(dto: CreateGenericDocumentDTO): CreateInvoiceDTO {
  return {
    invoiceNumber: dto.documentNumber,
    status: (dto.status === "accepted" || dto.status === "sent"
      ? "sent"
      : dto.status === "completed" || dto.status === "paid"
        ? "paid"
        : dto.status === "rejected" || dto.status === "cancelled"
          ? "cancelled"
          : "draft") as CreateInvoiceDTO["status"],
    customerId: dto.toEntity?.id ?? "",
    customerName: dto.toEntity?.name,
    issueDate: dto.issueDate,
    dueDate: dto.dueDate ?? dto.issueDate,
    items: (dto.items ?? []).map((item: any) => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      taxRate: item.taxRate ?? 0,
      taxRateId: item.taxRateId,
      productId: item.productId ?? undefined,
      discount: item.discount ?? 0,
      total: item.total ?? 0,
    })),
    subTotal: dto.subTotal ?? 0,
    totalTax: dto.totalTax ?? 0,
    totalDiscount: dto.totalDiscount ?? 0,
    grandTotal: dto.grandTotal ?? 0,
    amountPaid: dto.amountPaid,
    currency: dto.currency ?? "SAR",
    notes: dto.notes,
    termsAndConditions: dto.termsAndConditions,
    paymentTermDays: dto.paymentTermDays,
    quotationId: dto.quotationId,
  } as CreateInvoiceDTO;
}

const documentsNs = {
  async getAll(companyId: string): Promise<{ data: GenericDocument[] }> {
    const { data } = await invoicesNs.getAll(companyId);
    return { data: data.map((inv) => invoiceToGenericDocument(inv)) };
  },
  async getById(companyId: string, id: string): Promise<{ data: GenericDocument }> {
    const { data } = await invoicesNs.getById(companyId, id);
    return { data: invoiceToGenericDocument(data) };
  },
  async create(companyId: string, dto: CreateGenericDocumentDTO): Promise<{ data: GenericDocument }> {
    const { data } = await invoicesNs.create(companyId, genericCreateToInvoiceDto(dto));
    return { data: invoiceToGenericDocument(data) };
  },
  async update(
    companyId: string,
    id: string,
    dto: Partial<CreateGenericDocumentDTO>,
  ): Promise<{ data: GenericDocument }> {
    const full = genericCreateToInvoiceDto(dto as CreateGenericDocumentDTO);
    const { data } = await invoicesNs.update(companyId, id, full as UpdateInvoiceDTO);
    return { data: invoiceToGenericDocument(data) };
  },
  async delete(companyId: string, id: string): Promise<{ data: unknown }> {
    return invoicesNs.delete(companyId, id);
  },
  async getByEntity(
    companyId: string,
    entityType: string,
    entityId: string,
    documentType?: string,
  ): Promise<{ data: GenericDocument[] }> {
    void entityType;
    void documentType;
    const { data } = await invoicesNs.getAll(companyId);
    const filtered = data.filter(
      (inv) => inv.customerId === entityId || inv.id === entityId,
    );
    return { data: filtered.map((inv) => invoiceToGenericDocument(inv)) };
  },
  async getByRelatedEntity(
    companyId: string,
    entityType: string,
    entityId: string,
    documentType?: string,
  ): Promise<{ data: GenericDocument[] }> {
    return documentsNs.getByEntity(companyId, entityType, entityId, documentType);
  },
};

export const GenericDocumentService = {
  getAll: (companyId: string, _options?: unknown) => documentsNs.getAll(companyId),
  getById: (companyId: string, id: string) => documentsNs.getById(companyId, id),
  getByEntity: (
    companyId: string,
    entityType: string,
    entityId: string,
    documentType?: string,
  ) => documentsNs.getByEntity(companyId, entityType, entityId, documentType),
  getByRelatedEntity: (companyId: string, entityType: string, entityId: string, documentType?: string) =>
    documentsNs.getByRelatedEntity(companyId, entityType, entityId, documentType),
  create: (companyId: string, dto: CreateGenericDocumentDTO) => documentsNs.create(companyId, dto),
  update: (companyId: string, id: string, dto: Partial<CreateGenericDocumentDTO>) =>
    documentsNs.update(companyId, id, dto),
  delete: (companyId: string, id: string) => documentsNs.delete(companyId, id),
};

/* ------------------------------------------------------------------ */
/* Invoice public share (no backend endpoint — local snapshot store)   */
/* ------------------------------------------------------------------ */

export interface InvoiceSnapshotCompany {
  name: string;
  address?: string;
  commercialRegister?: string;
  taxNumber?: string;
  phone?: string;
  email?: string;
  logoUrl?: string;
  [key: string]: unknown;
}

/** Flat snapshot persisted by publishInvoiceSnapshotShare (invoice fields
 * plus print-context company/customer/settings at the top level). The
 * company/customer payloads are print-passthrough objects (CompanyProfile /
 * Contact), typed loosely here to avoid a cross-feature type dependency. */
export interface InvoiceSnapshot extends Invoice {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  company: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  customer?: any;
  settings?: BillingSettings | null;
}

export interface InvoicePublicShare extends Omit<Invoice, "id" | "status"> {
  id?: string;
  status?: string;
  snapshot?: InvoiceSnapshot | null;
  pdfUrl?: string;
  pdfBase64?: string;
  isRevoked?: boolean;
}

/** Snapshot invoices are stored as plain JSON; restore Date objects. */
export function hydrateInvoiceFromSnapshot(snapshot: InvoiceSnapshot | null | undefined) {
  if (!snapshot) return null;
  const { company, customer, settings, ...invoiceFields } = snapshot as InvoiceSnapshot & Record<string, any>;
  const invoice = {
    ...invoiceFields,
    issueDate: toDate(invoiceFields.issueDate) as Date,
    dueDate: toDate(invoiceFields.dueDate) as Date,
    createdAt: toDate(invoiceFields.createdAt),
    updatedAt: toDate(invoiceFields.updatedAt),
    items: (invoiceFields.items ?? []).map((item: any) => ({ ...item })),
  } as Invoice;
  return {
    invoice,
    company: (company ?? {}) as any,
    customer,
    settings: settings ?? null,
    amountDue: Math.max(0, (invoice.grandTotal ?? 0) - (invoice.amountPaid ?? 0)),
  };
}

export function createInvoiceShareToken(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function shareTokenKey(token: string): string {
  return `droo.invoiceShare.${token}`;
}
function snapshotKey(token: string): string {
  return `invoice-snapshot-share:${token}`;
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function invoicePdfShareUrl(token: string): string {
  return `${window.location.origin}/i/${token}`;
}

export async function publishInvoiceSnapshotShare(params: {
  companyId: string;
  invoice: Invoice;
  shareToken: string;
  settings?: BillingSettings | null;
  company?: any;
  customer?: unknown;
  locale?: string;
}): Promise<{ url: string }> {
  try {
    localStorage.setItem(shareTokenKey(params.shareToken), params.invoice.id ?? "");
    localStorage.setItem(
      snapshotKey(params.shareToken),
      JSON.stringify({
        ...params.invoice,
        company: params.company ?? { name: "" },
        customer: params.customer ?? null,
        settings: params.settings ?? null,
      }),
    );
  } catch {
    /* storage unavailable */
  }
  return { url: invoicePdfShareUrl(params.shareToken) };
}

export async function publishInvoicePdfShare(params: {
  companyId: string;
  invoice: Invoice;
  shareToken: string;
  printElement?: unknown;
  settings?: BillingSettings | null;
  company?: any;
  customer?: unknown;
  locale?: string;
}): Promise<{ url: string; pdfUrl: string }> {
  try {
    localStorage.setItem(shareTokenKey(params.shareToken), params.invoice.id ?? "");
    const existing = readJson<any>(snapshotKey(params.shareToken)) ?? {
      ...params.invoice,
      company: params.company ?? { name: "" },
      customer: params.customer ?? null,
      settings: params.settings ?? null,
    };
    localStorage.setItem(snapshotKey(params.shareToken), JSON.stringify(existing));
  } catch {
    /* storage unavailable */
  }
  // No backend storage endpoint exists for share PDFs; the snapshot above
  // is what the public page renders from. An empty pdfUrl tells callers
  // (which check `pdfUrl.startsWith("http")`) to skip persisting a URL.
  return { url: invoicePdfShareUrl(params.shareToken), pdfUrl: "" };
}

/**
 * Resolve a public share token. The backend exposes no public invoice
 * endpoint, so this can only succeed from the local snapshot store
 * (same browser) or an authenticated session that minted the token.
 * Cross-device QR access needs a backend public endpoint — see
 * docs/FINANCE_BACKEND_INTEGRATION.md ("Known backend gaps").
 */
export async function getInvoiceByShareToken(token: string): Promise<InvoicePublicShare> {
  const snapshot = readJson<InvoiceSnapshot>(snapshotKey(token));
  if (snapshot?.invoiceNumber) {
    return {
      ...snapshot,
      snapshot,
      status: snapshot.status,
      isRevoked: false,
    };
  }
  const invoiceId = (() => {
    try {
      return localStorage.getItem(shareTokenKey(token));
    } catch {
      return null;
    }
  })();
  if (invoiceId) {
    const { data: invoice } = await invoicesNs.getById("", invoiceId);
    const settings = await getSettingsMapped("").catch(() => null);
    const snap: InvoiceSnapshot = {
      ...invoice,
      company: { name: "" },
      customer: null,
      settings,
    };
    return { ...invoice, snapshot: snap, isRevoked: false };
  }
  throw new Error("Invoice share not found");
}

export const InvoiceShareService = {
  async createInvoiceShareToken(
    _companyId: string,
    invoiceId: string,
    _expiresIn?: string | number,
  ): Promise<{ token: string; url: string; expiresAt?: string }> {
    const token =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    try {
      localStorage.setItem(shareTokenKey(token), invoiceId);
    } catch {
      /* storage unavailable */
    }
    return { token, url: invoicePdfShareUrl(token) };
  },
  async revokeInvoiceShareToken(_companyId: string, token: string): Promise<{ data: unknown }> {
    try {
      localStorage.removeItem(shareTokenKey(token));
      localStorage.removeItem(snapshotKey(token));
    } catch {
      /* storage unavailable */
    }
    return { data: { revoked: true } };
  },
  getInvoiceByShareToken: (token: string) => getInvoiceByShareToken(token),
};

/* ------------------------------------------------------------------ */
/* BillingService facade                                               */
/* ------------------------------------------------------------------ */

export const BillingService = {
  accounts: accountsNs,
  invoices: invoicesNs,
  bills: billsNs,
  payments: paymentsNs,
  journals: journalsNs,
  vouchers: vouchersNs,
  creditNotes: creditNotesNs,
  products: productsNs,
  productCategories: productCategoriesNs,
  productUnits: productUnitsNs,
  costCenters: costCentersNs,
  zakatRecords: zakatRecordsNs,
  taxRates: taxRatesNs,
  settings: settingsNs,
  bankAccounts: bankAccountsNs,
  bankReconciliations: bankReconciliationsNs,
  fixedAssets: fixedAssetsNs,
  fiscalPeriods: fiscalPeriodsNs,
  reports: reportsNs,
  documentAccounting: documentAccountingNs,
  documents: documentsNs,

  postJournalWithBalances,

  executeCustomerPaymentTransaction: (companyId: string, params: { invoiceId: string; payment: Partial<CreatePaymentDTO> & { amount: number } }) =>
    paymentsNs.executeCustomerPaymentTransaction(companyId, params),
  executeVendorPaymentTransaction: (companyId: string, params: { billId?: string; payment: Partial<CreatePaymentDTO> & { amount: number } }) =>
    paymentsNs.executeVendorPaymentTransaction(companyId, params),

  reserveInvoiceNumber: (companyId: string) => reserveSequence(companyId, "invoice"),
  reserveVoucherNumber: (companyId: string, type: string) =>
    reserveSequence(companyId, type === "disbursement" ? "disbursement" : "receipt"),
  reserveDocumentNumber: (companyId: string, kind: string) => reserveSequence(companyId, kind),

  feBillItemsToBe,
  feCreditNoteItemsToBe,
  feInvoiceItemsToBe,
  toMinor,
  fromMinor,
};

/* ------------------------------------------------------------------ */
/* RTK slice (invoices only — the shapes the old RTK endpoints served) */
/* ------------------------------------------------------------------ */

export const billingApi = createApi({
  reducerPath: "billingApi",
  baseQuery: axiosBaseQuery(),
  tagTypes: ["Invoice", "InvoicePayment"],
  endpoints: (builder) => ({
    listInvoices: builder.query<Invoice[], { companyId?: string } | void>({
      query: () => ({ url: "/finance/invoices", method: "GET" }),
      transformResponse: (raw: any) => recordsOf(raw?.data ?? raw).map(beInvoiceToFe),
      providesTags: ["Invoice"],
    }),
    getInvoice: builder.query<Invoice, string>({
      query: (id) => ({ url: `/finance/invoices/${id}`, method: "GET" }),
      transformResponse: (raw: any) => beInvoiceToFe(raw?.data ?? raw),
      providesTags: (_r, _e, id) => [{ type: "Invoice", id }],
    }),
    createInvoice: builder.mutation<Invoice, CreateInvoiceDTO & { companyId: string }>({
      query: ({ companyId, ...dto }) => ({
        url: "/finance/invoices",
        method: "POST",
        data: { companyId, ...feInvoiceToBeCreate(dto as CreateInvoiceDTO) },
      }),
      transformResponse: (raw: any, _meta, arg) =>
        restoreInvoiceItemRefs(beInvoiceToFe(raw?.data ?? raw), (arg as any).items),
      invalidatesTags: ["Invoice"],
    }),
    updateInvoice: builder.mutation<
      Invoice,
      { id: string; data: UpdateInvoiceDTO }
    >({
      query: ({ id, data }) => ({
        url: `/finance/invoices/${id}`,
        method: "PUT",
        data: feInvoiceToBeUpdate(data),
      }),
      transformResponse: (raw: any, _meta, arg) =>
        restoreInvoiceItemRefs(beInvoiceToFe(raw?.data ?? raw), arg.data.items),
      invalidatesTags: ["Invoice"],
    }),
    deleteInvoice: builder.mutation<{ removed: boolean }, string>({
      query: (id) => ({ url: `/finance/invoices/${id}`, method: "DELETE" }),
      transformResponse: (raw: any) => raw?.data ?? raw,
      invalidatesTags: ["Invoice"],
    }),
    listInvoicePayments: builder.query<any[], { invoiceId: string }>({
      query: ({ invoiceId }) => ({
        url: "/finance/invoices/payments",
        method: "GET",
        params: { invoiceId },
      }),
      transformResponse: (raw: any) => recordsOf(raw?.data ?? raw),
      providesTags: ["InvoicePayment"],
    }),
    createInvoicePayment: builder.mutation<
      any,
      { invoiceId: string; amount: number; paymentMethod?: string; reference?: string; paidAt?: string }
    >({
      query: ({ amount, paidAt, ...rest }) => ({
        url: "/finance/invoices/payments",
        method: "POST",
        data: {
          ...rest,
          amount: toMinor(amount),
          paidAt: paidAt ? toIso(new Date(paidAt)) : undefined,
        },
      }),
      invalidatesTags: ["Invoice", "InvoicePayment"],
    }),
  }),
});

export const {
  useListInvoicesQuery,
  useGetInvoiceQuery,
  useCreateInvoiceMutation,
  useUpdateInvoiceMutation,
  useDeleteInvoiceMutation,
  useListInvoicePaymentsQuery,
  useCreateInvoicePaymentMutation,
} = billingApi;
