import Cookies from "universal-cookie";
import { STORAGE_KEYS } from "./constants";

const cookies = new Cookies();
const REFRESH_TOKEN_MAX_AGE = 14 * 24 * 60 * 60;

function cookieOptions() {
  return {
    path: "/",
    maxAge: REFRESH_TOKEN_MAX_AGE,
    sameSite: "lax" as const,
    secure: typeof window !== "undefined" && window.location.protocol === "https:",
  };
}

export function setRefreshTokenCookie(token: string | null) {
  if (token) {
    cookies.set(STORAGE_KEYS.REFRESH_TOKEN, token, cookieOptions());
  } else {
    cookies.remove(STORAGE_KEYS.REFRESH_TOKEN, { path: "/" });
  }

  if (typeof window !== "undefined") {
    window.localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
  }
}

export function getRefreshTokenCookie(): string | null {
  const token = cookies.get<string>(STORAGE_KEYS.REFRESH_TOKEN);
  if (token) return token;

  if (typeof window === "undefined") return null;

  const legacyToken = window.localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
  if (!legacyToken) return null;

  setRefreshTokenCookie(legacyToken);
  return legacyToken;
}
