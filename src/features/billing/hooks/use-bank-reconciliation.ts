import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BillingService } from "../api/billing-api";
import { useCompany } from "@/features/companies/context/company-context";
import type {
  BankReconciliationSummary,
  BankStatementItem,
} from "../schemas/bank-reconciliation";
import type { Payment } from "../schemas/payment";

/**
 * Bank reconciliation hook, integrated with the backend bank accounts,
 * payment ledger, and reconciliation records.
 *
 * Data model mapping: the backend has no statement-line CRUD — its
 * reconciliation workflow runs over `Payment` rows linked to a bank
 * account. Statement items therefore derive from real payments
 * (receipt = credit, payment = debit); match/unmatch and statement
 * import remain session-local overlays on those real rows (documented
 * in docs/FINANCE_BACKEND_INTEGRATION.md). Balances come from the
 * first bank account + its latest completed reconciliation.
 */

type MatchOverlay = {
  matchedTransactionId?: string;
  matchedTransactionType?: BankStatementItem["matchedTransactionType"];
  reconciled: boolean;
};

function paymentToStatementItem(p: Payment): BankStatementItem {
  const amount = p.type === "vendor" ? -Math.abs(p.amount) : Math.abs(p.amount);
  const d = p.date instanceof Date ? p.date : new Date(p.date as unknown as string);
  return {
    id: p.id ?? "",
    date: Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10),
    description: p.reference || p.notes || `${p.type} payment`,
    reference: p.reference,
    amount,
    type: amount < 0 ? "debit" : "credit",
    status: (p as any).journalEntryId ? "reconciled" : "unreconciled",
    matchedTransactionId: p.invoiceId ?? p.billId,
    matchedTransactionType: p.invoiceId ? "invoice" : p.billId ? "bill" : undefined,
  };
}

export function useBankReconciliation() {
  const { companyId } = useCompany();
  const [overlays, setOverlays] = useState<Record<string, MatchOverlay>>({});
  const [imported, setImported] = useState<BankStatementItem[]>([]);

  const paymentsQuery = useQuery({
    queryKey: ["billing", "payments", companyId],
    queryFn: async () => {
      const res = await BillingService.payments.getAll(companyId!);
      return res.data;
    },
    enabled: !!companyId,
  });

  const bankAccountsQuery = useQuery({
    queryKey: ["billing", "bankAccounts", companyId],
    queryFn: async () => {
      const res = await BillingService.bankAccounts.getAll(companyId!);
      return res.data;
    },
    enabled: !!companyId,
  });

  const reconciliationsQuery = useQuery({
    queryKey: ["billing", "bankReconciliations", companyId],
    queryFn: async () => {
      const res = await BillingService.bankReconciliations.getAll(companyId!);
      return res.data;
    },
    enabled: !!companyId,
  });

  const accountsQuery = useQuery({
    queryKey: ["billing", "accounts", companyId],
    queryFn: async () => {
      const res = await BillingService.accounts.getAll(companyId!);
      return res.data;
    },
    enabled: !!companyId,
  });

  const items: BankStatementItem[] = useMemo(() => {
    const fromPayments = (paymentsQuery.data ?? []).map((p) => {
      const item = paymentToStatementItem(p);
      const overlay = overlays[item.id];
      if (overlay) {
        return {
          ...item,
          status: overlay.reconciled ? ("reconciled" as const) : ("unreconciled" as const),
          matchedTransactionId: overlay.matchedTransactionId ?? item.matchedTransactionId,
          matchedTransactionType:
            overlay.matchedTransactionType ?? item.matchedTransactionType,
        };
      }
      return item;
    });
    return [...imported, ...fromPayments];
  }, [paymentsQuery.data, overlays, imported]);

  const summary: BankReconciliationSummary = useMemo(() => {
    const bankAccount = bankAccountsQuery.data?.[0];
    const reconciliations = reconciliationsQuery.data ?? [];
    const latest =
      [...reconciliations]
        .filter((r) => !bankAccount || r.bankAccountId === bankAccount.id)
        .sort((a, b) =>
          String(b.statementDate ?? "").localeCompare(String(a.statementDate ?? "")),
        )[0];

    const bookBalance = bankAccount
      ? (accountsQuery.data ?? []).find((a) => a.id === bankAccount.accountId)
          ?.currentBalance ?? bankAccount.currentBalance
      : items.reduce((s, i) => s + i.amount, 0);

    const statementClosing = latest?.statementBalance ?? bankAccount?.currentBalance ?? 0;
    const statementOpening = bankAccount?.openingBalance ?? 0;
    const reconciledCount = items.filter((i) => i.status === "reconciled").length;

    return {
      statementDate: latest?.statementDate
        ? new Date(latest.statementDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      bankAccountName: bankAccount?.name ?? "—",
      accountNumber: bankAccount?.iban || bankAccount?.accountNumber || "—",
      statementOpeningBalance: statementOpening,
      statementClosingBalance: statementClosing,
      bookBalance,
      reconciledCount,
      unreconciledCount: items.length - reconciledCount,
      differenceAmount: Math.round((statementClosing - bookBalance) * 100) / 100,
    };
  }, [items, bankAccountsQuery.data, reconciliationsQuery.data, accountsQuery.data]);

  const matchItem = (
    itemId: string,
    matchedTransactionId: string,
    matchedTransactionType?: BankStatementItem["matchedTransactionType"],
  ) => {
    setOverlays((prev) => ({
      ...prev,
      [itemId]: { matchedTransactionId, matchedTransactionType, reconciled: true },
    }));
  };

  const unmatchItem = (itemId: string) => {
    imported.some((i) => i.id === itemId)
      ? setImported((prev) => prev.filter((i) => i.id !== itemId))
      : setOverlays((prev) => ({
          ...prev,
          [itemId]: { reconciled: false, matchedTransactionId: undefined, matchedTransactionType: undefined },
        }));
  };

  const importStatement = (
    newItems: Array<Omit<BankStatementItem, "id" | "status"> & Partial<Pick<BankStatementItem, "id" | "status">>>,
  ) => {
    const normalized: BankStatementItem[] = newItems.map((item, i) => ({
      ...item,
      id: item.id ?? `imported-${Date.now()}-${i}`,
      status: item.status ?? "unreconciled",
    }));
    setImported((prev) => [...normalized, ...prev]);
  };

  return {
    items,
    summary,
    matchItem,
    unmatchItem,
    importStatement,
    bankAccounts: bankAccountsQuery.data ?? [],
    reconciliations: reconciliationsQuery.data ?? [],
    isLoading:
      paymentsQuery.isLoading || bankAccountsQuery.isLoading || reconciliationsQuery.isLoading,
  };
}
