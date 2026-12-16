import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCompany } from "@/features/companies/context/company-context";
import { useAuthStore } from "@/stores/auth.store";
import { LeadConversionService } from "../api/crm-api";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { QUERY_KEYS } from "@/lib/constants";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "@/app/store";
import { baseApi } from "@/api/base-api";

export function useConvertLeadMutation() {
  const { t } = useTranslation("crm");
  const { companyId } = useCompany();
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const dispatch = useDispatch<AppDispatch>();
  return useMutation({
    mutationFn: (leadId: string) => {
      if (!userId) throw new Error("Not authenticated");
      return LeadConversionService.convertToContact(companyId!, leadId, userId);
    },
    onSuccess: (_result, leadId) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.crm.all });
      if (companyId) {
        dispatch(
          baseApi.util.invalidateTags([
            { type: "CrmLead", id: `${companyId}:LIST` },
            { type: "CrmLead", id: `${companyId}:${leadId}` },
            { type: "CrmContact", id: `${companyId}:LIST` },
            { type: "CrmDeal", id: `${companyId}:LIST` },
          ]),
        );
      }
      toast.success(t("leads.convert.success"));
    },
    onError: () => toast.error(t("leads.convert.failed")),
  });
}
