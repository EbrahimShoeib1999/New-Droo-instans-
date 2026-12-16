import { useCallback, useMemo } from "react";
import { useCompany } from "@/features/companies/context/company-context";
import { useAuthStore } from "@/stores/auth.store";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import {
  useCreateCrmLeadMutation,
  useDeleteCrmLeadMutation,
  useGetCrmLeadQuery,
  useListCrmLeadsQuery,
  useUpdateCrmLeadMutation,
} from "../api/crm-api";
import type { CreateLeadDTO, UpdateLeadDTO } from "../types/leads.types";
import { filterCrmRecordsByAccess } from "../utils/crm-access.utils";
import { useRtkMutation } from "./use-rtk-mutation";

export function useLeadsQuery() {
  const { companyId } = useCompany();
  const user = useAuthStore((state) => state.user);
  const query = useListCrmLeadsQuery(companyId ?? "", { skip: !companyId });
  const data = useMemo(
    () =>
      query.data
        ? {
            ...query.data,
            data: filterCrmRecordsByAccess(query.data.data, user),
          }
        : undefined,
    [query.data, user],
  );
  return { ...query, data };
}

export function useLeadQuery(leadId: string) {
  const { companyId } = useCompany();
  return useGetCrmLeadQuery(
    { companyId: companyId ?? "", id: leadId },
    { skip: !companyId || !leadId },
  );
}

export function useCreateLeadMutation() {
  const { t } = useTranslation("crm");
  const { companyId } = useCompany();
  const [trigger, state] = useCreateCrmLeadMutation();
  const onSuccess = useCallback(() => {
    toast.success(t("leads.toast.created"));
  }, [t]);
  const onError = useCallback(() => {
    toast.error(t("leads.toast.createFailed"));
  }, [t]);
  const runTrigger = useCallback(
    (data: CreateLeadDTO) => {
      if (!companyId) throw new Error("A company is required to create a lead.");
      return trigger({ companyId, data });
    },
    [companyId, trigger],
  );
  return useRtkMutation<CreateLeadDTO, Awaited<ReturnType<ReturnType<typeof trigger>["unwrap"]>>>(
    runTrigger,
    state,
    onSuccess,
    onError,
  );
}

export function useUpdateLeadMutation() {
  const { t } = useTranslation("crm");
  const { companyId } = useCompany();
  const [trigger, state] = useUpdateCrmLeadMutation();
  const onSuccess = useCallback(() => {
    toast.success(t("leads.toast.updated"));
  }, [t]);
  const onError = useCallback(() => {
    toast.error(t("leads.toast.updateFailed"));
  }, [t]);
  const runTrigger = useCallback(
    (args: { id: string; data: UpdateLeadDTO }) => {
      if (!companyId) throw new Error("A company is required to update a lead.");
      return trigger({ companyId, ...args });
    },
    [companyId, trigger],
  );
  return useRtkMutation<
    { id: string; data: UpdateLeadDTO },
    Awaited<ReturnType<ReturnType<typeof trigger>["unwrap"]>>
  >(
    runTrigger,
    state,
    onSuccess,
    onError,
  );
}

export function useDeleteLeadMutation() {
  const { t } = useTranslation("crm");
  const { companyId } = useCompany();
  const [trigger, state] = useDeleteCrmLeadMutation();
  const onSuccess = useCallback(() => {
    toast.success(t("leads.toast.deleted", { defaultValue: "Lead deleted successfully" }));
  }, [t]);
  const onError = useCallback(() => {
    toast.error(t("leads.toast.deleteFailed", { defaultValue: "Failed to delete lead" }));
  }, [t]);
  const runTrigger = useCallback(
    (id: string) => {
      if (!companyId) throw new Error("A company is required to delete a lead.");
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
