import { baseApi } from "@/api/base-api";
import apiClient, { setAccessToken } from "@/lib/api-client";
import {
  getRefreshTokenCookie,
  setRefreshTokenCookie,
} from "@/lib/refresh-token-cookie";
import { deleteStorageFileByUrl, uploadStorageFile } from "@/lib/storage-utils";
import { compressImage } from "@/lib/image-utils";
import type { ApiResponse } from "@/types/api.types";
import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  User,
} from "../types/auth.types";

// --- Backend DTO types ---

interface BackendUser {
  id: string;
  userId?: string;
  email: string;
  name: string;
  nameAr?: string;
  avatar?: string;
  avatarUrl?: string;
  role: string;
  companyId?: string;
  isPlatformAdmin?: boolean;
}

// --- Mapping functions ---

function mapUser(backend: BackendUser): User {
  const roleMap: Record<string, User["role"]> = {
    PLATFORM_ADMIN: "platform_admin",
    SUPER_ADMIN: "super_admin",
    ADMIN: "admin",
    MANAGER: "manager",
    GLOBAL_HR_MANAGER: "global_hr_manager",
    EMPLOYEE: "employee",
    VIEWER: "viewer",
  };

  const role = backend.isPlatformAdmin
    ? "platform_admin"
    : roleMap[backend.role] || "employee";

  return {
    id: backend.id || backend.userId || "",
    email: backend.email,
    name: backend.name,
    nameAr: backend.nameAr ?? "",
    avatar: backend.avatar || backend.avatarUrl || "",
    role,
    companyId: backend.companyId || "",
    companyName: "",
    isPlatformAdmin: backend.isPlatformAdmin || false,
  };
}

// --- RTK Query API ---

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Get current user
    getCurrentUser: builder.query<ApiResponse<User>, void>({
      query: () => ({ url: "/auth/me" }),
      transformResponse: (response: ApiResponse<BackendUser>) => ({
        ...response,
        data: mapUser(response.data),
      }),
      providesTags: ["Auth"],
    }),

    login: builder.mutation<ApiResponse<LoginResponse>, LoginRequest>({
      query: (data) => ({ url: "/auth/login", method: "POST", data }),
    }),

    register: builder.mutation<ApiResponse<LoginResponse>, RegisterRequest>({
      query: (data) => ({ url: "/auth/register", method: "POST", data }),
    }),

    acceptInvitation: builder.mutation<
      ApiResponse<LoginResponse>,
      { token: string; email: string; name: string; password: string; nameAr?: string }
    >({
      query: (data) => ({ url: "/auth/invitation/accept", method: "POST", data }),
    }),

    refresh: builder.mutation<
      ApiResponse<{ accessToken: string; refreshToken: string }>,
      string
    >({
      query: (refreshToken) => ({
        url: "/auth/refresh",
        method: "POST",
        data: { refreshToken },
      }),
    }),

    logout: builder.mutation<void, string>({
      query: (refreshToken) => ({
        url: "/auth/logout",
        method: "POST",
        data: { refreshToken },
      }),
    }),

    // Change password
    changePassword: builder.mutation<
      void,
      { currentPassword: string; newPassword: string }
    >({
      query: ({ currentPassword, newPassword }) => ({
        url: "/auth/change-password",
        method: "POST",
        data: { currentPassword, newPassword },
      }),
    }),

    // Update profile
    updateProfile: builder.mutation<
      ApiResponse<Partial<User>>,
      { name?: string; nameAr?: string; avatar?: string }
    >({
      query: (data) => ({
        url: "/auth/profile",
        method: "PATCH",
        data,
      }),
      invalidatesTags: ["Auth"],
    }),

    // Get my entitlements
    getMyEntitlements: builder.query<ApiResponse<Record<string, unknown>>, void>({
      query: () => ({ url: "/auth/my-entitlements" }),
      providesTags: ["Auth"],
    }),
  }),
});

// Export hooks
export const {
  useGetCurrentUserQuery,
  useLoginMutation,
  useRegisterMutation,
  useAcceptInvitationMutation,
  useRefreshMutation,
  useLogoutMutation,
  useChangePasswordMutation,
  useUpdateProfileMutation,
  useGetMyEntitlementsQuery,
} = authApi;

export const AuthService = {
  async login(data: LoginRequest): Promise<ApiResponse<LoginResponse>> {
    const { store } = await import("@/app/store");
    const result = await store
      .dispatch(authApi.endpoints.login.initiate(data))
      .unwrap();
    if (import.meta.env.DEV) {
      console.log("Login response:", result);
    }
    setAccessToken(result.data.accessToken);
    setRefreshTokenCookie(result.data.refreshToken);
    return result;
  },

  async register(data: RegisterRequest): Promise<ApiResponse<LoginResponse>> {
    const { store } = await import("@/app/store");
    const result = await store
      .dispatch(authApi.endpoints.register.initiate(data))
      .unwrap();
    if (result.data?.accessToken) {
      setAccessToken(result.data.accessToken);
      setRefreshTokenCookie(result.data.refreshToken);
      return result;
    }
    return AuthService.login({ email: data.email, password: data.password });
  },

  async acceptInvite(input: {
    token: string;
    email: string;
    name: string;
    password: string;
    nameAr?: string;
  }): Promise<ApiResponse<LoginResponse>> {
    const { store } = await import("@/app/store");
    const result = await store
      .dispatch(authApi.endpoints.acceptInvitation.initiate(input))
      .unwrap();
    if (result.data?.accessToken) {
      setAccessToken(result.data.accessToken);
      setRefreshTokenCookie(result.data.refreshToken);
    }
    return result;
  },

  async acceptInviteForCurrentUser(token: string): Promise<ApiResponse<LoginResponse>> {
    return AuthService.acceptInvite({
      token,
      email: "",
      name: "User",
      password: "CurrentSessionUser123!",
    });
  },

  async refreshToken(): Promise<
    ApiResponse<{ accessToken: string; refreshToken: string }>
  > {
    const { store } = await import("@/app/store");
    const stored = getRefreshTokenCookie();
    if (!stored) {
      throw new Error("No refresh token available");
    }
    const result = await store
      .dispatch(authApi.endpoints.refresh.initiate(stored))
      .unwrap();
    setAccessToken(result.data.accessToken);
    setRefreshTokenCookie(result.data.refreshToken);
    return result;
  },

  async getCurrentUser(): Promise<ApiResponse<User>> {
    const { store } = await import("@/app/store");
    return store
      .dispatch(
        authApi.endpoints.getCurrentUser.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const { store } = await import("@/app/store");
    await store
      .dispatch(
        authApi.endpoints.changePassword.initiate({ currentPassword, newPassword }),
      )
      .unwrap();
  },

  async logout(): Promise<void> {
    const stored = getRefreshTokenCookie();
    if (stored) {
      await store
        .dispatch(authApi.endpoints.logout.initiate(stored))
        .unwrap()
        .catch(() => undefined);
    }
    setAccessToken(null);
    setRefreshTokenCookie(null);
    apiClient.defaults.headers.common.Authorization = undefined;
  },

  async sendPasswordReset(_email: string): Promise<void> {
    return Promise.resolve();
  },

  async verifyResetCode(_code: string): Promise<string> {
    return Promise.resolve("user@example.com");
  },

  async confirmReset(_code: string, _password: string): Promise<void> {
    return Promise.resolve();
  },
};

export interface UpdateProfileRequest {
  name: string;
  nameAr: string;
  avatarFile?: File | null;
  avatarUrl?: string | null;
}

export const ProfileService = {
  async uploadAvatar(userId: string, file: File): Promise<string> {
    const compressed = await compressImage(file, { maxSize: 512, quality: 0.82 });
    const ext =
      compressed.type === "image/jpeg"
        ? "jpg"
        : (file.name.split(".").pop() ?? "jpg");
    const path = `avatars/${userId}/avatar_${Date.now()}.${ext}`;
    return uploadStorageFile(path, compressed, compressed.type);
  },

  async removeAvatar(currentAvatarUrl?: string | null): Promise<void> {
    await deleteStorageFileByUrl(currentAvatarUrl);
    const current = await AuthService.getCurrentUser();
    await store
      .dispatch(
        authApi.endpoints.updateProfile.initiate({
          name: current.data.name,
          nameAr: current.data.nameAr,
          avatar: "",
        }),
      )
      .unwrap();
  },

  async updateProfile(data: UpdateProfileRequest): Promise<User> {
    const currentRes = await AuthService.getCurrentUser();
    const currentUser = currentRes.data;
    let avatarUrl = data.avatarUrl;
    if (data.avatarFile) {
      avatarUrl = await ProfileService.uploadAvatar(
        currentUser.id,
        data.avatarFile,
      );
    }
    const payload: { name: string; nameAr: string; avatar?: string } = {
      name: data.name,
      nameAr: data.nameAr,
    };
    if (avatarUrl) payload.avatar = avatarUrl;
    const updatedRes = await store
      .dispatch(authApi.endpoints.updateProfile.initiate(payload))
      .unwrap();
    const updated = updatedRes.data;
    return {
      id: currentUser.id,
      email: currentUser.email,
      name: updated.name ?? currentUser.name ?? data.name,
      nameAr: updated.nameAr ?? currentUser.nameAr ?? data.nameAr,
      avatar: updated.avatar ?? avatarUrl ?? "",
      role: currentUser.role,
      companyId: currentUser.companyId ?? "",
      companyName: "",
      isPlatformAdmin: currentUser.isPlatformAdmin,
    };
  },
};
