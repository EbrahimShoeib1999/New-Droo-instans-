import { useCallback, useMemo } from "react";
import { useCompany } from "@/features/companies/context/company-context";
import { useAuthStore } from "@/stores/auth.store";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import {
  useCreateCrmDealMutation,
  useDeleteCrmDealMutation,
  useGetCrmDealQuery,
  useListCrmDealsQuery,
  useUpdateCrmDealMutation,
} from "../api/crm-api";
import type { CreateDealDTO, UpdateDealDTO } from "../types/deals.types";
import { filterCrmRecordsByAccess } from "../utils/crm-access.utils";
import {
  normalizeDealStage,
  DEAL_STAGE_PROBABILITY,
  normalizeDealProbability,
} from "../constants/deal-workflow";
import { useRtkMutation } from "./use-rtk-mutation";

export function useDealsQuery() {
  const { companyId } = useCompany();
  const user = useAuthStore((state) => state.user);
  const query = useListCrmDealsQuery(companyId ?? "", { skip: !companyId });
  const data = useMemo(
    () =>
      query.data
        ? {
            ...query.data,
            data: filterCrmRecordsByAccess(
              query.data.data.map((deal) => ({
                ...deal,
                stage: normalizeDealStage(deal.stage),
              })),
              user,
            ),
          }
        : undefined,
    [query.data, user],
  );
  return { ...query, data };
}

export function useDealQuery(dealId: string) {
  const { companyId } = useCompany();
  const query = useGetCrmDealQuery(
    { companyId: companyId ?? "", id: dealId },
    { skip: !companyId || !dealId },
  );
  const data = useMemo(
    () =>
      query.data
        ? {
            ...query.data,
            data: {
              ...query.data.data,
              stage: normalizeDealStage(query.data.data.stage),
            },
          }
        : undefined,
    [query.data],
  );
  return { ...query, data };
}

export function useCreateDealMutation() {
  const { t } = useTranslation("crm");
  const { companyId } = useCompany();
  const [trigger, state] = useCreateCrmDealMutation();
  const onSuccess = useCallback(() => {
    toast.success(t("deals.toast.created", "Deal created successfully"));
  }, [t]);
  const onError = useCallback(() => {
    toast.error(t("deals.toast.createFailed", "Failed to create deal"));
  }, [t]);
  const runTrigger = useCallback(
    (data: CreateDealDTO) => {
      if (!companyId) throw new Error("A company is required to create a deal.");
      return trigger({
        companyId,
        data: {
          ...data,
          probability: normalizeDealProbability(
            data.probability ?? DEAL_STAGE_PROBABILITY[data.stage],
          ),
        },
      });
    },
    [companyId, trigger],
  );
  const create = useRtkMutation<
    CreateDealDTO,
    Awaited<ReturnType<ReturnType<typeof trigger>["unwrap"]>>
  >(
    runTrigger,
    state,
    onSuccess,
    onError,
  );
  return create;
}

export function useUpdateDealMutation() {
  const { t } = useTranslation("crm");
  const { companyId } = useCompany();
  const [trigger, state] = useUpdateCrmDealMutation();
  const onSuccess = useCallback(() => {
    toast.success(t("deals.toast.updated", "Deal updated successfully"));
  }, [t]);
  const onError = useCallback(() => {
    toast.error(t("deals.toast.updateFailed", "Failed to update deal"));
  }, [t]);
  const runTrigger = useCallback(
    (args: { id: string; data: UpdateDealDTO }) => {
      if (!companyId) throw new Error("A company is required to update a deal.");
      return trigger({ companyId, ...args });
    },
    [companyId, trigger],
  );
  return useRtkMutation<
    { id: string; data: UpdateDealDTO },
    Awaited<ReturnType<ReturnType<typeof trigger>["unwrap"]>>
  >(
    runTrigger,
    state,
    onSuccess,
    onError,
  );
}

export function useUpdateDealStageMutation() {
  const update = useUpdateDealMutation();
  return {
    ...update,
    mutate: ({ id, stage }: { id: string; stage: UpdateDealDTO["stage"] }) =>
      update.mutate({
        id,
        data: {
          stage,
          probability: stage ? DEAL_STAGE_PROBABILITY[stage] : undefined,
        },
      }),
    mutateAsync: ({ id, stage }: { id: string; stage: UpdateDealDTO["stage"] }) =>
      update.mutateAsync({
        id,
        data: {
          stage,
          probability: stage ? DEAL_STAGE_PROBABILITY[stage] : undefined,
        },
      }),
  };
}

export function useDeleteDealMutation() {
  const { t } = useTranslation("crm");
  const { companyId } = useCompany();
  const [trigger, state] = useDeleteCrmDealMutation();
  const onSuccess = useCallback(() => {
    toast.success(t("deals.toast.deleted", "Deal deleted successfully"));
  }, [t]);
  const onError = useCallback(() => {
    toast.error(t("deals.toast.deleteFailed", "Failed to delete deal"));
  }, [t]);
  const runTrigger = useCallback(
    (id: string) => {
      if (!companyId) throw new Error("A company is required to delete a deal.");
      return trigger({ companyId, id });
    },
    [companyId, trigger],
  );
  return useRtkMutation<string, Awaited<ReturnType<ReturnType<typeof trigger>["unwrap"]>>>(
    runTrigger,
    state,
    onSuccess,
    onError,
  );
}
