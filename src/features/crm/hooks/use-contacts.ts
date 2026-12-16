import { useCallback, useMemo } from "react";
import { useCompany } from "@/features/companies/context/company-context";
import { useAuthStore } from "@/stores/auth.store";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import {
  useCreateCrmContactMutation,
  useDeleteCrmContactMutation,
  useGetCrmContactQuery,
  useListCrmContactsQuery,
  useUpdateCrmContactMutation,
} from "../api/crm-api";
import type { CreateContactDTO, UpdateContactDTO } from "../types/contacts.types";
import { filterCrmRecordsByAccess } from "../utils/crm-access.utils";
import { useRtkMutation } from "./use-rtk-mutation";

export function useContactsQuery() {
  const { companyId } = useCompany();
  const user = useAuthStore((state) => state.user);
  const query = useListCrmContactsQuery(companyId ?? "", { skip: !companyId });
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

export function useContactQuery(contactId: string) {
  const { companyId } = useCompany();
  return useGetCrmContactQuery(
    { companyId: companyId ?? "", id: contactId },
    { skip: !companyId || !contactId },
  );
}

export function useCreateContactMutation() {
  const { t } = useTranslation("crm");
  const { companyId } = useCompany();
  const [trigger, state] = useCreateCrmContactMutation();
  const onSuccess = useCallback(() => {
    toast.success(t("contacts.toast.created"));
  }, [t]);
  const onError = useCallback(() => {
    toast.error(t("contacts.toast.createFailed"));
  }, [t]);
  const runTrigger = useCallback(
    (data: CreateContactDTO) => {
      if (!companyId) throw new Error("A company is required to create a contact.");
      return trigger({ companyId, data });
    },
    [companyId, trigger],
  );
  return useRtkMutation<CreateContactDTO, Awaited<ReturnType<ReturnType<typeof trigger>["unwrap"]>>>(
    runTrigger,
    state,
    onSuccess,
    onError,
  );
}

export function useUpdateContactMutation() {
  const { t } = useTranslation("crm");
  const { companyId } = useCompany();
  const [trigger, state] = useUpdateCrmContactMutation();
  const onSuccess = useCallback(() => {
    toast.success(t("contacts.toast.updated"));
  }, [t]);
  const onError = useCallback(() => {
    toast.error(t("contacts.toast.updateFailed"));
  }, [t]);
  const runTrigger = useCallback(
    (args: { id: string; data: UpdateContactDTO }) => {
      if (!companyId) throw new Error("A company is required to update a contact.");
      return trigger({ companyId, ...args });
    },
    [companyId, trigger],
  );
  return useRtkMutation<
    { id: string; data: UpdateContactDTO },
    Awaited<ReturnType<ReturnType<typeof trigger>["unwrap"]>>
  >(
    runTrigger,
    state,
    onSuccess,
    onError,
  );
}

export function useDeleteContactMutation() {
  const { t } = useTranslation("crm");
  const { companyId } = useCompany();
  const [trigger, state] = useDeleteCrmContactMutation();
  const onSuccess = useCallback(() => {
    toast.success(t("contacts.toast.deleted", { defaultValue: "Contact deleted successfully" }));
  }, [t]);
  const onError = useCallback(() => {
    toast.error(t("contacts.toast.deleteFailed", { defaultValue: "Failed to delete contact" }));
  }, [t]);
  const runTrigger = useCallback(
    (id: string) => {
      if (!companyId) throw new Error("A company is required to delete a contact.");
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
