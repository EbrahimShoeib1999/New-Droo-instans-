import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";

export interface LeaveBalance {
  id: string;
  employeeId: string;
  year: number;
  annualDays: number;
  usedDays: number;
  remainingDays: number;
  carriedOverDays?: number;
}

export interface CreateLeaveBalanceInput {
  employeeId: string;
  year: number;
  annualDays: number;
  carriedOverDays?: number;
}

export const leaveBalancesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // List leave balances
    listLeaveBalances: builder.query<LeaveBalance[], void>({
      query: () => ({ url: "/hr/leave-balances" }),
      transformResponse: (response: ApiResponse<LeaveBalance[]>) => response.data ?? [],
      providesTags: ["LeaveBalance"],
    }),

    // Get leave balance by ID
    getLeaveBalance: builder.query<LeaveBalance, string>({
      query: (id) => ({ url: `/hr/leave-balances/${id}` }),
      transformResponse: (response: ApiResponse<LeaveBalance>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "LeaveBalance", id }],
    }),

    // Create or update leave balance
    upsertLeaveBalance: builder.mutation<LeaveBalance, CreateLeaveBalanceInput>({
      query: (input) => ({
        url: "/hr/leave-balances",
        method: "POST",
        data: input,
      }),
      transformResponse: (response: ApiResponse<LeaveBalance>) => response.data,
      invalidatesTags: ["LeaveBalance"],
    }),

    // Replace leave balance
    replaceLeaveBalance: builder.mutation<LeaveBalance, { id: string; input: Partial<CreateLeaveBalanceInput> }>({
      query: ({ id, input }) => ({
        url: `/hr/leave-balances/${id}`,
        method: "PUT",
        data: input,
      }),
      transformResponse: (response: ApiResponse<LeaveBalance>) => response.data,
      invalidatesTags: (_result, _error, { id }) => [{ type: "LeaveBalance", id }],
    }),

    // Remove leave balance
    removeLeaveBalance: builder.mutation<void, string>({
      query: (id) => ({
        url: `/hr/leave-balances/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["LeaveBalance"],
    }),
  }),
});

export const {
  useListLeaveBalancesQuery,
  useGetLeaveBalanceQuery,
  useUpsertLeaveBalanceMutation,
  useReplaceLeaveBalanceMutation,
  useRemoveLeaveBalanceMutation,
} = leaveBalancesApi;

