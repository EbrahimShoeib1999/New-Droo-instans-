import { create } from "zustand";
import type { Attendance, EmployeeStatus } from "@/features/people/types/people.types";
import { toast } from "sonner";
import { useAuthStore } from "./auth.store";
import {
  AttendanceApi,
  type CurrentAttendanceResponse,
} from "@/features/people/api/attendance-api";
import {
  AttendanceGeoError,
  classifyAttendanceError,
  getCurrentCoordinates,
  resolveCheckInBlockReason,
  type CheckInBlockCode,
} from "@/features/people/utils/geo";
import i18n from "@/lib/i18n";

const at = (key: string, opts?: Record<string, unknown>) =>
  i18n.t(key, { ns: "people", ...opts });

type GeoCoords = { lat: number; lng: number; accuracyMeters?: number };

/** Capture raw device coordinates only. The backend decides geo policy. */
async function captureCoords(): Promise<GeoCoords | undefined> {
  try {
    return await getCurrentCoordinates();
  } catch {
    return undefined;
  }
}

/** Map a backend geo rejection code to a localized message. */
function apiGeoMessage(error: unknown, fallbackKey: "checkin_failed" | "checkout_failed"): string {
  const axiosErr = error as {
    response?: { data?: { message?: unknown; errors?: Record<string, string[]> } };
  };
  const data = axiosErr?.response?.data;
  const code = typeof data?.message === "string" ? data.message : "";
  const errors = data?.errors ?? {};
  if (code === "outside") {
    return at("attendance_toast.outside_location", {
      name: errors.locationName?.[0] ?? "",
      distance: errors.distanceMeters?.[0] ?? "—",
      radius: errors.radiusMeters?.[0] ?? "—",
    });
  }
  const keyByCode: Record<string, string> = {
    not_assigned: "location_not_assigned",
    location_inactive: "location_inactive",
    permission_denied: "gps_denied",
  };
  if (code && keyByCode[code]) {
    return at(`attendance_toast.${keyByCode[code]}`);
  }
  // Auth faults, network faults and write failures each get their own message.
  const keyByClass: Record<ReturnType<typeof classifyAttendanceError>, string> = {
    gps_denied: "gps_denied",
    gps_unavailable: "gps_unavailable",
    location_not_assigned: "location_not_assigned",
    location_inactive: "location_inactive",
    employment_inactive: "employment_inactive",
    outside: "outside_location",
    session_expired: "session_expired",
    action_forbidden: "action_forbidden",
    network_unavailable: "network_unavailable",
    write_failed: fallbackKey,
  };
  return at(`attendance_toast.${keyByClass[classifyAttendanceError(error)]}`);
}

function geoErrorToast(error: unknown, fallbackKey: "checkin_failed" | "checkout_failed"): string {
  if (error instanceof AttendanceGeoError && error.code === "outside") {
    return at("attendance_toast.outside_location", {
      name: error.extra?.locationName ?? "",
      distance: error.extra?.distanceMeters ?? "—",
      radius: error.extra?.radiusMeters ?? "—",
    });
  }
  return apiGeoMessage(error, fallbackKey);
}

/** Build the store's `todayAttendance` from the backend open session. */
function mapOpenSession(res: CurrentAttendanceResponse): Attendance | null {
  const s = res.openSession;
  const e = res.employee;
  if (!s || !e || !s.checkIn) return null;
  const row: Attendance = {
    id: s.id,
    employeeId: e.id,
    date: s.date,
    checkIn: s.checkIn,
    status: s.lateMinutes > 0 ? "late" : "present",
    lateMinutes: s.lateMinutes,
    checkOut: s.checkOut ?? undefined,
  };
  return row;
}

/** Pre-click block explanation from the backend-resolved config. */
function computeBlockReason(res: CurrentAttendanceResponse): CheckInBlockCode | null {
  if (!res.employee || !res.config) return null;
  const assignedIds = res.assignedWorkLocations.map((l) => l.id);
  const knownLocations = res.assignedWorkLocations.map((l) => ({
    id: l.id,
    isActive: l.isActive,
  }));
  return resolveCheckInBlockReason(
    {
      status: res.employee.employmentStatus as EmployeeStatus,
      workType: res.config.workType ?? undefined,
      workMode: res.config.workMode ?? undefined,
      allowRemoteTimer: res.config.allowRemoteTimer,
      attendanceCheckMode: res.config.attendanceCheckMode.toLowerCase() as
        | "geofence"
        | "flexible",
      attendanceLocationIds: assignedIds,
    },
    knownLocations,
  );
}

interface AttendanceState {
  liveSeconds: number;
  accumulatedSeconds: number;
  isOnBreak: boolean;
  isShiftLoading: boolean;
  todayAttendance: Attendance | null;
  intervalId: number | null;
  employeeId: string | null;
  isInitialized: boolean;
  startTime: number | null;
  isReportModalOpen: boolean;
  lateCheckInAlert: { minutes: number; deducted: boolean } | null;
  syncError: string | null;
  checkInBlockReason: CheckInBlockCode | null;
  lastSync: { companyId: string; userId: string } | null;

  setReportModalOpen: (open: boolean) => void;
  dismissLateCheckInAlert: () => void;
  startTimer: () => void;
  stopTimer: () => void;
  cancelSync: () => void;
  retrySync: () => Promise<void>;

  checkIn: (companyId: string, employeeId: string, userId: string) => Promise<void>;
  takeBreak: (companyId: string, attendanceId: string, employeeId: string, userId: string) => Promise<void>;
  checkOut: (companyId: string, attendanceId: string, employeeId: string, userId: string) => Promise<void>;
  syncWithDb: (companyId: string, userId: string, force?: boolean) => Promise<void>;
}

let syncGeneration = 0;
let activeSyncKey: string | null = null;
let activeSyncPromise: Promise<void> | null = null;

export const useAttendanceStore = create<AttendanceState>((set, get) => ({
  liveSeconds: 0,
  accumulatedSeconds: 0,
  isOnBreak: false,
  isShiftLoading: false,
  todayAttendance: null,
  intervalId: null,
  employeeId: null,
  isInitialized: false,
  startTime: null,
  isReportModalOpen: false,
  lateCheckInAlert: null,
  syncError: null,
  checkInBlockReason: null,
  lastSync: null,

  setReportModalOpen: (open) => set({ isReportModalOpen: open }),
  dismissLateCheckInAlert: () => set({ lateCheckInAlert: null }),

  retrySync: async () => {
    const last = get().lastSync;
    if (!last) return;
    set({ syncError: null });
    await get().syncWithDb(last.companyId, last.userId, true);
  },

  startTimer: () => {
    if (get().intervalId) return;
    const tick = () => {
      const { todayAttendance } = get();
      if (!todayAttendance) return;
      const checkInTime = new Date(todayAttendance.checkIn as string);
      const now = new Date().getTime();
      const elapsed = Math.floor((now - checkInTime.getTime()) / 1000);
      if (get().liveSeconds !== elapsed) {
        set({ liveSeconds: elapsed > 0 ? elapsed : 0 });
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    set({ intervalId: id });
  },

  stopTimer: () => {
    const id = get().intervalId;
    if (id) {
      clearInterval(id);
      set({ intervalId: null });
    }
  },

  cancelSync: () => {
    syncGeneration += 1;
    activeSyncKey = null;
    activeSyncPromise = null;
    get().stopTimer();
    set({
      liveSeconds: 0,
      accumulatedSeconds: 0,
      isOnBreak: false,
      isShiftLoading: false,
      todayAttendance: null,
      employeeId: null,
      isInitialized: false,
      startTime: null,
      syncError: null,
      checkInBlockReason: null,
      lastSync: null,
    });
  },

  checkIn: async (companyId, employeeId, userId) => {
    let finalEmployeeId = employeeId || get().employeeId;
    if (!companyId || !finalEmployeeId) {
      await get().syncWithDb(companyId, userId, true);
      finalEmployeeId = get().employeeId;
      if (!finalEmployeeId) {
        console.error("[AttendanceStore] Check-in aborted: no employee record resolved.");
        toast.error(at("attendance_toast.checkin_failed"));
        set({ isInitialized: true, syncError: get().syncError ?? "sync-failed" });
        return;
      }
    }

    set({ isShiftLoading: true });
    try {
      const wasOnBreak = get().isOnBreak;
      const coords = await captureCoords();
      const created = await AttendanceApi.checkIn({
        employeeId: finalEmployeeId,
        ...(coords ?? {}),
      });
      await get().syncWithDb(companyId, userId, true);
      toast.success(at("attendance_toast.shift_started"));

      const lateMinutes = created.lateMinutes ?? 0;
      if (lateMinutes > 0) {
        set({ lateCheckInAlert: { minutes: lateMinutes, deducted: false } });
      }
      // Notifications are dispatched server-side; no client RestCollection reads.
      void wasOnBreak;
    } catch (error) {
      console.error("Check-in error:", error);
      toast.error(geoErrorToast(error, "checkin_failed"));
    } finally {
      set({ isShiftLoading: false });
    }
  },

  takeBreak: async (companyId, attendanceId, _employeeId, userId) => {
    if (!companyId || !attendanceId) return;
    set({ isShiftLoading: true });
    try {
      await AttendanceApi.startBreak(attendanceId);
      get().stopTimer();
      await get().syncWithDb(companyId, userId, true);
      toast.success(at("attendance_toast.break_started"));
    } catch {
      toast.error(at("attendance_toast.break_failed"));
    } finally {
      set({ isShiftLoading: false });
    }
  },

  checkOut: async (companyId, attendanceId, _employeeId, userId) => {
    if (!companyId || !attendanceId) return;
    set({ isShiftLoading: true });
    try {
      const coords = await captureCoords();
      await AttendanceApi.checkOut({ attendanceId, ...(coords ?? {}) });
      get().stopTimer();
      await get().syncWithDb(companyId, userId, true);
      toast.success(at("attendance_toast.shift_completed"));
    } catch (error) {
      toast.error(geoErrorToast(error, "checkout_failed"));
    } finally {
      set({ isShiftLoading: false });
    }
  },

  syncWithDb: async (companyId, userId, force = false) => {
    if (!companyId || !userId) return;
    const key = `${companyId}:${userId}`;
    const currentAuthUser = useAuthStore.getState().user;
    if (
      !currentAuthUser ||
      currentAuthUser.id !== userId ||
      currentAuthUser.companyId !== companyId ||
      currentAuthUser.profileMissing ||
      currentAuthUser.onboardingStatus === "pending"
    ) {
      return;
    }
    if (activeSyncKey === key && activeSyncPromise) return activeSyncPromise;
    if (
      activeSyncKey === key &&
      get().lastSync?.companyId === companyId &&
      get().lastSync?.userId === userId &&
      get().isInitialized &&
      !force &&
      !get().syncError
    ) {
      return;
    }

    const generation = ++syncGeneration;
    activeSyncKey = key;
    let finishActiveSync!: () => void;
    activeSyncPromise = new Promise<void>((resolve) => {
      finishActiveSync = resolve;
    });
    const thisSyncPromise = activeSyncPromise;
    get().stopTimer();
    set({
      liveSeconds: 0,
      accumulatedSeconds: 0,
      isOnBreak: false,
      todayAttendance: null,
      employeeId: null,
      isInitialized: false,
      syncError: null,
      checkInBlockReason: null,
      lastSync: { companyId, userId },
    });
    const isCurrent = () => {
      const activeUser = useAuthStore.getState().user;
      return (
        generation === syncGeneration &&
        activeSyncKey === key &&
        !!activeUser &&
        activeUser.id === userId &&
        activeUser.companyId === companyId &&
        !activeUser.profileMissing &&
        activeUser.onboardingStatus !== "pending"
      );
    };

    try {
      // Backend resolves the employee from the JWT; no client-supplied ids.
      const res = await AttendanceApi.current();
      if (!isCurrent()) return;

      if (!res.employee) {
        set({ isInitialized: true, syncError: "employee-profile-missing" });
        return;
      }

      set({ employeeId: res.employee.id, checkInBlockReason: computeBlockReason(res) });
      if (!isCurrent()) return;

      const todayAttendance = mapOpenSession(res);
      const onBreak = res.state === "on_break";
      set({
        isInitialized: true,
        isOnBreak: onBreak,
        accumulatedSeconds: 0,
        todayAttendance: onBreak ? null : todayAttendance,
        liveSeconds: 0,
      });
      if (todayAttendance && !todayAttendance.checkOut && !onBreak) {
        get().startTimer();
      } else {
        get().stopTimer();
      }
    } catch (error) {
      if (!isCurrent()) return;
      const axiosErr = error as { response?: { status?: number } };
      const status = axiosErr?.response?.status;
      const code = status === 401 ? "session_expired" : status === 403 ? "permission-denied" : "sync-failed";
      console.error("[AttendanceStore] Sync failed", {
        operation: "syncWithDb",
        companyId,
        userId,
        status: status ?? null,
      });
      set({ isInitialized: true, syncError: code === "permission-denied" ? "permission-denied" : code });
    } finally {
      finishActiveSync();
      if (activeSyncPromise === thisSyncPromise) activeSyncPromise = null;
    }
  },
}));