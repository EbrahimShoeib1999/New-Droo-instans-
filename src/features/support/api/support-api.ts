import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";

export interface SupportEscalation {
  id: string;
  userId: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  createdAt: string;
}

export const supportApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Escalate support request
    escalateSupport: builder.mutation<SupportEscalation, Partial<SupportEscalation>>({
      query: (data) => ({
        url: "/support/escalate",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<SupportEscalation>) => response.data,
    }),
  }),
});

export const {
  useEscalateSupportMutation,
} = supportApi;
