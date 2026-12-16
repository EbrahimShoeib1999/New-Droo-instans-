import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";

export interface AttendanceNotification {
  id: string;
  employeeId: string;
  employeeName: string;
  type: "late_check_in" | "missed_check_out" | "early_check_out" | "break_violation" | "overtime" | "absence";
  message: string;
  severity: "low" | "medium" | "high" | "critical";
  attendanceDate: string;
  checkInTime?: string;
  checkOutTime?: string;
  expectedCheckIn?: string;
  expectedCheckOut?: string;
  lateMinutes?: number;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export interface NotificationPreferences {
  employeeId: string;
  lateCheckIn: boolean;
  missedCheckOut: boolean;
  earlyCheckOut: boolean;
  breakViolation: boolean;
  overtime: boolean;
  absence: boolean;
  emailEnabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
}

export interface CreateNotificationInput {
  employeeId: string;
  type: AttendanceNotification["type"];
  message: string;
  severity: AttendanceNotification["severity"];
  attendanceDate: string;
  checkInTime?: string;
  checkOutTime?: string;
  expectedCheckIn?: string;
  expectedCheckOut?: string;
  lateMinutes?: number;
}

export const attendanceNotificationsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // List attendance notifications
    listNotifications: builder.query<AttendanceNotification[], { employeeId?: string; isRead?: boolean; type?: string; limit?: number; offset?: number } | void>({
      query: (params) => ({
        url: "/hr/attendance/notifications",
        params: typeof params === "object" ? params : undefined,
      }),
      transformResponse: (response: ApiResponse<AttendanceNotification[]>) => response.data ?? [],
      providesTags: ["AttendanceNotification"],
    }),

    // Get unread count
    getUnreadCount: builder.query<{ count: number }, void>({
      query: () => ({ url: "/hr/attendance/notifications/unread-count" }),
      transformResponse: (response: ApiResponse<{ count: number }>) => response.data ?? { count: 0 },
      providesTags: ["AttendanceNotification"],
    }),

    // Get notification by ID
    getNotification: builder.query<AttendanceNotification, string>({
      query: (id) => ({ url: `/hr/attendance/notifications/${id}` }),
      transformResponse: (response: ApiResponse<AttendanceNotification>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "AttendanceNotification", id }],
    }),

    // Mark as read
    markAsRead: builder.mutation<void, string>({
      query: (id) => ({
        url: `/hr/attendance/notifications/${id}/read`,
        method: "PATCH",
      }),
      invalidatesTags: ["AttendanceNotification"],
    }),

    // Mark all as read
    markAllAsRead: builder.mutation<void, void>({
      query: () => ({
        url: "/hr/attendance/notifications/mark-all-read",
        method: "POST",
      }),
      invalidatesTags: ["AttendanceNotification"],
    }),

    // Delete notification
    deleteNotification: builder.mutation<void, string>({
      query: (id) => ({
        url: `/hr/attendance/notifications/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["AttendanceNotification"],
    }),

    // Get notification preferences
    getPreferences: builder.query<NotificationPreferences, void>({
      query: () => ({ url: "/hr/attendance/notification-preferences" }),
      transformResponse: (response: ApiResponse<NotificationPreferences>) => response.data,
      providesTags: ["AttendanceNotificationPreferences"],
    }),

    // Update notification preferences
    updatePreferences: builder.mutation<NotificationPreferences, Partial<NotificationPreferences>>({
      query: (data) => ({
        url: "/hr/attendance/notification-preferences",
        method: "PATCH",
        data,
      }),
      transformResponse: (response: ApiResponse<NotificationPreferences>) => response.data,
      invalidatesTags: ["AttendanceNotificationPreferences"],
    }),

    // Create notification (admin/HR)
    createNotification: builder.mutation<AttendanceNotification, CreateNotificationInput>({
      query: (data) => ({
        url: "/hr/attendance/notifications",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<AttendanceNotification>) => response.data,
      invalidatesTags: ["AttendanceNotification"],
    }),

    // Bulk create notifications
    bulkCreateNotifications: builder.mutation<AttendanceNotification[], CreateNotificationInput[]>({
      query: (data) => ({
        url: "/hr/attendance/notifications/bulk",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<AttendanceNotification[]>) => response.data,
      invalidatesTags: ["AttendanceNotification"],
    }),
  }),
});

export const {
  useListNotificationsQuery,
  useGetUnreadCountQuery,
  useGetNotificationQuery,
  useMarkAsReadMutation,
  useMarkAllAsReadMutation,
  useDeleteNotificationMutation,
  useGetPreferencesQuery,
  useUpdatePreferencesMutation,
  useCreateNotificationMutation,
  useBulkCreateNotificationsMutation,
} = attendanceNotificationsApi;

export const AttendanceNotificationsService = {
  async list(params?: { employeeId?: string; isRead?: boolean; type?: string; limit?: number; offset?: number }): Promise<AttendanceNotification[]> {
    const response = await store
      .dispatch(
        attendanceNotificationsApi.endpoints.listNotifications.initiate(
          params ?? {},
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
    return response;
  },

  async getUnreadCount(): Promise<number> {
    const response = await store
      .dispatch(
        attendanceNotificationsApi.endpoints.getUnreadCount.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response.count;
  },

  async getById(id: string): Promise<AttendanceNotification> {
    const response = await store
      .dispatch(
        attendanceNotificationsApi.endpoints.getNotification.initiate(id, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async markAsRead(id: string): Promise<void> {
    await store.dispatch(attendanceNotificationsApi.endpoints.markAsRead.initiate(id)).unwrap();
  },

  async markAllAsRead(): Promise<void> {
    await store.dispatch(attendanceNotificationsApi.endpoints.markAllAsRead.initiate(undefined)).unwrap();
  },

  async delete(id: string): Promise<void> {
    await store.dispatch(attendanceNotificationsApi.endpoints.deleteNotification.initiate(id)).unwrap();
  },

  async getPreferences(): Promise<NotificationPreferences> {
    const response = await store
      .dispatch(
        attendanceNotificationsApi.endpoints.getPreferences.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async updatePreferences(data: Partial<NotificationPreferences>): Promise<NotificationPreferences> {
    const response = await store
      .dispatch(attendanceNotificationsApi.endpoints.updatePreferences.initiate(data))
      .unwrap();
    return response;
  },

  async create(data: CreateNotificationInput): Promise<AttendanceNotification> {
    const response = await store
      .dispatch(attendanceNotificationsApi.endpoints.createNotification.initiate(data))
      .unwrap();
    return response;
  },

  async bulkCreate(data: CreateNotificationInput[]): Promise<AttendanceNotification[]> {
    const response = await store
      .dispatch(attendanceNotificationsApi.endpoints.bulkCreateNotifications.initiate(data))
      .unwrap();
    return response;
  },
};

import { store } from "@/app/store";