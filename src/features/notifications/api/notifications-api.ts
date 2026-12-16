import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";
import { crmApi } from "@/features/crm/api/crm-api";
import type { CreateNotificationDTO as CrmCreateNotificationDTO } from "@/features/crm/types/notifications.types";
import type {
  AppNotification,
  CreateNotificationDTO,
  NotificationType,
} from "../types/notification.types";

export interface Notification {
  id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationPreferences {
  email: boolean;
  push: boolean;
  inApp: boolean;
}

export const notificationsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // List notifications
    listNotifications: builder.query<Notification[], void>({
      query: () => ({ url: "/notifications" }),
      transformResponse: (response: ApiResponse<Notification[]>) => response.data ?? [],
      providesTags: ["Notification"],
    }),
    createNotification: builder.mutation<Notification, Partial<Notification>>({
      query: (data) => ({
        url: "/notifications",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Notification>) => response.data,
      invalidatesTags: ["Notification"],
    }),
    getUnreadCount: builder.query<{ count: number }, void>({
      query: () => ({ url: "/notifications/unread-count" }),
      transformResponse: (response: ApiResponse<{ count: number }>) => response.data,
      providesTags: ["Notification"],
    }),
    markRead: builder.mutation<void, string>({
      query: (id) => ({
        url: `/notifications/${id}/read`,
        method: "PATCH",
      }),
      invalidatesTags: ["Notification"],
    }),
    markAllRead: builder.mutation<void, void>({
      query: () => ({
        url: "/notifications/read-all",
        method: "POST",
      }),
      invalidatesTags: ["Notification"],
    }),
    getPreferences: builder.query<NotificationPreferences, void>({
      query: () => ({ url: "/notifications/preferences" }),
      transformResponse: (response: ApiResponse<NotificationPreferences>) => response.data,
      providesTags: ["Notification"],
    }),
    updatePreferences: builder.mutation<NotificationPreferences, NotificationPreferences>({
      query: (data) => ({
        url: "/notifications/preferences",
        method: "PATCH",
        data,
      }),
      transformResponse: (response: ApiResponse<NotificationPreferences>) => response.data,
      invalidatesTags: ["Notification"],
    }),
  }),
});

export const {
  useListNotificationsQuery,
  useCreateNotificationMutation,
  useGetUnreadCountQuery,
  useMarkReadMutation,
  useMarkAllReadMutation,
  useGetPreferencesQuery,
  useUpdatePreferencesMutation,
} = notificationsApi;

export const NotificationsService = {
  async getNotifications(
    _companyId: string,
    _userId: string,
  ): Promise<AppNotification[]> {
    const res = await store
      .dispatch(
        crmApi.endpoints.listCrmNotifications.initiate(_companyId, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    const list = Array.isArray(res.data) ? res.data : [];
    return list
      .map(
        (b): AppNotification => ({
          id: b.id,
          userId: b.userId,
          title: b.title || "",
          message: b.body || "",
          type: (b.type?.toLowerCase() as NotificationType) || "general",
          isRead: Boolean(b.read),
          link: b.entityId ?? undefined,
          createdAt: b.createdAt
            ? new Date(b.createdAt).toISOString()
            : new Date().toISOString(),
        }),
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  },

  subscribeToNotifications(
    _companyId: string,
    userId: string,
    callback: (notifications: AppNotification[]) => void,
    intervalMs = 30000,
  ) {
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      try {
        const list = await NotificationsService.getNotifications(
          _companyId,
          userId,
        );
        if (!stopped) callback(list);
      } catch {
        return;
      }
    };
    void tick();
    const timer = setInterval(tick, intervalMs);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  },

  async createNotification(
    _companyId: string,
    data: CreateNotificationDTO,
  ): Promise<void> {
    await store
      .dispatch(
        crmApi.endpoints.createCrmNotification.initiate({
          companyId: _companyId,
          data: {
            userId: data.userId,
            type: data.type,
            title: data.title,
            body: data.message,
            entityId: data.link,
          } as unknown as CrmCreateNotificationDTO,
        }),
      )
      .unwrap();
  },

  async markAsRead(
    _companyId: string,
    notificationId: string,
  ): Promise<void> {
    await store
      .dispatch(
        crmApi.endpoints.markCrmNotificationRead.initiate({
          companyId: _companyId,
          id: notificationId,
        }),
      )
      .unwrap();
  },

  async markAllAsRead(_companyId: string, _userId: string): Promise<void> {
    await store
      .dispatch(
        crmApi.endpoints.markAllCrmNotificationsRead.initiate(_companyId),
      )
      .unwrap();
  },
};
