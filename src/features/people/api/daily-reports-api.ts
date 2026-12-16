import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";

export interface DailyReport {
  id: string;
  employeeId: string;
  attendanceId?: string;
  date: string;
  tasks: string[];
  challenges?: string;
  plans?: string;
  status: string;
  reviewedAt?: string;
  reviewedBy?: string;
  createdAt: string;
}

export const dailyReportsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Create daily report
    createDailyReport: builder.mutation<DailyReport, Partial<DailyReport>>({
      query: (data) => ({
        url: "/daily-reports",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<DailyReport>) => response.data,
      invalidatesTags: ["DailyReport"],
    }),
    appendCompletedTask: builder.mutation<DailyReport, { taskId: string }>({
      query: ({ taskId }) => ({
        url: "/daily-reports/today/completed-task",
        method: "POST",
        data: { taskId },
      }),
      transformResponse: (response: ApiResponse<DailyReport>) => response.data,
      invalidatesTags: ["DailyReport"],
    }),
    listDailyReports: builder.query<DailyReport[], void>({
      query: () => ({ url: "/daily-reports" }),
      transformResponse: (response: ApiResponse<DailyReport[]>) => response.data ?? [],
      providesTags: ["DailyReport"],
    }),
    findByAttendance: builder.query<DailyReport, string>({
      query: (attendanceId) => ({ url: `/daily-reports/attendance/${attendanceId}` }),
      transformResponse: (response: ApiResponse<DailyReport>) => response.data,
      providesTags: ["DailyReport"],
    }),
    reviewDailyReport: builder.mutation<DailyReport, { id: string; approved: boolean; feedback?: string }>({
      query: ({ id, approved, feedback }) => ({
        url: `/daily-reports/${id}/review`,
        method: "PUT",
        data: { approved, feedback },
      }),
      transformResponse: (response: ApiResponse<DailyReport>) => response.data,
      invalidatesTags: ["DailyReport"],
    }),
  }),
});

export const {
  useCreateDailyReportMutation,
  useAppendCompletedTaskMutation,
  useListDailyReportsQuery,
  useFindByAttendanceQuery,
  useReviewDailyReportMutation,
} = dailyReportsApi;

export const DailyReportsService = {
  async createDailyReport(
    _companyId: string,
    data: Partial<{
      id: string;
      employeeId: string;
      attendanceId?: string;
      date: string;
      tasks: string[];
      challenges?: string;
      plans?: string;
      status: string;
      reviewedAt?: string;
      reviewedBy?: string;
      createdAt: string;
    }>,
  ): Promise<{
    id: string;
    employeeId: string;
    attendanceId?: string;
    date: string;
    tasks: string[];
    challenges?: string;
    plans?: string;
    status: string;
    reviewedAt?: string;
    reviewedBy?: string;
    createdAt: string;
  }> {
    const response = await store
      .dispatch(dailyReportsApi.endpoints.createDailyReport.initiate(data))
      .unwrap();
    return response.data;
  },

  async getDailyReportByAttendance(
    _companyId: string,
    attendanceId: string,
  ): Promise<{
    id: string;
    employeeId: string;
    attendanceId?: string;
    date: string;
    tasks: string[];
    challenges?: string;
    plans?: string;
    status: string;
    reviewedAt?: string;
    reviewedBy?: string;
    createdAt: string;
  }> {
    const response = await store
      .dispatch(
        dailyReportsApi.endpoints.findByAttendance.initiate(attendanceId, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response.data;
  },

  async listDailyReports(
    _companyId: string,
  ): Promise<{
    id: string;
    employeeId: string;
    attendanceId?: string;
    date: string;
    tasks: string[];
    challenges?: string;
    plans?: string;
    status: string;
    reviewedAt?: string;
    reviewedBy?: string;
    createdAt: string;
  }[]> {
    const response = await store
      .dispatch(
        dailyReportsApi.endpoints.listDailyReports.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response.data;
  },
};

export { PeopleService } from "./employees-api";

