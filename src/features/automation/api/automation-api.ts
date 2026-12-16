import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";
import { crmApi } from "@/features/crm/api/crm-api";
import type { CreateNotificationDTO } from "@/features/crm/types/notifications.types";
import {
  automationEventId,
  type AutomationEvent,
  type AutomationRuleId,
  type DedupPeriod,
} from "../types/automation.types";

export interface BackendAutomationEvent {
  id: string;
  type: string;
  description: string;
  triggeredAt: string;
  status: string;
}

export const automationApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // List automation events
    listAutomationEvents: builder.query<BackendAutomationEvent[], void>({
      query: () => ({ url: "/automation/events" }),
      transformResponse: (response: ApiResponse<BackendAutomationEvent[]>) => response.data ?? [],
      providesTags: ["Automation"],
    }),

    // Scan overdue invoices
    scanOverdueInvoices: builder.mutation<void, void>({
      query: () => ({
        url: "/automation/scan/overdue-invoices",
        method: "POST",
      }),
      invalidatesTags: ["Automation"],
    }),
  }),
});

export const {
  useListAutomationEventsQuery,
  useScanOverdueInvoicesMutation,
} = automationApi;

export interface FireOnceInput {
  companyId: string;
  ruleId: AutomationRuleId;
  entityId: string;
  period: DedupPeriod;
  notifications: Array<{
    userId: string;
    title: string;
    message: string;
    type?: string;
    link?: string;
  }>;
}

const AUTOMATION_EVENT_STORAGE_PREFIX = "automation-event:";

function readAutomationEventToken(eventId: string): AutomationEvent | null {
  try {
    const raw = window.localStorage.getItem(AUTOMATION_EVENT_STORAGE_PREFIX + eventId);
    if (!raw) return null;
    return JSON.parse(raw) as AutomationEvent;
  } catch {
    return null;
  }
}

function writeAutomationEventToken(event: AutomationEvent): void {
  try {
    window.localStorage.setItem(
      AUTOMATION_EVENT_STORAGE_PREFIX + event.id,
      JSON.stringify(event),
    );
  } catch {
    return;
  }
}

export async function fireOnce(input: FireOnceInput): Promise<AutomationEvent> {
  const eventId = automationEventId(input.ruleId, input.entityId, input.period);

  const existing = readAutomationEventToken(eventId);
  if (existing) {
    return { ...existing, outcome: "skipped_duplicate", notifiedCount: 0 };
  }

  if (input.notifications.length === 0) {
    return {
      id: eventId,
      ruleId: input.ruleId,
      entityId: input.entityId,
      firedAt: new Date().toISOString(),
      outcome: "skipped_no_recipients",
      notifiedCount: 0,
    };
  }

  let notifiedCount = 0;
  let errorMsg: string | undefined;
  try {
    const results = await Promise.allSettled(
      input.notifications.map((n) =>
        store
          .dispatch(
            crmApi.endpoints.createCrmNotification.initiate({
              companyId: input.companyId,
              data: {
                userId: n.userId,
                type: n.type ?? "general",
                title: n.title,
                body: n.message,
                entityType: "automation",
                entityId: eventId,
              } as unknown as CreateNotificationDTO,
            }),
          )
          .unwrap(),
      ),
    );
    notifiedCount = results.filter((r) => r.status === "fulfilled").length;
    const rejected = results.find(
      (r): r is PromiseRejectedResult => r.status === "rejected",
    );
    if (rejected && notifiedCount === 0) {
      errorMsg =
        rejected.reason instanceof Error
          ? rejected.reason.message
          : String(rejected.reason);
    }
  } catch (e: unknown) {
    errorMsg = e instanceof Error ? e.message : String(e);
  }

  const outcome: AutomationEvent["outcome"] = errorMsg ? "error" : "notified";
  const event: AutomationEvent = {
    id: eventId,
    ruleId: input.ruleId,
    entityId: input.entityId,
    firedAt: new Date().toISOString(),
    outcome,
    notifiedCount,
    ...(errorMsg ? { errorMessage: errorMsg } : {}),
  };
  writeAutomationEventToken(event);
  return event;
}

export async function listAutomationHistory(
  _companyId: string,
  maxDocs = 50,
): Promise<AutomationEvent[]> {
  try {
    const events: AutomationEvent[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(AUTOMATION_EVENT_STORAGE_PREFIX)) {
        const raw = window.localStorage.getItem(key);
        if (raw) events.push(JSON.parse(raw) as AutomationEvent);
      }
    }
    return events
      .sort((a, b) => b.firedAt.localeCompare(a.firedAt))
      .slice(0, maxDocs);
  } catch {
    return [];
  }
}
