import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";

export interface CompanySettings {
  name: string;
  nameAr?: string;
  logo?: string;
  timezone?: string;
  locale?: string;
  workWeekStart?: number;
}

export interface UserPreferences {
  theme?: string;
  language?: string;
  notifications?: {
    email: boolean;
    push: boolean;
  };
}

export const settingsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Company Settings
    getCompanySettings: builder.query<CompanySettings, void>({
      query: () => ({ url: "/settings/company" }),
      transformResponse: (response: ApiResponse<CompanySettings>) => response.data,
      providesTags: ["Settings"],
    }),
    updateCompanySettings: builder.mutation<CompanySettings, CompanySettings>({
      query: (data) => ({
        url: "/settings/company",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<CompanySettings>) => response.data,
      invalidatesTags: ["Settings"],
    }),

    // User Preferences
    getUserPreferences: builder.query<UserPreferences, void>({
      query: () => ({ url: "/settings/user" }),
      transformResponse: (response: ApiResponse<UserPreferences>) => response.data,
      providesTags: ["Settings"],
    }),
  }),
});

export const {
  useGetCompanySettingsQuery,
  useUpdateCompanySettingsMutation,
  useGetUserPreferencesQuery,
} = settingsApi;
