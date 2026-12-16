import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";
import type { Sprint } from "../types/task.types";

export const sprintsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listSprints: builder.query<Sprint[], string | void>({
      query: (projectId) => ({
        url: "/sprints",
        params: projectId ? { projectId } : undefined,
      }),
      transformResponse: (response: ApiResponse<Sprint[]>) => response.data ?? [],
      providesTags: ["Sprint"],
    }),

    getSprint: builder.query<Sprint, string>({
      query: (id) => ({ url: `/sprints/${id}` }),
      transformResponse: (response: ApiResponse<Sprint>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "Sprint", id }],
    }),

    createSprint: builder.mutation<ApiResponse<Sprint>, { data: Partial<Sprint> }>({
      query: ({ data }) => ({ url: "/sprints", method: "POST", data }),
      invalidatesTags: ["Sprint"],
    }),

    updateSprint: builder.mutation<
      ApiResponse<Sprint>,
      { id: string; data: Partial<Sprint> }
    >({
      query: ({ id, data }) => ({ url: `/sprints/${id}`, method: "PUT", data }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "Sprint", id }, "Sprint"],
    }),

    deleteSprint: builder.mutation<void, string>({
      query: (id) => ({ url: `/sprints/${id}`, method: "DELETE" }),
      invalidatesTags: ["Sprint"],
    }),
  }),
});

export const {
  useListSprintsQuery,
  useGetSprintQuery,
  useCreateSprintMutation,
  useUpdateSprintMutation,
  useDeleteSprintMutation,
} = sprintsApi;
