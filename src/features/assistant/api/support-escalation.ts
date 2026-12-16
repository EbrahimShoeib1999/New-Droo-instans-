import { store } from "@/app/store";
import { TaskService } from "@/features/tasks/api/tasks-api";
import { NotificationsService } from "@/features/notifications/api/notifications-api";
import { usersApi } from "@/features/users/api/users-api";

const SUPPORT_LINK = "/tasks/work";

/**
 * Raise a support request as a tracked TASK (Phase 8E: reuse existing entities —
 * no parallel ticketing subsystem). The submission is an explicit user action, so
 * creating a task here is authorized; it never mutates any financial or privileged
 * record. After creation, the tenant's admins/managers are notified so the request
 * flows: request → assignment → status updates → resolution.
 */
export async function raiseSupportTicket(input: {
  companyId: string;
  actorId: string;
  actorName: string;
  subject: string;
  description?: string;
  /** Safe page reference only (path, never ids/params) — optional. */
  pageRef?: string;
}): Promise<{ taskId: string; notified: number }> {
  const subject = input.subject.trim();
  if (!subject) throw new Error("support_subject_required");

  const { data: task } = await TaskService.createTask(
    input.companyId,
    {
      title: `[Support] ${subject}`.slice(0, 200),
      description: [
        input.description?.trim(),
        input.pageRef ? `Page: ${input.pageRef}` : "",
        `Raised by: ${input.actorName || input.actorId}`,
      ]
        .filter(Boolean)
        .join("\n"),
      priority: "medium",
      assigneeId: null, // support queue — a manager assigns it
      tags: ["support", "assistant"],
    },
    { userId: input.actorId, userName: input.actorName },
  );

  const users = await store
    .dispatch(
      usersApi.endpoints.listUsers.initiate(undefined, {
        forceRefetch: true,
        subscribe: false,
      }),
    )
    .unwrap();
  const recipients = users.filter(
    (u) =>
      u.id !== input.actorId &&
      ["super_admin", "admin", "manager"].includes(
        String(u.role).toLowerCase(),
      ),
  );

  await Promise.allSettled(
    recipients.map((u) =>
      NotificationsService.createNotification(input.companyId, {
        userId: u.id,
        type: "general",
        title: `${input.actorName || "A user"} opened a support request`,
        message: subject,
        link: SUPPORT_LINK,
      }),
    ),
  );

  return { taskId: task.id, notified: recipients.length };
}
