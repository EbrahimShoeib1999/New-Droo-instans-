import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";

export interface EmployeeWorkConfig {
  employeeId: string;
  attendanceCheckMode: string;
  allowRemoteTimer: boolean;
  workType: string | null;
  workLocationIds: string[];
}

export interface UpdateEmployeeWorkConfigInput {
  attendanceCheckMode?: string;
  allowRemoteTimer?: boolean;
  workType?: string;
  workLocationIds?: string[];
}

export const employeeWorkConfigApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Get employee work config
    getEmployeeWorkConfig: builder.query<EmployeeWorkConfig, string>({
      query: (employeeId) => ({ url: `/hr/employees/${employeeId}/work-config` }),
      transformResponse: (response: ApiResponse<EmployeeWorkConfig>) => response.data,
      providesTags: (_result, _error, employeeId) => [{ type: "Employee", id: employeeId }],
    }),

    // Update employee work config
    updateEmployeeWorkConfig: builder.mutation<
      EmployeeWorkConfig,
      { employeeId: string; input: UpdateEmployeeWorkConfigInput }
    >({
      query: ({ employeeId, input }) => ({
        url: `/hr/employees/${employeeId}/work-config`,
        method: "PUT",
        data: input,
      }),
      transformResponse: (response: ApiResponse<EmployeeWorkConfig>) => response.data,
      invalidatesTags: (_result, _error, { employeeId }) => [{ type: "Employee", id: employeeId }],
    }),
  }),
});

export const {
  useGetEmployeeWorkConfigQuery,
  useUpdateEmployeeWorkConfigMutation,
} = employeeWorkConfigApi;

