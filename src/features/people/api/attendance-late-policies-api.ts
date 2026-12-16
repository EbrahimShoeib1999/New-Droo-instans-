import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";
import type { AttendanceLatePolicy } from "../types/people.types";

export interface CreateLatePolicyInput {
  lateCutoffTime?: string;
  lateThreshold?: number;
  timezone?: string;
}

export const attendanceLatePoliciesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // List late policies
    listLatePolicies: builder.query<AttendanceLatePolicy[], void>({
      query: () => ({ url: "/hr/attendance-late-policies" }),
      transformResponse: (response: ApiResponse<AttendanceLatePolicy[]>) => response.data ?? [],
      providesTags: ["LatePolicy"],
    }),

    // Get late policy by ID
    getLatePolicy: builder.query<AttendanceLatePolicy, string>({
      query: (id) => ({ url: `/hr/attendance-late-policies/${id}` }),
      transformResponse: (response: ApiResponse<AttendanceLatePolicy>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "LatePolicy", id }],
    }),

    // Create or update late policy
    upsertLatePolicy: builder.mutation<AttendanceLatePolicy, CreateLatePolicyInput>({
      query: (input) => ({
        url: "/hr/attendance-late-policies",
        method: "POST",
        data: input,
      }),
      transformResponse: (response: ApiResponse<AttendanceLatePolicy>) => response.data,
      invalidatesTags: ["LatePolicy"],
    }),

    // Replace late policy
    replaceLatePolicy: builder.mutation<AttendanceLatePolicy, { id: string; input: CreateLatePolicyInput }>({
      query: ({ id, input }) => ({
        url: `/hr/attendance-late-policies/${id}`,
        method: "PUT",
        data: input,
      }),
      transformResponse: (response: ApiResponse<AttendanceLatePolicy>) => response.data,
      invalidatesTags: (_result, _error, { id }) => [{ type: "LatePolicy", id }],
    }),

    // Remove late policy
    removeLatePolicy: builder.mutation<void, string>({
      query: (id) => ({
        url: `/hr/attendance-late-policies/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["LatePolicy"],
    }),
  }),
});

export const {
  useListLatePoliciesQuery,
  useGetLatePolicyQuery,
  useUpsertLatePolicyMutation,
  useReplaceLatePolicyMutation,
  useRemoveLatePolicyMutation,
} = attendanceLatePoliciesApi;

