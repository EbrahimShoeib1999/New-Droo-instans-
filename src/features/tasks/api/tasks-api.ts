import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse, PaginatedResponse } from "@/types/api.types";
import type {
  Comment,
  CreateTaskDTO,
  Sprint,
  Task,
  TaskFilters,
  TaskTimeLog,
  UpdateTaskDTO,
} from "../types/task.types";
import { sprintsApi } from "./sprints-api";
import { crmApi } from "@/features/crm/api/crm-api";
import type { CreateNotificationDTO } from "@/features/crm/types/notifications.types";
import { usersApi } from "@/features/users/api/users-api";
import emailjs from "@emailjs/browser";

export interface TaskActor {
  userId: string;
  userName?: string;
}

export const tasksApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listTasks: builder.query<PaginatedResponse<Task>, TaskFilters | void>({
      query: (filters) => ({
        url: "/tasks",
        params: filters ?? undefined,
      }),
      transformResponse: (
        response: ApiResponse<PaginatedResponse<Task> | Task[]>,
        _meta,
        arg,
      ): PaginatedResponse<Task> => {
        const payload = response.data as PaginatedResponse<Task> | Task[] | undefined;
        if (Array.isArray(payload)) {
          const page =
            arg && typeof arg === "object" && arg.page ? arg.page : 1;
          const pageSize =
            arg && typeof arg === "object" && arg.pageSize
              ? arg.pageSize
              : payload.length || 10;
          return {
            data: payload,
            total: payload.length,
            page,
            pageSize,
            totalPages: pageSize ? Math.ceil(payload.length / pageSize) : 1,
          };
        }
        if (payload && typeof payload === "object" && "data" in payload) {
          return payload as PaginatedResponse<Task>;
        }
        return { data: [], total: 0, page: 1, pageSize: 10, totalPages: 0 };
      },
      providesTags: ["Task"],
    }),

    getTask: builder.query<ApiResponse<Task>, string>({
      query: (id) => ({ url: `/tasks/${id}` }),
      providesTags: (_result, _error, id) => [{ type: "Task", id }],
    }),

    createTask: builder.mutation<
      ApiResponse<Task>,
      { data: CreateTaskDTO & { projectId?: string | null }; actor?: TaskActor }
    >({
      query: ({ data, actor }) => ({
        url: "/tasks",
        method: "POST",
        data: {
          ...data,
          actor: actor ? { userId: actor.userId, userName: actor.userName } : undefined,
        },
      }),
      invalidatesTags: ["Task"],
    }),

    updateTask: builder.mutation<
      ApiResponse<Task>,
      { id: string; data: UpdateTaskDTO; actor?: TaskActor }
    >({
      query: ({ id, data, actor }) => ({
        url: `/tasks/${id}`,
        method: "PUT",
        data: {
          ...data,
          actor: actor ? { userId: actor.userId, userName: actor.userName } : undefined,
        },
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "Task", id }, "Task"],
    }),

    deleteTask: builder.mutation<void, string>({
      query: (id) => ({ url: `/tasks/${id}`, method: "DELETE" }),
      invalidatesTags: ["Task"],
    }),

    uploadTaskAttachment: builder.mutation<
      ApiResponse<{ url: string }>,
      { taskId: string; file: File }
    >({
      query: ({ taskId, file }) => {
        const formData = new FormData();
        formData.append("file", file);
        return {
          url: `/tasks/${taskId}/attachments`,
          method: "POST",
          data: formData,
        };
      },
      invalidatesTags: (_result, _error, { taskId }) => [{ type: "Task", id: taskId }],
    }),

    listComments: builder.query<ApiResponse<Comment[]>, string>({
      query: (taskId) => ({ url: `/tasks/${taskId}/comments` }),
      providesTags: (_result, _error, taskId) => [
        { type: "Task", id: `${taskId}:comments` },
      ],
    }),

    createComment: builder.mutation<
      ApiResponse<Comment>,
      { taskId: string; content: string }
    >({
      query: ({ taskId, content }) => ({
        url: `/tasks/${taskId}/comments`,
        method: "POST",
        data: { content },
      }),
      invalidatesTags: (_result, _error, { taskId }) => [
        { type: "Task", id: `${taskId}:comments` },
      ],
    }),

    updateComment: builder.mutation<
      ApiResponse<Comment>,
      { commentId: string; content: string }
    >({
      query: ({ commentId, content }) => ({
        url: `/tasks/comments/${commentId}`,
        method: "PUT",
        data: { content },
      }),
      invalidatesTags: ["Task"],
    }),

    deleteComment: builder.mutation<ApiResponse<null>, string>({
      query: (commentId) => ({
        url: `/tasks/comments/${commentId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Task"],
    }),
    listTimeLogs: builder.query<ApiResponse<TaskTimeLog[]>, string>({
      query: (taskId) => ({ url: `/tasks/${taskId}/time-logs` }),
      providesTags: (_result, _error, taskId) => [
        { type: "Task", id: `${taskId}:time-logs` },
      ],
    }),
    createTimeLog: builder.mutation<
      ApiResponse<TaskTimeLog>,
      { taskId: string; hours: number; minutes: number; description: string; date: string }
    >({
      query: ({ taskId, ...data }) => ({
        url: `/tasks/${taskId}/time-logs`,
        method: "POST",
        data,
      }),
      invalidatesTags: (_result, _error, { taskId }) => [
        { type: "Task", id: `${taskId}:time-logs` },
        { type: "Task", id: taskId },
      ],
    }),
    updateTimeLog: builder.mutation<
      ApiResponse<TaskTimeLog>,
      { timeLogId: string; hours?: number; minutes?: number; description?: string; date?: string }
    >({
      query: ({ timeLogId, ...data }) => ({
        url: `/tasks/time-logs/${timeLogId}`,
        method: "PUT",
        data,
      }),
      invalidatesTags: ["Task"],
    }),
    deleteTimeLog: builder.mutation<ApiResponse<null>, string>({
      query: (timeLogId) => ({
        url: `/tasks/time-logs/${timeLogId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Task"],
    }),
    listSubtasks: builder.query<ApiResponse<Task[]>, string>({
      query: (parentId) => ({ url: `/tasks/${parentId}/subtasks` }),
      providesTags: (_result, _error, parentId) => [
        { type: "Task", id: `${parentId}:subtasks` },
      ],
    }),
    createSubtask: builder.mutation<
      ApiResponse<Task>,
      { parentId: string; data: CreateTaskDTO }
    >({
      query: ({ parentId, data }) => ({
        url: `/tasks/${parentId}/subtasks`,
        method: "POST",
        data,
      }),
      invalidatesTags: (_result, _error, { parentId }) => [
        { type: "Task", id: `${parentId}:subtasks` },
        { type: "Task", id: parentId },
      ],
    }),
    smartAssignTask: builder.mutation<
      ApiResponse<Task>,
      { taskId: string }
    >({
      query: ({ taskId }) => ({
        url: `/tasks/${taskId}/smart-assign`,
        method: "POST",
      }),
      invalidatesTags: (_result, _error, { taskId }) => [
        { type: "Task", id: taskId },
        "Task",
      ],
    }),
    convertContractToTask: builder.mutation<
      ApiResponse<Task>,
      { contractId: string; projectId?: string }
    >({
      query: ({ contractId, projectId }) => ({
        url: `/crm/contracts/${contractId}/convert-to-task`,
        method: "POST",
        data: { projectId },
      }),
      invalidatesTags: ["Task", "CrmContract"],
    }),
  }),
});

export const {
  useListTasksQuery,
  useGetTaskQuery,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useDeleteTaskMutation,
  useUploadTaskAttachmentMutation,
  useListCommentsQuery,
  useCreateCommentMutation,
  useUpdateCommentMutation,
  useDeleteCommentMutation,
  useListTimeLogsQuery,
  useCreateTimeLogMutation,
  useUpdateTimeLogMutation,
  useDeleteTimeLogMutation,
  useListSubtasksQuery,
  useCreateSubtaskMutation,
  useSmartAssignTaskMutation,
  useConvertContractToTaskMutation,
} = tasksApi;

export const TaskService = {
  async getTasks(
    _companyId: string,
    filters?: TaskFilters,
  ): Promise<PaginatedResponse<Task>> {
    return store
      .dispatch(
        tasksApi.endpoints.listTasks.initiate(filters, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async getTask(_companyId: string, id: string): Promise<ApiResponse<Task>> {
    return store
      .dispatch(
        tasksApi.endpoints.getTask.initiate(id, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async createTask(
    _companyId: string,
    data: CreateTaskDTO & { projectId?: string | null },
    actor?: TaskActor,
  ): Promise<ApiResponse<Task>> {
    return store
      .dispatch(tasksApi.endpoints.createTask.initiate({ data, actor }))
      .unwrap();
  },

  async updateTask(
    _companyId: string,
    id: string,
    data: UpdateTaskDTO,
    actor?: TaskActor,
  ): Promise<ApiResponse<Task>> {
    return store
      .dispatch(tasksApi.endpoints.updateTask.initiate({ id, data, actor }))
      .unwrap();
  },

  async uploadTaskAttachment(
    _companyId: string,
    file: File,
    taskId?: string,
  ): Promise<string> {
    if (taskId) {
      const res = await store
        .dispatch(tasksApi.endpoints.uploadTaskAttachment.initiate({ taskId, file }))
        .unwrap();
      return res.data.url;
    }

    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },

  async deleteTask(_companyId: string, id: string): Promise<void> {
    await store.dispatch(tasksApi.endpoints.deleteTask.initiate(id)).unwrap();
  },

  async deleteAllTasks(companyId: string): Promise<void> {
    const paginated = await TaskService.getTasks(companyId, { pageSize: 500 });
    if (paginated?.data?.length) {
      await Promise.all(
        paginated.data.map((task) => TaskService.deleteTask(companyId, task.id)),
      );
    }
  },

  async getTimeLogs(_companyId: string, taskId: string): Promise<ApiResponse<TaskTimeLog[]>> {
    return store
      .dispatch(
        tasksApi.endpoints.listTimeLogs.initiate(taskId, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async createTimeLog(
    _companyId: string,
    taskId: string,
    data: { hours: number; minutes: number; description: string; date: string }
  ): Promise<ApiResponse<TaskTimeLog>> {
    return store
      .dispatch(tasksApi.endpoints.createTimeLog.initiate({ taskId, ...data }))
      .unwrap();
  },

  async updateTimeLog(
    _companyId: string,
    timeLogId: string,
    data: { hours?: number; minutes?: number; description?: string; date?: string }
  ): Promise<ApiResponse<TaskTimeLog>> {
    return store
      .dispatch(tasksApi.endpoints.updateTimeLog.initiate({ timeLogId, ...data }))
      .unwrap();
  },

  async deleteTimeLog(_companyId: string, timeLogId: string): Promise<void> {
    await store.dispatch(tasksApi.endpoints.deleteTimeLog.initiate(timeLogId)).unwrap();
  },

  async getSubtasks(_companyId: string, parentId: string): Promise<ApiResponse<Task[]>> {
    return store
      .dispatch(
        tasksApi.endpoints.listSubtasks.initiate(parentId, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async createSubtask(
    _companyId: string,
    parentId: string,
    data: CreateTaskDTO,
  ): Promise<ApiResponse<Task>> {
    return store
      .dispatch(tasksApi.endpoints.createSubtask.initiate({ parentId, data }))
      .unwrap();
  },

  async smartAssignTask(_companyId: string, taskId: string): Promise<ApiResponse<Task>> {
    return store
      .dispatch(tasksApi.endpoints.smartAssignTask.initiate({ taskId }))
      .unwrap();
  },

  async convertContractToTask(
    _companyId: string,
    contractId: string,
    projectId?: string,
  ): Promise<ApiResponse<Task>> {
    return store
      .dispatch(tasksApi.endpoints.convertContractToTask.initiate({ contractId, projectId }))
      .unwrap();
  },

  async getSprints(_companyId: string): Promise<ApiResponse<Sprint[]>> {
    const data = await store
      .dispatch(
        sprintsApi.endpoints.listSprints.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return { data, message: "Success" };
  },

  async createSprint(
    _companyId: string,
    data: Partial<Sprint>,
  ): Promise<ApiResponse<Sprint>> {
    return store
      .dispatch(sprintsApi.endpoints.createSprint.initiate({ data }))
      .unwrap();
  },

  async updateSprint(
    _companyId: string,
    id: string,
    data: Partial<Sprint>,
  ): Promise<ApiResponse<Sprint>> {
    return store
      .dispatch(sprintsApi.endpoints.updateSprint.initiate({ id, data }))
      .unwrap();
  },
};

export const CommentService = {
  async getComments(
    _companyId: string,
    taskId: string,
  ): Promise<ApiResponse<Comment[]>> {
    return store
      .dispatch(
        tasksApi.endpoints.listComments.initiate(taskId, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async addComment(
    _companyId: string,
    taskId: string,
    content: string,
  ): Promise<ApiResponse<Comment>> {
    return store
      .dispatch(tasksApi.endpoints.createComment.initiate({ taskId, content }))
      .unwrap();
  },

  async updateComment(
    _companyId: string,
    _taskId: string,
    commentId: string,
    content: string,
  ): Promise<ApiResponse<Comment>> {
    return store
      .dispatch(tasksApi.endpoints.updateComment.initiate({ commentId, content }))
      .unwrap();
  },

  async deleteComment(
    _companyId: string,
    _taskId: string,
    commentId: string,
  ): Promise<ApiResponse<null>> {
    return store
      .dispatch(tasksApi.endpoints.deleteComment.initiate(commentId))
      .unwrap();
  },
};

export const TaskNotificationService = {
  async notifyTaskChange(
    task:
      | Task
      | {
          id: string;
          title?: string;
          assigneeId?: string | null;
          reporterId?: string;
          [key: string]: unknown;
        },
    _companyId: string,
    updateType: "created" | "updated" | "assigned",
    currentUserEmail?: string,
  ): Promise<void> {
    try {
      const recipientIds = new Set<string>();
      if (task.reporterId) recipientIds.add(task.reporterId);
      if (task.assigneeId) recipientIds.add(task.assigneeId);

      let users: { id: string; email: string; role: string }[] = [];
      try {
        users = await store
          .dispatch(
            usersApi.endpoints.listUsers.initiate(undefined, {
              forceRefetch: true,
              subscribe: false,
            }),
          )
          .unwrap();
      } catch {
        users = [];
      }

      const emailById = new Map(users.map((u) => [u.id, u.email]));
      for (const u of users) {
        if (u.role === "ADMIN" || u.role === "super_admin" || u.role === "admin") {
          recipientIds.add(u.id);
        }
      }

      if (recipientIds.size === 0) return;

      const taskTitle = task.title || "Untitled Task";
      const actionBy = currentUserEmail || "Someone";
      const taskLink = `/tasks/${task.id}`;

      await Promise.allSettled(
        Array.from(recipientIds).map((userId) =>
          store
            .dispatch(
              crmApi.endpoints.createCrmNotification.initiate({
                companyId: _companyId,
                data: {
                  userId,
                  type: `task_${updateType}`,
                  title: `Task ${updateType}`,
                  body: `The task "${taskTitle}" was ${updateType} by ${actionBy}.`,
                  entityType: "task",
                  entityId: task.id,
                } as CreateNotificationDTO,
              }),
            )
            .unwrap(),
        ),
      );

      const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID as string | undefined;
      const templateId = (import.meta.env.VITE_EMAILJS_TASK_TEMPLATE_ID ||
        import.meta.env.VITE_EMAILJS_TEMPLATE_ID) as string | undefined;
      const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY as string | undefined;

      if (serviceId && templateId && publicKey) {
        const emails = Array.from(recipientIds)
          .map((id) => emailById.get(id))
          .filter((e): e is string => Boolean(e));
        await Promise.allSettled(
          emails.map((email) =>
            emailjs.send(
              serviceId,
              templateId,
              {
                to_email: email,
                task_title: taskTitle,
                update_type: updateType,
                action_by: actionBy,
                task_id: task.id,
                task_link: window.location.origin + taskLink,
              },
              { publicKey },
            ),
          ),
        );
      }
    } catch (error) {
      console.error("[TaskNotification] Error in notifyTaskChange:", error);
    }
  },
};
