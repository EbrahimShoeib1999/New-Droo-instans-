import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";
import type {
  CompanyProfile,
  UpdateCompanyProfileDTO,
} from "../types/company.types";

export interface Company {
  id: string;
  name: string;
  nameAr?: string;
  email?: string;
  phone?: string;
  address?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyMembership {
  id: string;
  userId: string;
  companyId: string;
  role: string;
  status: string;
  joinedAt: string;
}

export interface CompanyInvitation {
  id: string;
  token: string;
  companyId: string;
  email: string;
  role: string;
  status: string;
  expiresAt: string;
  createdAt: string;
}

export const companiesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Companies
    listCompanies: builder.query<Company[], void>({
      query: () => ({ url: "/companies" }),
      transformResponse: (response: ApiResponse<Company[]>) => response.data ?? [],
      providesTags: ["Company"],
    }),
    getCompany: builder.query<Company, string>({
      query: (id) => ({ url: `/companies/${id}` }),
      transformResponse: (response: ApiResponse<Company>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "Company", id }],
    }),
    createCompany: builder.mutation<Company, Partial<Company>>({
      query: (data) => ({
        url: "/companies",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Company>) => response.data,
      invalidatesTags: ["Company"],
    }),
    updateCompany: builder.mutation<Company, { id: string; data: Partial<Company> }>({
      query: ({ id, data }) => ({
        url: `/companies/${id}`,
        method: "PUT",
        data,
      }),
      transformResponse: (response: ApiResponse<Company>) => response.data,
      invalidatesTags: ["Company"],
    }),
    deleteCompany: builder.mutation<void, string>({
      query: (id) => ({
        url: `/companies/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Company"],
    }),

    // Company Memberships
    getCompanyMemberships: builder.query<CompanyMembership[], string>({
      query: (id) => ({ url: `/companies/${id}/memberships` }),
      transformResponse: (response: ApiResponse<CompanyMembership[]>) => response.data ?? [],
      providesTags: ["Company"],
    }),

    // Company Invitations
    listCompanyInvitations: builder.query<CompanyInvitation[], string>({
      query: (companyId) => ({ url: `/companies/${companyId}/invitations` }),
      transformResponse: (response: ApiResponse<CompanyInvitation[]>) => response.data ?? [],
      providesTags: ["Company"],
    }),
    createCompanyInvitation: builder.mutation<CompanyInvitation, { companyId: string; email: string; role: string; employeeId?: string; portalAccess?: boolean; portalSubRoles?: string[] }>({
      query: ({ companyId, email, role, employeeId, portalAccess, portalSubRoles }) => ({
        url: `/companies/${companyId}/invitations`,
        method: "POST",
        data: { email, role, employeeId, portalAccess, portalSubRoles },
      }),
      transformResponse: (response: ApiResponse<CompanyInvitation>) => response.data,
      invalidatesTags: ["Company"],
    }),
    revokeCompanyInvitation: builder.mutation<void, { companyId: string; token: string }>({
      query: ({ companyId, token }) => ({
        url: `/companies/${companyId}/invitations/${token}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Company"],
    }),
    deleteAllCompanyInvitations: builder.mutation<number, string>({
      query: (companyId) => ({
        url: `/companies/${companyId}/invitations`,
        method: "DELETE",
      }),
      transformResponse: (response: ApiResponse<number>) => response.data,
      invalidatesTags: ["Company"],
    }),
    listPlatformCompanies: builder.query<
      ApiResponse<{ items: CompanyProfile[] }>,
      void
    >({
      query: () => ({ url: "/platform/companies", params: { page: 1, limit: 100 } }),
      providesTags: ["Company"],
    }),
  }),
});

export const {
  useListCompaniesQuery,
  useGetCompanyQuery,
  useCreateCompanyMutation,
  useUpdateCompanyMutation,
  useDeleteCompanyMutation,
  useGetCompanyMembershipsQuery,
  useListCompanyInvitationsQuery,
  useCreateCompanyInvitationMutation,
  useRevokeCompanyInvitationMutation,
  useDeleteAllCompanyInvitationsMutation,
  useListPlatformCompaniesQuery,
} = companiesApi;

export const CompanyService = {
  async getCompany(
    companyId: string,
  ): Promise<ApiResponse<CompanyProfile | null>> {
    const data = await store
      .dispatch(
        companiesApi.endpoints.getCompany.initiate(companyId, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return {
      data: (data ?? null) as unknown as CompanyProfile | null,
      message: "Success",
    };
  },

  async getProfile(
    companyId: string,
  ): Promise<ApiResponse<CompanyProfile | null>> {
    return CompanyService.getCompany(companyId);
  },

  async createProfile(
    companyId: string,
    data: UpdateCompanyProfileDTO & { name: string; commercialRegister: string },
  ): Promise<ApiResponse<CompanyProfile>> {
    const created = await store
      .dispatch(
        companiesApi.endpoints.createCompany.initiate({
          ...data,
          id: companyId,
        } as unknown as Partial<Company>),
      )
      .unwrap();
    return {
      data: created as unknown as CompanyProfile,
      message: "Created successfully",
    };
  },

  async updateProfile(
    companyId: string,
    data: UpdateCompanyProfileDTO,
  ): Promise<ApiResponse<CompanyProfile>> {
    const updated = await store
      .dispatch(
        companiesApi.endpoints.updateCompany.initiate({
          id: companyId,
          data: data as unknown as Partial<Company>,
        }),
      )
      .unwrap();
    return {
      data: updated as unknown as CompanyProfile,
      message: "Updated successfully",
    };
  },

  async listAllCompanies(): Promise<ApiResponse<CompanyProfile[]>> {
    const res = await store
      .dispatch(
        companiesApi.endpoints.listPlatformCompanies.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return { data: res.data?.items ?? [], message: res.message ?? "Success" };
  },

  async deleteCompany(companyId: string): Promise<ApiResponse<void>> {
    await store
      .dispatch(companiesApi.endpoints.deleteCompany.initiate(companyId))
      .unwrap();
    return { data: undefined, message: "Deleted successfully" };
  },
};
