import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";
import type { Attendance } from "../types/people.types";

export type AttendanceState = "checked_in" | "on_break" | "off_duty";

export interface CurrentAttendanceResponse {
  employee: {
    id: string;
    userId: string;
    companyId: string;
    branchId: string | null;
    employmentStatus: string;
  } | null;
  config: {
    attendanceCheckMode: string;
    allowRemoteTimer: boolean;
    workType: string | null;
    workMode: string | null;
  } | null;
  assignedWorkLocations: { id: string; name: string; isActive: boolean }[];
  openSession: {
    id: string;
    date: string;
    checkIn: string | null;
    checkOut: string | null;
    shiftStatus: string | null;
    lateMinutes: number;
  } | null;
  state: AttendanceState;
  serverTime: string;
}

export interface CheckInPayload {
  employeeId?: string;
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
}

export interface CheckOutPayload {
  employeeId?: string;
  attendanceId?: string;
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
}

export const attendanceApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Get current attendance state
    getCurrentAttendance: builder.query<CurrentAttendanceResponse, void>({
      query: () => ({ url: "/hr/attendance/current" }),
      transformResponse: (response: ApiResponse<CurrentAttendanceResponse>) => response.data,
      providesTags: ["Attendance"],
    }),

    // List attendance records
    listAttendance: builder.query<Attendance[], { employeeId?: string } | void>({
      query: (params) => ({
        url: "/hr/attendance",
        params: typeof params === "object" && params?.employeeId ? { employeeId: params.employeeId } : undefined,
      }),
      transformResponse: (response: ApiResponse<Attendance[]>) => response.data ?? [],
      providesTags: ["Attendance"],
    }),

    // Get attendance by ID
    getAttendance: builder.query<Attendance, string>({
      query: (id) => ({ url: `/hr/attendance/${id}` }),
      transformResponse: (response: ApiResponse<Attendance>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "Attendance", id }],
    }),

    // Check in
    checkIn: builder.mutation<Attendance, CheckInPayload>({
      query: (payload) => ({
        url: "/hr/attendance/check-in",
        method: "POST",
        data: payload,
      }),
      transformResponse: (response: ApiResponse<Attendance>) => response.data,
      invalidatesTags: ["Attendance"],
    }),

    // Check out
    checkOut: builder.mutation<Attendance, CheckOutPayload>({
      query: (payload) => ({
        url: "/hr/attendance/check-out",
        method: "POST",
        data: payload,
      }),
      transformResponse: (response: ApiResponse<Attendance>) => response.data,
      invalidatesTags: ["Attendance"],
    }),

    // Start break
    startBreak: builder.mutation<Attendance, { attendanceId?: string }>({
      query: ({ attendanceId }) => ({
        url: "/hr/attendance/break",
        method: "POST",
        data: { attendanceId },
      }),
      transformResponse: (response: ApiResponse<Attendance>) => response.data,
      invalidatesTags: ["Attendance"],
    }),
  }),
});

export const {
  useGetCurrentAttendanceQuery,
  useListAttendanceQuery,
  useGetAttendanceQuery,
  useCheckInMutation,
  useCheckOutMutation,
  useStartBreakMutation,
} = attendanceApi;

export const AttendanceApi = {
  async current(): Promise<CurrentAttendanceResponse> {
    return store
      .dispatch(
        attendanceApi.endpoints.getCurrentAttendance.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async checkIn(payload: CheckInPayload): Promise<Attendance> {
    return store.dispatch(attendanceApi.endpoints.checkIn.initiate(payload)).unwrap();
  },

  async checkOut(payload: CheckOutPayload): Promise<Attendance> {
    return store.dispatch(attendanceApi.endpoints.checkOut.initiate(payload)).unwrap();
  },

  async startBreak(attendanceId?: string): Promise<Attendance> {
    return store
      .dispatch(attendanceApi.endpoints.startBreak.initiate({ attendanceId }))
      .unwrap();
  },

  async list(employeeId?: string): Promise<Attendance[]> {
    return store
      .dispatch(
        attendanceApi.endpoints.listAttendance.initiate(
          employeeId ? { employeeId } : undefined,
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async getById(id: string): Promise<Attendance> {
    return store
      .dispatch(
        attendanceApi.endpoints.getAttendance.initiate(id, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },
};

