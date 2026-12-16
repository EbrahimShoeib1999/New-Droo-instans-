import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";

export interface SearchResult {
  type: string;
  id: string;
  title: string;
  description?: string;
  url?: string;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
}

export const searchApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Search
    search: builder.query<SearchResponse, { query: string; type?: string }>({
      query: (params) => ({
        url: "/search",
        params,
      }),
      transformResponse: (response: ApiResponse<SearchResponse>) => response.data,
    }),
  }),
});

export const {
  useSearchQuery,
} = searchApi;
