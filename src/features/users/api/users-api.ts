import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";
import type {
  User as AuthUser,
  UserRole,
} from "@/features/auth/types/auth.types";

export interface User {
  id: string;
  email: string;
  name: string;
  nameAr?: string;
  role: string;
  status: string;
  companyId?: string;
  branchId?: string;
  portalAccess?: boolean;
  portalSubRoles?: string[];
  customPermissions?: string[];
  createdAt: string;
}

export const usersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // List users
    listUsers: builder.query<User[], void>({
      query: () => ({ url: "/users" }),
      transformResponse: (response: ApiResponse<User[]>) => response.data ?? [],
      providesTags: ["User"],
    }),
    listPlatformUsers: builder.query<User[], void>({
      query: () => ({ url: "/platform/users" }),
      transformResponse: (response: ApiResponse<User[]>) => response.data ?? [],
      providesTags: ["User"],
    }),
    getUser: builder.query<User, string>({
      query: (id) => ({ url: `/users/${id}` }),
      transformResponse: (response: ApiResponse<User>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "User", id }],
    }),
    updateUserRole: builder.mutation<User, { id: string; role: string }>({
      query: ({ id, role }) => ({
        url: `/users/${id}/role`,
        method: "PATCH",
        data: { role },
      }),
      transformResponse: (response: ApiResponse<User>) => response.data,
      invalidatesTags: ["User"],
    }),
    updateUserStatus: builder.mutation<User, { id: string; status: string }>({
      query: ({ id, status }) => ({
        url: `/users/${id}/status`,
        method: "PATCH",
        data: { status },
      }),
      transformResponse: (response: ApiResponse<User>) => response.data,
      invalidatesTags: ["User"],
    }),
    updatePortalAccess: builder.mutation<User, { id: string; portalAccess: boolean; portalSubRoles?: string[] }>({
      query: ({ id, portalAccess, portalSubRoles }) => ({
        url: `/users/${id}/portal-access`,
        method: "PATCH",
        data: { portalAccess, portalSubRoles },
      }),
      transformResponse: (response: ApiResponse<User>) => response.data,
      invalidatesTags: ["User"],
    }),
    updateCustomPermissions: builder.mutation<User, { id: string; customPermissions: string[] }>({
      query: ({ id, customPermissions }) => ({
        url: `/users/${id}/custom-permissions`,
        method: "PATCH",
        data: { customPermissions },
      }),
      transformResponse: (response: ApiResponse<User>) => response.data,
      invalidatesTags: ["User"],
    }),
    removeUser: builder.mutation<void, string>({
      query: (id) => ({
        url: `/users/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["User"],
    }),
    removeUserByEmail: builder.mutation<void, string>({
      query: (email) => ({
        url: `/users/by-email/${email}`,
        method: "DELETE",
      }),
      invalidatesTags: ["User"],
    }),
  }),
});

export const {
  useListUsersQuery,
  useListPlatformUsersQuery,
  useGetUserQuery,
  useUpdateUserRoleMutation,
  useUpdateUserStatusMutation,
  useUpdatePortalAccessMutation,
  useUpdateCustomPermissionsMutation,
  useRemoveUserMutation,
  useRemoveUserByEmailMutation,
} = usersApi;

export const UsersService = {
  async updateUserRole(
    _companyId: string,
    _actorId: string,
    _actorRole: UserRole,
    targetUserId: string,
    newRole: string,
  ): Promise<void> {
    await store
      .dispatch(
        usersApi.endpoints.updateUserRole.initiate({
          id: targetUserId,
          role: String(newRole).toUpperCase(),
        }),
      )
      .unwrap();
  },

  async updateUserPortalAccess(
    _actorRole: UserRole,
    targetUserId: string,
    portalAccess: boolean,
    portalSubRoles?: string[],
  ): Promise<void> {
    await store
      .dispatch(
        usersApi.endpoints.updatePortalAccess.initiate({
          id: targetUserId,
          portalAccess,
          portalSubRoles,
        }),
      )
      .unwrap();
  },

  async updateUserCustomPermissions(
    _actorRole: UserRole,
    targetUserId: string,
    customPermissions: string[],
  ): Promise<void> {
    await store
      .dispatch(
        usersApi.endpoints.updateCustomPermissions.initiate({
          id: targetUserId,
          customPermissions,
        }),
      )
      .unwrap();
  },

  async updateUserStatus(
    _actorRole: UserRole,
    targetUserId: string,
    newStatus: "active" | "suspended" | "disabled",
    _companyId?: string,
  ): Promise<void> {
    await store
      .dispatch(
        usersApi.endpoints.updateUserStatus.initiate({
          id: targetUserId,
          status: String(newStatus).toUpperCase(),
        }),
      )
      .unwrap();
  },

  async deleteUser(
    _companyId: string,
    userId: string,
    _email?: string,
  ): Promise<void> {
    await store
      .dispatch(usersApi.endpoints.removeUser.initiate(userId))
      .unwrap();
  },

  async deleteUserByEmail(
    _companyId: string,
    emailToClean: string,
  ): Promise<number> {
    await store
      .dispatch(usersApi.endpoints.removeUserByEmail.initiate(emailToClean))
      .unwrap();
    return 1;
  },

  async listUnassignedAccounts(actorRole: UserRole): Promise<AuthUser[]> {
    if (actorRole !== "super_admin" && actorRole !== "platform_admin") {
      throw new Error("Only a super admin can reconcile unassigned accounts");
    }
    const users = await store
      .dispatch(
        usersApi.endpoints.listUsers.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return users.filter(
      (u) => !u.companyId,
    ) as unknown as AuthUser[];
  },

  async listAllPlatformUsers(actorRole: UserRole): Promise<AuthUser[]> {
    if (actorRole !== "platform_admin") {
      throw new Error("Only a platform administrator can list all platform users");
    }
    const users = await store
      .dispatch(
        usersApi.endpoints.listPlatformUsers.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return users as unknown as AuthUser[];
  },

  async assignUnassignedAccount(
    actorRole: UserRole,
    _targetUserId: string,
    companyId: string,
    _companyName: string,
  ): Promise<void> {
    if (actorRole !== "super_admin" && actorRole !== "platform_admin") {
      throw new Error("Only an administrator can assign unassigned accounts");
    }
    if (!companyId) {
      throw new Error("A target company is required");
    }
    return Promise.resolve();
  },
};
