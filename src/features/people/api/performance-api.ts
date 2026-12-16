import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";

export interface PerformanceCycle {
  id: string;
  name: string;
  type: string;
  start: string;
  end: string;
  status: string;
  createdAt: string;
}

export interface Appraisal {
  id: string;
  cycleId?: string;
  employeeId: string;
  grade?: string;
  points?: number;
  updatedBy?: string;
  updatedAt?: string;
}

export interface MyAppraisal extends Appraisal {
  cycleName: string;
  cycleType: string;
}

export const performanceApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listPerformanceCycles: builder.query<PerformanceCycle[], void>({
      query: () => ({ url: "/performance-cycles" }),
      transformResponse: (response: ApiResponse<PerformanceCycle[]>) => response.data ?? [],
      providesTags: ["Performance"],
    }),
    createPerformanceCycle: builder.mutation<PerformanceCycle, Partial<PerformanceCycle>>({
      query: (data) => ({
        url: "/performance-cycles",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<PerformanceCycle>) => response.data,
      invalidatesTags: ["Performance"],
    }),

    getMyAppraisals: builder.query<MyAppraisal[], void>({
      query: () => ({ url: "/performance-cycles/me/appraisals" }),
      transformResponse: (response: ApiResponse<MyAppraisal[]>) => response.data ?? [],
      providesTags: ["Performance"],
    }),
    listAppraisals: builder.query<Appraisal[], string>({
      query: (cycleId) => ({ url: `/performance-cycles/${cycleId}/appraisals` }),
      transformResponse: (response: ApiResponse<Appraisal[]>) => response.data ?? [],
      providesTags: ["Performance"],
    }),
    saveAppraisal: builder.mutation<Appraisal, { cycleId: string; employeeId: string; grade?: string; points?: number }>({
      query: ({ cycleId, employeeId, grade, points }) => ({
        url: `/performance-cycles/${cycleId}/appraisals/${employeeId}`,
        method: "PUT",
        data: { grade, points },
      }),
      transformResponse: (response: ApiResponse<Appraisal>) => response.data,
      invalidatesTags: ["Performance"],
    }),
  }),
});

export const {
  useListPerformanceCyclesQuery,
  useCreatePerformanceCycleMutation,
  useGetMyAppraisalsQuery,
  useListAppraisalsQuery,
  useSaveAppraisalMutation,
} = performanceApi;

