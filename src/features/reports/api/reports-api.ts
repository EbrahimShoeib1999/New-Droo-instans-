import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";

export interface DailyReport {
  date: string;
  totalEmployees: number;
  present: number;
  absent: number;
  late: number;
}

export interface PerformanceReport {
  cycleId: string;
  averageRating: number;
  completedAppraisals: number;
  pendingAppraisals: number;
}

export const reportsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Daily report
    getDailyReport: builder.query<DailyReport, { date?: string }>({
      query: (params) => ({
        url: "/reports/daily",
        params,
      }),
      transformResponse: (response: ApiResponse<DailyReport>) => response.data,
      providesTags: ["Report"],
    }),

    // Performance report
    getPerformanceReport: builder.query<PerformanceReport, { cycleId?: string }>({
      query: (params) => ({
        url: "/reports/performance",
        params,
      }),
      transformResponse: (response: ApiResponse<PerformanceReport>) => response.data,
      providesTags: ["Report"],
    }),
  }),
});

export const {
  useGetDailyReportQuery,
  useGetPerformanceReportQuery,
} = reportsApi;
