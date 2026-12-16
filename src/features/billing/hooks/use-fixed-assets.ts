import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BillingService } from "../api/billing-api";
import { useCompany } from "@/features/companies/context/company-context";
import type {
  CreateFixedAssetDTO,
  DepreciationScheduleItem,
  FixedAsset,
} from "../schemas/fixed-asset";

/**
 * Fixed assets hook backed by `/finance/fixed-assets`.
 *
 * The depreciation *schedule* shape the page renders is still computed
 * client-side (yearly periods), but posted flags/amounts are overlaid
 * from backend `depreciationEntries`, and "post depreciation" runs the
 * real backend depreciation run for that calendar year.
 */

function buildSchedule(asset: any): DepreciationScheduleItem[] {
  const years = Math.max(0, Math.trunc(asset.usefulLifeYears || 0));
  const startYear = new Date(asset.purchaseDate).getFullYear() || new Date().getFullYear();
  const entriesByYear = new Map<number, any>();
  for (const e of asset.depreciationEntries ?? []) {
    const y = e.periodStart instanceof Date ? e.periodStart.getFullYear() : new Date(e.periodStart).getFullYear();
    if (!Number.isNaN(y)) entriesByYear.set(y, e);
  }

  const items: DepreciationScheduleItem[] = [];
  let accumulated = 0;
  let bookValue = asset.purchaseCost;
  for (let i = 0; i < years; i++) {
    const year = startYear + i;
    const annual =
      asset.depreciationMethod === "declining_balance"
        ? Math.max(0, bookValue * 0.2)
        : years > 0
          ? (asset.purchaseCost - asset.salvageValue) / years
          : 0;
    accumulated += annual;
    bookValue = Math.max(asset.salvageValue, asset.purchaseCost - accumulated);
    const posted = entriesByYear.get(year);
    items.push({
      period: `${year}-12`,
      year,
      depreciationAmount: posted ? posted.depreciation : Math.round(annual * 100) / 100,
      accumulatedDepreciation: posted ? posted.accumulated : Math.round(accumulated * 100) / 100,
      bookValue: posted ? posted.bookValue : Math.round(bookValue * 100) / 100,
      isPosted: Boolean(posted),
    });
  }
  return items;
}

function toFixedAsset(raw: any): FixedAsset {
  return {
    id: raw.id,
    assetCode: raw.assetCode,
    name: raw.name,
    category: raw.category,
    purchaseDate: raw.purchaseDate,
    purchaseCost: raw.purchaseCost,
    salvageValue: raw.salvageValue,
    usefulLifeYears: raw.usefulLifeYears,
    depreciationMethod: raw.depreciationMethod,
    accumulatedDepreciation: raw.accumulatedDepreciation,
    currentBookValue: raw.currentBookValue,
    status: raw.status === "disposed" || raw.status === "sold" ? "disposed" : raw.status,
    schedule: buildSchedule(raw),
  } as FixedAsset;
}

export function useFixedAssets() {
  const { companyId } = useCompany();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["billing", "fixedAssets", companyId],
    queryFn: async () => {
      const res = await BillingService.fixedAssets.getAll(companyId!);
      return res.data.map(toFixedAsset);
    },
    enabled: !!companyId,
  });

  const assets = useMemo(() => query.data ?? [], [query.data]);

  const stats = useMemo(
    () => ({
      totalCost: assets.reduce((s, a) => s + a.purchaseCost, 0),
      totalAccumulated: assets.reduce((s, a) => s + a.accumulatedDepreciation, 0),
      totalBookValue: assets.reduce((s, a) => s + a.currentBookValue, 0),
      count: assets.length,
    }),
    [assets],
  );

  const createMutation = useMutation({
    mutationFn: async (dto: CreateFixedAssetDTO) => {
      return BillingService.fixedAssets.create(companyId!, {
        assetNumber: dto.assetCode,
        name: dto.name,
        category: dto.category,
        purchaseDate: dto.purchaseDate,
        purchaseCost: dto.purchaseCost,
        salvageValue: dto.salvageValue,
        usefulLifeYears: dto.usefulLifeYears,
        depreciationMethod: dto.depreciationMethod,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["billing", "fixedAssets"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to create fixed asset");
    },
  });

  const depreciationMutation = useMutation({
    mutationFn: async (vars: { assetId: string; year: number }) => {
      void vars.assetId;
      // The backend depreciation run is company-wide for the period; the
      // per-asset button posts that asset's year via the run window.
      return BillingService.fixedAssets.runDepreciation(companyId!, {
        periodStart: `${vars.year}-01-01`,
        periodEnd: `${vars.year}-12-31`,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["billing", "fixedAssets"] });
      void queryClient.invalidateQueries({ queryKey: ["billing", "accounts"] });
      void queryClient.invalidateQueries({ queryKey: ["billing", "journals"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to run depreciation");
    },
  });

  const addAsset = (dto: CreateFixedAssetDTO) => {
    createMutation.mutate(dto);
  };

  const postDepreciation = (assetId: string, year: number) => {
    depreciationMutation.mutate({ assetId, year });
  };

  return {
    assets,
    stats,
    addAsset,
    postDepreciation,
    isLoading: query.isLoading,
    isError: query.isError,
  };
}
