import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";
import type { CreateInviteInput, TeamInvite } from "../types/invite.types";

interface CreateInvitationArgs {
  companyId: string;
  input: CreateInviteInput;
}

interface InvitationArgs {
  companyId: string;
  token: string;
}

export const invitesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listInvitations: builder.query<ApiResponse<TeamInvite[]>, string>({
      query: (companyId) => ({
        url: `/companies/${encodeURIComponent(companyId)}/invitations`,
      }),
      providesTags: (_result, _error, companyId) => [
        { type: "Invitation", id: `${companyId}:LIST` },
      ],
    }),
    getInvitation: builder.query<ApiResponse<TeamInvite>, string>({
      query: (token) => ({ url: `/auth/invitation/${encodeURIComponent(token)}` }),
      providesTags: (_result, _error, token) => [{ type: "Invitation", id: token }],
    }),
    createInvitation: builder.mutation<ApiResponse<TeamInvite>, CreateInvitationArgs>({
      query: ({ companyId, input }) => ({
        url: `/companies/${encodeURIComponent(companyId)}/invitations`,
        method: "POST",
        data: {
          email: input.email,
          role: input.role,
          employeeId: input.employeeId,
          portalAccess: input.portalAccess ?? undefined,
          portalSubRoles: input.portalSubRoles ?? undefined,
        },
      }),
      invalidatesTags: (_result, _error, { companyId }) => [
        { type: "Invitation", id: `${companyId}:LIST` },
      ],
    }),
    revokeInvitation: builder.mutation<void, InvitationArgs>({
      query: ({ companyId, token }) => ({
        url: `/companies/${encodeURIComponent(companyId)}/invitations/${encodeURIComponent(token)}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, { companyId, token }) => [
        { type: "Invitation", id: `${companyId}:LIST` },
        { type: "Invitation", id: token },
      ],
    }),
    revokeAllInvitations: builder.mutation<number, string>({
      query: (companyId) => ({
        url: `/companies/${encodeURIComponent(companyId)}/invitations`,
        method: "DELETE",
      }),
      transformResponse: (response: ApiResponse<number>) => response.data,
      invalidatesTags: (_result, _error, companyId) => [
        { type: "Invitation", id: `${companyId}:LIST` },
      ],
    }),
  }),
});

export const {
  useListInvitationsQuery,
  useGetInvitationQuery,
  useCreateInvitationMutation,
  useRevokeInvitationMutation,
  useRevokeAllInvitationsMutation,
} = invitesApi;

export const InvitesService = {
  async listInvitations(companyId: string): Promise<ApiResponse<TeamInvite[]>> {
    const response = await store
      .dispatch(
        invitesApi.endpoints.listInvitations.initiate(companyId, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async getInvitation(token: string): Promise<ApiResponse<TeamInvite>> {
    const response = await store
      .dispatch(
        invitesApi.endpoints.getInvitation.initiate(token, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createInvitation(
    companyId: string,
    input: CreateInviteInput,
  ): Promise<ApiResponse<TeamInvite>> {
    const response = await store
      .dispatch(invitesApi.endpoints.createInvitation.initiate({ companyId, input }))
      .unwrap();
    return response;
  },

  async revokeInvitation(companyId: string, token: string): Promise<void> {
    await store
      .dispatch(invitesApi.endpoints.revokeInvitation.initiate({ companyId, token }))
      .unwrap();
  },

  async revokeAllInvitations(companyId: string): Promise<number> {
    const response = await store
      .dispatch(invitesApi.endpoints.revokeAllInvitations.initiate(companyId))
      .unwrap();
    return response;
  },
};
