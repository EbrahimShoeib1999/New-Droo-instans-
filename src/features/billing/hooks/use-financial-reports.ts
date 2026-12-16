import { useQuery } from "@tanstack/react-query";
import { BillingService } from "../api/billing-api";
import { useCompany } from "@/features/companies/context/company-context";

/**
 * Financial reports from the backend (`/finance/reports/*`):
 * trial balance, general ledger, profit & loss, balance sheet.
 * Amounts are returned in major units (the facade converts the
 * backend's minor units).
 */

export function useTrialBalance(asOf?: Date | string | null) {
  const { companyId } = useCompany();
  return useQuery({
    queryKey: ["billing", "reports", "trialBalance", companyId, asOf ? String(asOf) : null],
    queryFn: async () => {
      const res = await BillingService.reports.trialBalance(companyId!, asOf ?? undefined);
      return res.data;
    },
    enabled: !!companyId,
  });
}

export function useProfitLoss(params: { fromDate?: Date | string | null; toDate?: Date | string | null }) {
  const { companyId } = useCompany();
  return useQuery({
    queryKey: [
      "billing",
      "reports",
      "profitLoss",
      companyId,
      params.fromDate ? String(params.fromDate) : null,
      params.toDate ? String(params.toDate) : null,
    ],
    queryFn: async () => {
      const res = await BillingService.reports.profitLoss(companyId!, {
        fromDate: params.fromDate ?? undefined,
        toDate: params.toDate ?? undefined,
      });
      return res.data;
    },
    enabled: !!companyId,
  });
}

export function useBalanceSheet(asOf?: Date | string | null) {
  const { companyId } = useCompany();
  return useQuery({
    queryKey: ["billing", "reports", "balanceSheet", companyId, asOf ? String(asOf) : null],
    queryFn: async () => {
      const res = await BillingService.reports.balanceSheet(companyId!, asOf ?? undefined);
      return res.data;
    },
    enabled: !!companyId,
  });
}

export function useGeneralLedger(params: {
  accountId?: string;
  fromDate?: Date | string | null;
  toDate?: Date | string | null;
}) {
  const { companyId } = useCompany();
  return useQuery({
    queryKey: [
      "billing",
      "reports",
      "generalLedger",
      companyId,
      params.accountId ?? null,
      params.fromDate ? String(params.fromDate) : null,
      params.toDate ? String(params.toDate) : null,
    ],
    queryFn: async () => {
      const res = await BillingService.reports.generalLedger(companyId!, {
        accountId: params.accountId,
        fromDate: params.fromDate ?? undefined,
        toDate: params.toDate ?? undefined,
      });
      return res.data;
    },
    enabled: !!companyId,
  });
}
