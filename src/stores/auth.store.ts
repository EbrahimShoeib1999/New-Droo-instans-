import { shallowEqual, useSelector } from "react-redux";
import type { User } from "@/features/auth/types/auth.types";
import {
  checkAuth as checkAuthThunk,
  clearAuth,
  login as loginThunk,
  logout as logoutThunk,
  patchAuthState,
  updateUser as updateUserAction,
  type AuthState,
} from "@/features/auth/state/auth-slice";
import { store, type RootState } from "@/app/store";
import { setRefreshTokenCookie } from "@/lib/refresh-token-cookie";

export interface AuthStoreView extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  clearAuth: () => void;
  updateUser: (partial: Partial<User>) => void;
}

const actions: Pick<
  AuthStoreView,
  "login" | "logout" | "checkAuth" | "clearAuth" | "updateUser"
> = {
  login: async (email, password) => {
    await store.dispatch(loginThunk({ email, password })).unwrap();
  },
  logout: async () => {
    await store.dispatch(logoutThunk()).unwrap();
  },
  checkAuth: async () => {
    await store.dispatch(checkAuthThunk());
  },
  clearAuth: () => {
    setRefreshTokenCookie(null);
    store.dispatch(clearAuth());
  },
  updateUser: (partial) => {
    store.dispatch(updateUserAction(partial));
  },
};

function getAuthView(state: RootState): AuthStoreView {
  return { ...state.auth, ...actions };
}

interface AuthStoreHook {
  <T>(selector: (state: AuthStoreView) => T): T;
  (): AuthStoreView;
  getState: () => AuthStoreView;
  setState: (partial: Partial<AuthState>) => void;
}

function useAuthStoreImpl<T>(
  selector?: (state: AuthStoreView) => T,
): T | AuthStoreView {
  return useSelector(
    (state: RootState) => {
      const auth = getAuthView(state);
      return selector ? selector(auth) : auth;
    },
    shallowEqual,
  );
}

export const useAuthStore: AuthStoreHook = Object.assign(useAuthStoreImpl, {
  getState: () => getAuthView(store.getState()),
  setState: (partial: Partial<AuthState>) => {
    store.dispatch(patchAuthState(partial));
  },
});
