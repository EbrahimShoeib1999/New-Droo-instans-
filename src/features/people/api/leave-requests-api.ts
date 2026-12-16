import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";
import type { LeaveRequest } from "../types/people.types";

export interface CreateLeaveRequestInput {
  employeeId: string;
  startDate: string;
  endDate: string;
  reason: string;
  type?: string;
}

export interface UpdateLeaveRequestInput {
  status?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
}

export const leaveRequestsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // List leave requests
    listLeaveRequests: builder.query<LeaveRequest[], void>({
      query: () => ({ url: "/hr/leave-requests" }),
      transformResponse: (response: ApiResponse<LeaveRequest[]>) => response.data ?? [],
      providesTags: ["LeaveRequest"],
    }),

    // Get leave request by ID
    getLeaveRequest: builder.query<LeaveRequest, string>({
      query: (id) => ({ url: `/hr/leave-requests/${id}` }),
      transformResponse: (response: ApiResponse<LeaveRequest>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "LeaveRequest", id }],
    }),

    // Create leave request
    createLeaveRequest: builder.mutation<LeaveRequest, CreateLeaveRequestInput>({
      query: (input) => ({
        url: "/hr/leave-requests",
        method: "POST",
        data: input,
      }),
      transformResponse: (response: ApiResponse<LeaveRequest>) => response.data,
      invalidatesTags: ["LeaveRequest"],
    }),

    // Update leave request
    updateLeaveRequest: builder.mutation<LeaveRequest, { id: string; input: UpdateLeaveRequestInput }>({
      query: ({ id, input }) => ({
        url: `/hr/leave-requests/${id}`,
        method: "PUT",
        data: input,
      }),
      transformResponse: (response: ApiResponse<LeaveRequest>) => response.data,
      invalidatesTags: (_result, _error, { id }) => [{ type: "LeaveRequest", id }],
    }),
  }),
});

export const {
  useListLeaveRequestsQuery,
  useGetLeaveRequestQuery,
  useCreateLeaveRequestMutation,
  useUpdateLeaveRequestMutation,
} = leaveRequestsApi;

