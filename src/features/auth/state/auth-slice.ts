import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { User } from "../types/auth.types";
import { AuthService } from "../api/auth-api";
import { getAccessToken, refreshAccessToken } from "@/lib/api-client";
import { setRefreshTokenCookie } from "@/lib/refresh-token-cookie";

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: true,
};

function normalizeUser(user: User | null): User | null {
  if (!user) return null;

  const role = user.role ? String(user.role).toLowerCase() as User["role"] : "viewer";

  return {
    ...user,
    role,
    isPlatformAdmin: user.isPlatformAdmin === true || role === "platform_admin",
  };
}

export const login = createAsyncThunk(
  "auth/login",
  async ({ email, password }: { email: string; password: string }) => {
    const response = await AuthService.login({ email, password });
    return normalizeUser(response.data.user);
  },
);

export const checkAuth = createAsyncThunk(
  "auth/checkAuth",
  async () => {
    try {
      if (!getAccessToken()) await refreshAccessToken();
      const response = await AuthService.getCurrentUser();
      return normalizeUser(response.data);
    } catch (error) {
      console.warn("checkAuth failed:", error);
      setRefreshTokenCookie(null);
      throw error;
    }
  },
);

export const logout = createAsyncThunk("auth/logout", async () => {
  await AuthService.logout();
});

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    clearAuth: () => {
      return { ...initialState, isLoading: false };
    },
    patchAuthState: (state, action: PayloadAction<Partial<AuthState>>) => {
      Object.assign(state, action.payload);
    },
    updateUser: (state, action: PayloadAction<Partial<User>>) => {
      if (state.user) state.user = { ...state.user, ...action.payload };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthenticated = true;
        state.isLoading = false;
      })
      .addCase(login.rejected, (state) => {
        state.isLoading = false;
      })
      .addCase(checkAuth.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthenticated = true;
        state.isLoading = false;
      })
      .addCase(checkAuth.rejected, () => ({
        ...initialState,
        isLoading: false,
      }))
      .addCase(logout.fulfilled, () => ({
        ...initialState,
        isLoading: false,
      }));
  },
});

export const { clearAuth, patchAuthState, updateUser } = authSlice.actions;
export default authSlice.reducer;
