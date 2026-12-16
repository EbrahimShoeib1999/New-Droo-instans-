import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BillingService } from "../api/billing-api";
import { useCompany } from "@/features/companies/context/company-context";
import type { FiscalYear, LockDateSettings } from "../schemas/fiscal-closing";

/**
 * Fiscal closing hook backed by `/finance/periods` + `/finance/reports`.
 *
 * Backend fiscal periods are the source of truth: a closed period is a
 * locked year. Totals per year come from the backend profit & loss
 * report for the period window. The "lock date" concept maps to the
 * latest closed period end (the backend has no free-standing lock-date
 * setting).
 */

function dateOnly(d?: Date | string | null): string {
  if (!d) return "";
  const date = d instanceof Date ? d : new Date(d);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

export function useFiscalClosing() {
  const { companyId } = useCompany();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["billing", "fiscalPeriods", companyId],
    queryFn: async () => {
      const { data: periods } = await BillingService.fiscalPeriods.getAll(companyId!);
      const years: FiscalYear[] = await Promise.all(
        periods.map(async (p) => {
          const start = dateOnly(p.startDate);
          const end = dateOnly(p.endDate);
          let totals = { revenue: 0, expenses: 0, netProfit: 0 };
          try {
            const pl = await BillingService.reports.profitLoss(companyId!, {
              fromDate: p.startDate,
              toDate: p.endDate,
            });
            totals = pl.data;
          } catch {
            /* totals stay zero if the report fails */
          }
          return {
            year: p.startDate ? new Date(p.startDate).getFullYear() : 0,
            startDate: start,
            endDate: end,
            status: p.isClosed ? "closed" : "open",
            totalRevenue: totals.revenue,
            totalExpense: totals.expenses,
            netProfitLoss: totals.netProfit,
            closedAt: p.closedAt ? dateOnly(p.closedAt) : undefined,
          } as FiscalYear;
        }),
      );
      return { periods, years };
    },
    enabled: !!companyId,
  });

  const years = useMemo(() => query.data?.years ?? [], [query.data]);
  const periods = useMemo(() => query.data?.periods ?? [], [query.data]);

  const lockSettings: LockDateSettings = useMemo(() => {
    const closed = periods.filter((p) => p.isClosed);
    if (!closed.length) return { isLocked: false };
    const latest = [...closed].sort(
      (a, b) => dateOnly(b.endDate).localeCompare(dateOnly(a.endDate)),
    )[0];
    return {
      isLocked: true,
      lockDate: dateOnly(latest.endDate),
      lockReason: undefined,
    };
  }, [periods]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["billing", "fiscalPeriods"] });
  };

  const closeMutation = useMutation({
    mutationFn: async (periodId: string) =>
      BillingService.fiscalPeriods.close(companyId!, periodId),
    onSuccess: invalidate,
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to update fiscal period");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (vars: { id: string; isClosed: boolean }) =>
      BillingService.fiscalPeriods.update(companyId!, vars.id, { isClosed: vars.isClosed }),
    onSuccess: invalidate,
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to update fiscal period");
    },
  });

  const updateLockDate = (date: string, _reason?: string) => {
    const period = periods.find(
      (p) => dateOnly(p.startDate) <= date && date <= dateOnly(p.endDate),
    );
    if (!period) {
      toast.error("No fiscal period contains the lock date");
      return;
    }
    closeMutation.mutate(period.id);
  };

  const removeLockDate = () => {
    const closed = periods
      .filter((p) => p.isClosed)
      .sort((a, b) => dateOnly(b.endDate).localeCompare(dateOnly(a.endDate)));
    if (!closed.length) return;
    updateMutation.mutate({ id: closed[0].id, isClosed: false });
  };

  const closeFiscalYear = (year: number) => {
    const period = periods.find(
      (p) => (p.startDate ? new Date(p.startDate).getFullYear() : 0) === year,
    );
    if (!period) {
      toast.error("Fiscal period not found for year");
      return;
    }
    closeMutation.mutate(period.id);
  };

  return {
    years,
    lockSettings,
    updateLockDate,
    removeLockDate,
    closeFiscalYear,
    periods,
    isLoading: query.isLoading,
    isError: query.isError,
  };
}
