import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";

export interface Branch {
  id: string;
  companyId: string;
  name: string;
  nameAr?: string;
  address?: string;
  phone?: string;
  city?: string;
  country?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export const branchesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // List branches by company
    listBranches: builder.query<Branch[], string>({
      query: (companyId) => ({ url: `/branches/company/${companyId}` }),
      transformResponse: (response: ApiResponse<Branch[]>) => response.data ?? [],
      providesTags: ["Branch"],
    }),
    getBranch: builder.query<Branch, string>({
      query: (id) => ({ url: `/branches/${id}` }),
      transformResponse: (response: ApiResponse<Branch>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "Branch", id }],
    }),
    createBranch: builder.mutation<Branch, Partial<Branch>>({
      query: (data) => ({
        url: "/branches",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Branch>) => response.data,
      invalidatesTags: ["Branch"],
    }),
    updateBranch: builder.mutation<Branch, { id: string; data: Partial<Branch> }>({
      query: ({ id, data }) => ({
        url: `/branches/${id}`,
        method: "PUT",
        data,
      }),
      transformResponse: (response: ApiResponse<Branch>) => response.data,
      invalidatesTags: ["Branch"],
    }),
    deleteBranch: builder.mutation<void, string>({
      query: (id) => ({
        url: `/branches/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Branch"],
    }),
  }),
});

export const {
  useListBranchesQuery,
  useGetBranchQuery,
  useCreateBranchMutation,
  useUpdateBranchMutation,
  useDeleteBranchMutation,
} = branchesApi;
