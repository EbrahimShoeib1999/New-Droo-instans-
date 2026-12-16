import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";
import type {
  Activity,
  ActivityType,
  CreateActivityDTO,
  UpdateActivityDTO,
} from "../types/activities.types";
import type {
  CrmAttachment,
  CreateAttachmentDTO,
} from "../types/attachments.types";
import type {
  ContactClassificationItem,
  CreateClassificationDTO,
  UpdateClassificationDTO,
} from "../types/classification.types";
import type {
  ClientReport,
  CreateClientReportDTO,
  UpdateClientReportDTO,
} from "../types/client-reports.types";
import type {
  Contact,
  CreateContactDTO,
  UpdateContactDTO,
  EntityType,
} from "../types/contacts.types";
import type {
  SavedContract,
  CreateContractDTO,
  UpdateContractDTO,
} from "../types/contract.types";
import type {
  CrmTask,
  CreateCrmTaskDTO,
  UpdateCrmTaskDTO,
} from "../types/crm-tasks.types";
import type {
  Deal,
  CreateDealDTO,
  UpdateDealDTO,
  DealStage,
} from "../types/deals.types";
import type {
  Lead,
  CreateLeadDTO,
  UpdateLeadDTO,
  LeadStatus,
} from "../types/leads.types";
import type {
  CrmNote,
  CreateNoteDTO,
  UpdateNoteDTO,
} from "../types/notes.types";
import type {
  CrmNotification,
  CrmNotificationType,
  CreateNotificationDTO,
  UpdateNotificationDTO,
} from "../types/notifications.types";
import type {
  SavedQuotation,
  CreateQuotationDTO,
  UpdateQuotationDTO,
} from "../types/quotation.types";
import {
  normalizeContractPayload,
  validateContractPayload,
} from "../utils/contract-normalization";

function mapListResponse<TSource, TResult>(
  response: ApiResponse<TSource[]>,
  mapItem: (item: TSource) => TResult,
): ApiResponse<TResult[]> {
  if (!response || !Array.isArray(response.data)) {
    throw new Error("The CRM API returned an invalid list response.");
  }

  return { ...response, data: response.data.map(mapItem) };
}

function mapItemResponse<TSource, TResult>(
  response: ApiResponse<TSource>,
  mapItem: (item: TSource) => TResult,
): ApiResponse<TResult> {
  if (!response || !("data" in response) || response.data == null) {
    throw new Error("The CRM API returned an invalid record response.");
  }

  return { ...response, data: mapItem(response.data) };
}

export interface BackendLead {
  id: string;
  companyId: string;
  name: string;
  companyName: string | null;
  email: string | null;
  phone: string | null;
  status: string;
  source: string | null;
  priority: string;
  assignedToId: string | null;
  assignedTo?: { id: string; name: string; email: string } | null;
  contactId: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export function mapBackendLeadToLead(b: BackendLead): Lead {
  let status: LeadStatus = "new";
  const s = (b.status || "").toUpperCase();
  if (s === "CONTACTED") status = "contacted";
  else if (s === "QUALIFIED") status = "qualified";
  else if (s === "PROPOSAL" || s === "PROPOSAL_SENT") status = "proposal_sent";
  else if (s === "NEGOTIATION") status = "negotiation";
  else if (s === "CLOSED_WON" || s === "WON") status = "won";
  else if (s === "CLOSED_LOST" || s === "LOST") status = "lost";
  else status = "new";

  const createdAt = b.createdAt ? new Date(b.createdAt).toISOString() : new Date().toISOString();
  const updatedAt = b.updatedAt ? new Date(b.updatedAt).toISOString() : createdAt;

  return {
    id: b.id,
    name: b.name || "",
    company: b.companyName || "",
    email: b.email || "",
    phone: b.phone || "",
    status,
    source: b.source || "other",
    sourceOther: undefined,
    priority: (b.priority as any) || "medium",
    assignedTo: b.assignedToId || null,
    contactId: b.contactId || null,
    notes: b.notes || "",
    ownerId: b.assignedToId || null,
    tags: [],
    createdAt,
    updatedAt,
  };
}

export function mapLeadDTOToBackendPayload(
  dto: Partial<CreateLeadDTO>
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};

  if (dto.name !== undefined) payload.name = dto.name;
  if (dto.company !== undefined) payload.companyName = dto.company;
  if (dto.email !== undefined) payload.email = dto.email;
  if (dto.phone !== undefined) payload.phone = dto.phone;

  if (dto.status !== undefined) {
    const s = dto.status.toLowerCase();
    if (s === "proposal_sent" || s === "proposal") payload.status = "PROPOSAL";
    else if (s === "won" || s === "closed_won") payload.status = "CLOSED_WON";
    else if (s === "lost" || s === "closed_lost") payload.status = "CLOSED_LOST";
    else payload.status = s.toUpperCase();
  }

  if (dto.source !== undefined) {
    if (dto.source === "other" && dto.sourceOther) {
      payload.source = dto.sourceOther;
    } else {
      payload.source = dto.source;
    }
  }

  if (dto.priority !== undefined) payload.priority = dto.priority;
  if (dto.assignedTo !== undefined) payload.assignedToId = dto.assignedTo;
  if (dto.contactId !== undefined) payload.contactId = dto.contactId;
  if (dto.notes !== undefined) payload.notes = dto.notes;

  return payload;
}

export interface BackendCustomer {
  id: string;
  companyId: string;
  type: "INDIVIDUAL" | "COMPANY" | "ESTABLISHMENT" | "GOVERNMENT";
  firstName: string | null;
  lastName: string | null;
  accountName: string | null;
  legalName: string | null;
  email: string | null;
  phone: string | null;
  whatsappPhone: string | null;
  website: string | null;
  commercialRegister: string | null;
  taxNumber: string | null;
  city: string | null;
  country: string | null;
  status: string;
  assignedToId: string | null;
  assignedTo?: { id: string; name: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export function mapBackendCustomerToContact(c: BackendCustomer): Contact {
  const firstName = c.firstName || "";
  const lastName = c.lastName || "";
  const fullName =
    [firstName, lastName].filter(Boolean).join(" ") ||
    c.accountName ||
    c.legalName ||
    "";

  let entityType: EntityType = "individual";
  if (c.type === "COMPANY") entityType = "company";
  else if (c.type === "ESTABLISHMENT") entityType = "establishment";
  else if (c.type === "GOVERNMENT") entityType = "government";

  const createdAt = c.createdAt ? new Date(c.createdAt).toISOString() : new Date().toISOString();
  const updatedAt = c.updatedAt ? new Date(c.updatedAt).toISOString() : createdAt;

  return {
    id: c.id,
    companyId: c.companyId,
    entityType,
    firstName,
    lastName,
    fullName,
    accountName: c.accountName || undefined,
    legalName: c.legalName || undefined,
    email: c.email || "",
    phone: c.phone || "",
    whatsappPhone: c.whatsappPhone || undefined,
    website: c.website || undefined,
    commercialRegister: c.commercialRegister || undefined,
    taxNumber: c.taxNumber || undefined,
    city: c.city || undefined,
    country: c.country || undefined,
    status: c.status || "active",
    assignedTo: c.assignedToId || null,
    ownerId: c.assignedToId || null,
    tags: [],
    createdAt,
    updatedAt,
  };
}

export function mapContactDTOToBackendPayload(
  dto: Partial<CreateContactDTO>
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};

  if (dto.entityType) {
    const upper = dto.entityType.toUpperCase();
    if (["INDIVIDUAL", "COMPANY", "ESTABLISHMENT", "GOVERNMENT"].includes(upper)) {
      payload.type = upper;
    }
  }

  if (dto.firstName !== undefined) payload.firstName = dto.firstName;
  if (dto.lastName !== undefined) payload.lastName = dto.lastName;
  if (dto.fullName !== undefined) payload.fullName = dto.fullName;
  if (dto.accountName !== undefined) payload.accountName = dto.accountName;
  if (dto.legalName !== undefined) payload.legalName = dto.legalName;
  if (dto.email !== undefined) payload.email = dto.email;
  if (dto.phone !== undefined) payload.phone = dto.phone;
  if (dto.whatsappPhone !== undefined) payload.whatsappPhone = dto.whatsappPhone;
  if (dto.website !== undefined) payload.website = dto.website;
  if (dto.commercialRegister !== undefined) payload.commercialRegister = dto.commercialRegister;
  if (dto.taxNumber !== undefined) payload.taxNumber = dto.taxNumber;
  if (dto.city !== undefined) payload.city = dto.city;
  if (dto.country !== undefined) payload.country = dto.country;
  if (dto.status !== undefined) payload.status = dto.status;

  const assigned = dto.assignedTo ?? (dto as any).assignedToId;
  if (assigned !== undefined) {
    payload.assignedToId = assigned;
  }

  return payload;
}

export interface BackendDeal {
  id: string;
  companyId: string;
  title: string;
  amount: number;
  currency: string;
  stage: string;
  probability: number;
  expectedCloseDate: string | null;
  contactId: string | null;
  leadId: string | null;
  assignedToId: string | null;
  assignedTo?: { id: string; name: string; email: string } | null;
  contact?: {
    id: string;
    firstName: string;
    lastName: string;
    accountName?: string | null;
  } | null;
  lead?: { id: string; name: string; companyName?: string | null } | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export function mapBackendStageToFrontend(stage: string): DealStage {
  const s = (stage || "").toUpperCase();
  switch (s) {
    case "PROSPECTING":
      return "lead";
    case "NEEDS_ANALYSIS":
      return "contacted";
    case "QUALIFICATION":
      return "qualified";
    case "VALUE_PROPOSAL":
      return "proposal_sent";
    case "NEGOTIATION":
      return "negotiation";
    case "CLOSED_WON":
    case "WON":
      return "won";
    case "CLOSED_LOST":
    case "LOST":
      return "lost";
    default:
      return (stage?.toLowerCase() as DealStage) || "lead";
  }
}

export function mapBackendDealToDeal(b: BackendDeal): Deal {
  const stage = mapBackendStageToFrontend(b.stage);
  const createdAt = b.createdAt
    ? new Date(b.createdAt).toISOString()
    : new Date().toISOString();
  const updatedAt = b.updatedAt
    ? new Date(b.updatedAt).toISOString()
    : createdAt;
  const expectedCloseDate = b.expectedCloseDate
    ? new Date(b.expectedCloseDate).toISOString()
    : null;

  return {
    id: b.id,
    title: b.title || "",
    amount: b.amount ?? 0,
    currency: b.currency || "SAR",
    stage,
    probability: b.probability ?? 0,
    expectedCloseDate,
    contactId: b.contactId || null,
    leadId: b.leadId || null,
    assignedTo: b.assignedToId || null,
    ownerId: b.assignedToId || null,
    tags: [],
    createdAt,
    updatedAt,
  };
}

export function mapDealDTOToBackendPayload(
  dto: Partial<CreateDealDTO>
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};

  if (dto.title !== undefined) payload.title = dto.title;
  if (dto.amount !== undefined) payload.amount = Math.round(Number(dto.amount) || 0);
  if (dto.currency !== undefined) payload.currency = dto.currency;
  if (dto.stage !== undefined) payload.stage = dto.stage;
  if (dto.probability !== undefined) payload.probability = dto.probability;
  if (dto.expectedCloseDate !== undefined) payload.expectedCloseDate = dto.expectedCloseDate;
  if (dto.contactId !== undefined) payload.contactId = dto.contactId;
  if (dto.leadId !== undefined) payload.leadId = dto.leadId;
  if (dto.assignedTo !== undefined) {
    payload.assignedToId = dto.assignedTo;
    payload.assignedTo = dto.assignedTo;
  }

  return payload;
}

export interface BackendActivity {
  id: string;
  type: string;
  subject: string;
  description?: string;
  entityType: string;
  entityId: string;
  occurredAt: string;
  durationMinutes?: number;
  userId: string;
  createdAt: string;
  updatedAt?: string;
}

export function mapBackendActivityToActivity(b: BackendActivity): Activity {
  return {
    id: b.id,
    type: (b.type?.toLowerCase() as ActivityType) || "note",
    subject: b.subject || "",
    description: b.description || undefined,
    entityType: b.entityType as any,
    entityId: b.entityId,
    occurredAt: b.occurredAt
      ? new Date(b.occurredAt).toISOString()
      : new Date().toISOString(),
    durationMinutes: b.durationMinutes ?? undefined,
    userId: b.userId,
    createdAt: b.createdAt
      ? new Date(b.createdAt).toISOString()
      : new Date().toISOString(),
  };
}

export interface BackendNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  entityType?: string | null;
  entityId?: string | null;
  read: boolean;
  createdAt: string;
  updatedAt?: string;
}

export function mapBackendNotificationToNotification(
  b: BackendNotification
): CrmNotification {
  return {
    id: b.id,
    userId: b.userId,
    type: (b.type?.toLowerCase() as CrmNotificationType) || "general",
    title: b.title || "",
    body: b.body || "",
    entityType: (b.entityType as any) ?? undefined,
    entityId: b.entityId ?? undefined,
    read: Boolean(b.read),
    createdAt: b.createdAt
      ? new Date(b.createdAt).toISOString()
      : new Date().toISOString(),
  };
}

export const crmApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listCrmLeads: builder.query<ApiResponse<Lead[]>, string>({
      query: (_companyId) => ({ url: "/crm/leads" }),
      transformResponse: (response: ApiResponse<BackendLead[]>) =>
        mapListResponse(response, mapBackendLeadToLead),
      providesTags: (result, _error, companyId) => [
        { type: "CrmLead", id: `${companyId}:LIST` },
        ...(result?.data.map(({ id }) => ({
          type: "CrmLead" as const,
          id: `${companyId}:${id}`,
        })) ?? []),
      ],
    }),
    getCrmLead: builder.query<ApiResponse<Lead>, { companyId: string; id: string }>({
      query: ({ id }) => ({ url: `/crm/leads/${id}` }),
      transformResponse: (response: ApiResponse<BackendLead>) =>
        mapItemResponse(response, mapBackendLeadToLead),
      providesTags: (_result, _error, { companyId, id }) => [
        { type: "CrmLead", id: `${companyId}:${id}` },
      ],
    }),
    createCrmLead: builder.mutation<
      ApiResponse<Lead>,
      { companyId: string; data: CreateLeadDTO }
    >({
      query: ({ data }) => ({
        url: "/crm/leads",
        method: "POST",
        data: mapLeadDTOToBackendPayload(data),
      }),
      transformResponse: (response: ApiResponse<BackendLead>) =>
        mapItemResponse(response, mapBackendLeadToLead),
      invalidatesTags: (_result, _error, { companyId }) => [
        { type: "CrmLead", id: `${companyId}:LIST` },
      ],
    }),
    updateCrmLead: builder.mutation<
      ApiResponse<Lead>,
      { companyId: string; id: string; data: UpdateLeadDTO }
    >({
      query: ({ id, data }) => ({
        url: `/crm/leads/${id}`,
        method: "PUT",
        data: mapLeadDTOToBackendPayload(data),
      }),
      transformResponse: (response: ApiResponse<BackendLead>) =>
        mapItemResponse(response, mapBackendLeadToLead),
      invalidatesTags: (_result, _error, { companyId, id }) => [
        { type: "CrmLead", id: `${companyId}:LIST` },
        { type: "CrmLead", id: `${companyId}:${id}` },
      ],
    }),
    deleteCrmLead: builder.mutation<
      ApiResponse<{ removed: boolean }>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/leads/${id}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, { companyId, id }) => [
        { type: "CrmLead", id: `${companyId}:LIST` },
        { type: "CrmLead", id: `${companyId}:${id}` },
      ],
    }),
    listCrmContacts: builder.query<ApiResponse<Contact[]>, string>({
      query: (_companyId) => ({ url: "/crm/customers" }),
      transformResponse: (response: ApiResponse<BackendCustomer[]>) =>
        mapListResponse(response, mapBackendCustomerToContact),
      providesTags: (result, _error, companyId) => [
        { type: "CrmContact", id: `${companyId}:LIST` },
        ...(result?.data.map(({ id }) => ({
          type: "CrmContact" as const,
          id: `${companyId}:${id}`,
        })) ?? []),
      ],
    }),
    getCrmContact: builder.query<ApiResponse<Contact>, { companyId: string; id: string }>({
      query: ({ id }) => ({ url: `/crm/customers/${id}` }),
      transformResponse: (response: ApiResponse<BackendCustomer>) =>
        mapItemResponse(response, mapBackendCustomerToContact),
      providesTags: (_result, _error, { companyId, id }) => [
        { type: "CrmContact", id: `${companyId}:${id}` },
      ],
    }),
    createCrmContact: builder.mutation<
      ApiResponse<Contact>,
      { companyId: string; data: CreateContactDTO }
    >({
      query: ({ data }) => ({
        url: "/crm/customers",
        method: "POST",
        data: mapContactDTOToBackendPayload(data),
      }),
      transformResponse: (response: ApiResponse<BackendCustomer>) =>
        mapItemResponse(response, mapBackendCustomerToContact),
      invalidatesTags: (_result, _error, { companyId }) => [
        { type: "CrmContact", id: `${companyId}:LIST` },
      ],
    }),
    updateCrmContact: builder.mutation<
      ApiResponse<Contact>,
      { companyId: string; id: string; data: UpdateContactDTO }
    >({
      query: ({ id, data }) => ({
        url: `/crm/customers/${id}`,
        method: "PUT",
        data: mapContactDTOToBackendPayload(data),
      }),
      transformResponse: (response: ApiResponse<BackendCustomer>) =>
        mapItemResponse(response, mapBackendCustomerToContact),
      invalidatesTags: (_result, _error, { companyId, id }) => [
        { type: "CrmContact", id: `${companyId}:LIST` },
        { type: "CrmContact", id: `${companyId}:${id}` },
      ],
    }),
    deleteCrmContact: builder.mutation<
      ApiResponse<{ removed: boolean }>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/customers/${id}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, { companyId, id }) => [
        { type: "CrmContact", id: `${companyId}:LIST` },
        { type: "CrmContact", id: `${companyId}:${id}` },
      ],
    }),
    listCrmDeals: builder.query<ApiResponse<Deal[]>, string>({
      query: (_companyId) => ({ url: "/crm/deals" }),
      transformResponse: (response: ApiResponse<BackendDeal[]>) =>
        mapListResponse(response, mapBackendDealToDeal),
      providesTags: (result, _error, companyId) => [
        { type: "CrmDeal", id: `${companyId}:LIST` },
        ...(result?.data.map(({ id }) => ({
          type: "CrmDeal" as const,
          id: `${companyId}:${id}`,
        })) ?? []),
      ],
    }),
    getCrmDeal: builder.query<ApiResponse<Deal>, { companyId: string; id: string }>({
      query: ({ id }) => ({ url: `/crm/deals/${id}` }),
      transformResponse: (response: ApiResponse<BackendDeal>) =>
        mapItemResponse(response, mapBackendDealToDeal),
      providesTags: (_result, _error, { companyId, id }) => [
        { type: "CrmDeal", id: `${companyId}:${id}` },
      ],
    }),
    createCrmDeal: builder.mutation<
      ApiResponse<Deal>,
      { companyId: string; data: CreateDealDTO }
    >({
      query: ({ data }) => ({
        url: "/crm/deals",
        method: "POST",
        data: mapDealDTOToBackendPayload(data),
      }),
      transformResponse: (response: ApiResponse<BackendDeal>) =>
        mapItemResponse(response, mapBackendDealToDeal),
      invalidatesTags: (_result, _error, { companyId }) => [
        { type: "CrmDeal", id: `${companyId}:LIST` },
      ],
    }),
    updateCrmDeal: builder.mutation<
      ApiResponse<Deal>,
      { companyId: string; id: string; data: UpdateDealDTO }
    >({
      query: ({ id, data }) => ({
        url: `/crm/deals/${id}`,
        method: "PATCH",
        data: mapDealDTOToBackendPayload(data),
      }),
      transformResponse: (response: ApiResponse<BackendDeal>) =>
        mapItemResponse(response, mapBackendDealToDeal),
      invalidatesTags: (_result, _error, { companyId, id }) => [
        { type: "CrmDeal", id: `${companyId}:LIST` },
        { type: "CrmDeal", id: `${companyId}:${id}` },
      ],
    }),
    deleteCrmDeal: builder.mutation<
      ApiResponse<{ removed: boolean }>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/deals/${id}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, { companyId, id }) => [
        { type: "CrmDeal", id: `${companyId}:LIST` },
        { type: "CrmDeal", id: `${companyId}:${id}` },
      ],
    }),
    listCrmTasks: builder.query<ApiResponse<CrmTask[]>, string>({
      query: (_companyId) => ({ url: "/crm/tasks" }),
      transformResponse: (response: ApiResponse<CrmTask[]>) => ({
        ...response,
        data: Array.isArray(response.data) ? response.data : [],
      }),
      providesTags: (result, _error, companyId) => [
        { type: "CrmTask", id: `${companyId}:LIST` },
        ...(result?.data.map(({ id }) => ({
          type: "CrmTask" as const,
          id: `${companyId}:${id}`,
        })) ?? []),
      ],
    }),
    getCrmTask: builder.query<ApiResponse<CrmTask>, { companyId: string; id: string }>({
      query: ({ id }) => ({ url: `/crm/tasks/${id}` }),
      providesTags: (_result, _error, { companyId, id }) => [
        { type: "CrmTask", id: `${companyId}:${id}` },
      ],
    }),
    createCrmTask: builder.mutation<
      ApiResponse<CrmTask>,
      { companyId: string; data: CreateCrmTaskDTO }
    >({
      query: ({ data }) => ({ url: "/crm/tasks", method: "POST", data }),
      invalidatesTags: (_result, _error, { companyId }) => [
        { type: "CrmTask", id: `${companyId}:LIST` },
      ],
    }),
    updateCrmTask: builder.mutation<
      ApiResponse<CrmTask>,
      { companyId: string; id: string; data: UpdateCrmTaskDTO }
    >({
      query: ({ id, data }) => ({ url: `/crm/tasks/${id}`, method: "PUT", data }),
      invalidatesTags: (_result, _error, { companyId, id }) => [
        { type: "CrmTask", id: `${companyId}:LIST` },
        { type: "CrmTask", id: `${companyId}:${id}` },
      ],
    }),
    deleteCrmTask: builder.mutation<
      ApiResponse<{ removed: boolean }>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/tasks/${id}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, { companyId, id }) => [
        { type: "CrmTask", id: `${companyId}:LIST` },
        { type: "CrmTask", id: `${companyId}:${id}` },
      ],
    }),
    listCrmActivities: builder.query<
      ApiResponse<Activity[]>,
      { entityType?: string; entityId?: string } | void
    >({
      query: (args) => ({
        url: "/crm/activities",
        params: {
          ...(args && typeof args === "object" && args.entityType
            ? { entityType: args.entityType }
            : {}),
          ...(args && typeof args === "object" && args.entityId
            ? { entityId: args.entityId }
            : {}),
        },
      }),
      transformResponse: (response: ApiResponse<BackendActivity[]>) =>
        mapListResponse(response, mapBackendActivityToActivity),
      providesTags: ["CrmActivity"],
    }),
    getCrmActivity: builder.query<
      ApiResponse<Activity>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/activities/${id}` }),
      transformResponse: (response: ApiResponse<BackendActivity>) =>
        mapItemResponse(response, mapBackendActivityToActivity),
      providesTags: ["CrmActivity"],
    }),
    createCrmActivity: builder.mutation<
      ApiResponse<Activity>,
      { companyId: string; data: CreateActivityDTO }
    >({
      query: ({ data }) => ({ url: "/crm/activities", method: "POST", data }),
      transformResponse: (response: ApiResponse<BackendActivity>) =>
        mapItemResponse(response, mapBackendActivityToActivity),
      invalidatesTags: ["CrmActivity"],
    }),
    updateCrmActivity: builder.mutation<
      ApiResponse<Activity>,
      { companyId: string; id: string; data: UpdateActivityDTO }
    >({
      query: ({ id, data }) => ({ url: `/crm/activities/${id}`, method: "PATCH", data }),
      transformResponse: (response: ApiResponse<BackendActivity>) =>
        mapItemResponse(response, mapBackendActivityToActivity),
      invalidatesTags: ["CrmActivity"],
    }),
    deleteCrmActivity: builder.mutation<
      ApiResponse<{ removed: boolean }>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/activities/${id}`, method: "DELETE" }),
      invalidatesTags: ["CrmActivity"],
    }),
    listCrmNotes: builder.query<ApiResponse<CrmNote[]>, string>({
      query: (_companyId) => ({ url: "/crm/notes" }),
      transformResponse: (response: ApiResponse<CrmNote[]>) => ({
        ...response,
        data: Array.isArray(response.data) ? response.data : [],
      }),
      providesTags: ["CrmNote"],
    }),
    getCrmNote: builder.query<ApiResponse<CrmNote>, { companyId: string; id: string }>({
      query: ({ id }) => ({ url: `/crm/notes/${id}` }),
      providesTags: ["CrmNote"],
    }),
    createCrmNote: builder.mutation<
      ApiResponse<CrmNote>,
      { companyId: string; data: CreateNoteDTO }
    >({
      query: ({ data }) => ({ url: "/crm/notes", method: "POST", data }),
      invalidatesTags: ["CrmNote"],
    }),
    updateCrmNote: builder.mutation<
      ApiResponse<CrmNote>,
      { companyId: string; id: string; data: UpdateNoteDTO }
    >({
      query: ({ id, data }) => ({ url: `/crm/notes/${id}`, method: "PUT", data }),
      invalidatesTags: ["CrmNote"],
    }),
    deleteCrmNote: builder.mutation<void, { companyId: string; id: string }>({
      query: ({ id }) => ({ url: `/crm/notes/${id}`, method: "DELETE" }),
      invalidatesTags: ["CrmNote"],
    }),
    listCrmAttachments: builder.query<ApiResponse<CrmAttachment[]>, string>({
      query: (_companyId) => ({ url: "/crm/attachments" }),
      transformResponse: (response: ApiResponse<CrmAttachment[]>) => ({
        ...response,
        data: Array.isArray(response.data) ? response.data : [],
      }),
      providesTags: ["CrmAttachment"],
    }),
    getCrmAttachment: builder.query<
      ApiResponse<CrmAttachment>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/attachments/${id}` }),
      providesTags: ["CrmAttachment"],
    }),
    uploadCrmAttachment: builder.mutation<
      ApiResponse<CrmAttachment>,
      { entityType: string; entityId: string; file: File }
    >({
      query: ({ entityType, entityId, file }) => {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("entityType", entityType);
        formData.append("entityId", entityId);
        return { url: "/crm/attachments/upload", method: "POST", data: formData };
      },
      invalidatesTags: ["CrmAttachment"],
    }),
    downloadCrmAttachment: builder.query<Blob, string>({
      query: (id) => ({ url: `/crm/attachments/${id}/content`, responseType: "blob" }),
    }),
    createCrmAttachment: builder.mutation<
      ApiResponse<CrmAttachment>,
      { companyId: string; data: CreateAttachmentDTO }
    >({
      query: ({ data }) => ({ url: "/crm/attachments", method: "POST", data }),
      invalidatesTags: ["CrmAttachment"],
    }),
    updateCrmAttachment: builder.mutation<
      ApiResponse<CrmAttachment>,
      { companyId: string; id: string; data: Partial<CreateAttachmentDTO> }
    >({
      query: ({ id, data }) => ({ url: `/crm/attachments/${id}`, method: "PUT", data }),
      invalidatesTags: ["CrmAttachment"],
    }),
    deleteCrmAttachment: builder.mutation<void, { companyId: string; id: string }>({
      query: ({ id }) => ({ url: `/crm/attachments/${id}`, method: "DELETE" }),
      invalidatesTags: ["CrmAttachment"],
    }),
    listCrmNotifications: builder.query<ApiResponse<CrmNotification[]>, string>({
      query: (_companyId) => ({ url: "/crm/notifications" }),
      transformResponse: (response: ApiResponse<BackendNotification[]>) =>
        mapListResponse(response, mapBackendNotificationToNotification),
      providesTags: ["Notification"],
    }),
    getCrmNotificationsUnreadCount: builder.query<
      ApiResponse<{ count: number }>,
      string
    >({
      query: (_companyId) => ({ url: "/crm/notifications/unread-count" }),
      transformResponse: (response: ApiResponse<{ count: number }>) => ({
        ...response,
        data: response.data ?? { count: 0 },
      }),
      providesTags: ["Notification"],
    }),
    getCrmNotificationUserInfo: builder.query<
      ApiResponse<{ id: string; name: string; email: string }>,
      string
    >({
      query: (_companyId) => ({ url: "/crm/notifications/user-info" }),
      transformResponse: (response: ApiResponse<{ id: string; name: string; email: string }>) => response.data ?? null,
      providesTags: ["Notification"],
    }),
    getCrmNotificationAdmins: builder.query<
      ApiResponse<Array<{ id: string; name: string; email: string }>>,
      string
    >({
      query: (_companyId) => ({ url: "/crm/notifications/admins" }),
      transformResponse: (response: ApiResponse<Array<{ id: string; name: string; email: string }>>) => response.data ?? [],
      providesTags: ["Notification"],
    }),
    getCrmNotification: builder.query<
      ApiResponse<CrmNotification>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/notifications/${id}` }),
      transformResponse: (response: ApiResponse<BackendNotification>) =>
        mapItemResponse(response, mapBackendNotificationToNotification),
      providesTags: ["Notification"],
    }),
    createCrmNotification: builder.mutation<
      ApiResponse<CrmNotification>,
      { companyId: string; data: CreateNotificationDTO }
    >({
      query: ({ data }) => ({ url: "/crm/notifications", method: "POST", data }),
      transformResponse: (response: ApiResponse<BackendNotification>) =>
        mapItemResponse(response, mapBackendNotificationToNotification),
      invalidatesTags: ["Notification"],
    }),
    markCrmNotificationRead: builder.mutation<
      ApiResponse<CrmNotification>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/notifications/${id}/read`, method: "PATCH" }),
      transformResponse: (response: ApiResponse<BackendNotification>) =>
        mapItemResponse(response, mapBackendNotificationToNotification),
      invalidatesTags: ["Notification"],
    }),
    markAllCrmNotificationsRead: builder.mutation<
      ApiResponse<{ count: number; success: boolean }>,
      string
    >({
      query: (_companyId) => ({ url: "/crm/notifications/mark-all-read", method: "POST" }),
      invalidatesTags: ["Notification"],
    }),
    deleteCrmNotification: builder.mutation<
      ApiResponse<{ removed: boolean }>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/notifications/${id}`, method: "DELETE" }),
      invalidatesTags: ["Notification"],
    }),
    listCrmContracts: builder.query<ApiResponse<SavedContract[]>, string>({
      query: (_companyId) => ({ url: "/crm/contracts" }),
      transformResponse: (response: ApiResponse<SavedContract[]>) => ({
        ...response,
        data: Array.isArray(response.data) ? response.data : [],
      }),
      providesTags: ["CrmContract"],
    }),
    getCrmContract: builder.query<
      ApiResponse<SavedContract>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/contracts/${id}` }),
      providesTags: ["CrmContract"],
    }),
    createCrmContract: builder.mutation<
      ApiResponse<SavedContract>,
      { companyId: string; data: CreateContractDTO }
    >({
      query: ({ data }) => ({ url: "/crm/contracts", method: "POST", data }),
      invalidatesTags: ["CrmContract"],
    }),
    updateCrmContract: builder.mutation<
      ApiResponse<SavedContract>,
      { companyId: string; id: string; data: UpdateContractDTO }
    >({
      query: ({ id, data }) => ({ url: `/crm/contracts/${id}`, method: "PUT", data }),
      invalidatesTags: ["CrmContract"],
    }),
    deleteCrmContract: builder.mutation<void, { companyId: string; id: string }>({
      query: ({ id }) => ({ url: `/crm/contracts/${id}`, method: "DELETE" }),
      invalidatesTags: ["CrmContract"],
    }),
    listCrmQuotations: builder.query<ApiResponse<SavedQuotation[]>, string>({
      query: (_companyId) => ({ url: "/crm/quotations" }),
      transformResponse: (response: ApiResponse<SavedQuotation[]>) => ({
        ...response,
        data: Array.isArray(response.data) ? response.data : [],
      }),
      providesTags: ["CrmQuotation"],
    }),
    getCrmQuotation: builder.query<
      ApiResponse<SavedQuotation>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/quotations/${id}` }),
      providesTags: ["CrmQuotation"],
    }),
    createCrmQuotation: builder.mutation<
      ApiResponse<SavedQuotation>,
      { companyId: string; data: CreateQuotationDTO }
    >({
      query: ({ data }) => ({ url: "/crm/quotations", method: "POST", data }),
      invalidatesTags: ["CrmQuotation"],
    }),
    updateCrmQuotation: builder.mutation<
      ApiResponse<SavedQuotation>,
      { companyId: string; id: string; data: UpdateQuotationDTO }
    >({
      query: ({ id, data }) => ({ url: `/crm/quotations/${id}`, method: "PUT", data }),
      invalidatesTags: ["CrmQuotation"],
    }),
    deleteCrmQuotation: builder.mutation<void, { companyId: string; id: string }>({
      query: ({ id }) => ({ url: `/crm/quotations/${id}`, method: "DELETE" }),
      invalidatesTags: ["CrmQuotation"],
    }),
    listCrmClientReports: builder.query<
      ApiResponse<ClientReport[]>,
      {
        companyId: string;
        filters?: {
          contactId?: string;
          dealId?: string;
          authorId?: string;
          reportType?: string;
          clientMood?: string;
        };
      }
    >({
      query: ({ filters }) => ({ url: "/crm/client-reports", params: filters }),
      transformResponse: (response: ApiResponse<ClientReport[]>) => ({
        ...response,
        data: Array.isArray(response.data) ? response.data : [],
      }),
      providesTags: ["CrmReport"],
    }),
    getCrmClientReport: builder.query<
      ApiResponse<ClientReport>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/client-reports/${id}` }),
      providesTags: ["CrmReport"],
    }),
    createCrmClientReport: builder.mutation<
      ApiResponse<ClientReport>,
      { companyId: string; data: CreateClientReportDTO }
    >({
      query: ({ data }) => ({ url: "/crm/client-reports", method: "POST", data }),
      invalidatesTags: ["CrmReport"],
    }),
    updateCrmClientReport: builder.mutation<
      ApiResponse<ClientReport>,
      { companyId: string; id: string; data: UpdateClientReportDTO }
    >({
      query: ({ id, data }) => ({ url: `/crm/client-reports/${id}`, method: "PUT", data }),
      invalidatesTags: ["CrmReport"],
    }),
    approveCrmClientReport: builder.mutation<
      ApiResponse<ClientReport>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/client-reports/${id}/approve`, method: "POST" }),
      invalidatesTags: ["CrmReport"],
    }),
    deleteCrmClientReport: builder.mutation<
      ApiResponse<void>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/client-reports/${id}`, method: "DELETE" }),
      invalidatesTags: ["CrmReport"],
    }),
    generateCrmClientReportShareLink: builder.mutation<
      ApiResponse<{ token: string; expiresAt: string; reportId: string }>,
      { companyId: string; id: string; expiresInDays: number }
    >({
      query: ({ id, expiresInDays }) => ({
        url: `/crm/client-reports/${id}/share`,
        method: "POST",
        data: { expiresInDays },
      }),
      invalidatesTags: ["CrmReport"],
    }),
    revokeCrmClientReportShareLink: builder.mutation<
      ApiResponse<{ success: boolean }>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/client-reports/${id}/revoke`, method: "POST" }),
      invalidatesTags: ["CrmReport"],
    }),
    listCrmClassifications: builder.query<
      ApiResponse<ContactClassificationItem[]>,
      string
    >({
      query: (_companyId) => ({ url: "/crm/contact-classifications" }),
      transformResponse: (response: ApiResponse<ContactClassificationItem[]>) => ({
        ...response,
        data: Array.isArray(response.data) ? response.data : [],
      }),
      providesTags: ["ContactClassification"],
    }),
    createCrmClassification: builder.mutation<
      ApiResponse<ContactClassificationItem>,
      { companyId: string; data: CreateClassificationDTO }
    >({
      query: ({ data }) => ({ url: "/crm/contact-classifications", method: "POST", data }),
      invalidatesTags: ["ContactClassification"],
    }),
    updateCrmClassification: builder.mutation<
      ApiResponse<ContactClassificationItem>,
      { companyId: string; id: string; data: UpdateClassificationDTO }
    >({
      query: ({ id, data }) => ({
        url: `/crm/contact-classifications/${id}`,
        method: "PUT",
        data,
      }),
      invalidatesTags: ["ContactClassification"],
    }),
    deleteCrmClassification: builder.mutation<
      ApiResponse<void>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/contact-classifications/${id}`, method: "DELETE" }),
      invalidatesTags: ["ContactClassification"],
    }),
    convertCrmLead: builder.mutation<
      ApiResponse<{ contact: Contact; leadId: string }>,
      { companyId: string; id: string }
    >({
      query: ({ id }) => ({ url: `/crm/leads/${id}/convert`, method: "POST" }),
      transformResponse: (
        response: ApiResponse<{ contact: BackendCustomer; leadId: string }>,
      ) =>
        mapItemResponse(response, (data) => ({
          contact: mapBackendCustomerToContact(data.contact),
          leadId: data.leadId,
        })),
      invalidatesTags: (_result, _error, { companyId, id }) => [
        { type: "CrmLead", id: `${companyId}:LIST` },
        { type: "CrmLead", id: `${companyId}:${id}` },
        { type: "CrmContact", id: `${companyId}:LIST` },
      ],
    }),
  }),
});

export const {
  useListCrmLeadsQuery,
  useGetCrmLeadQuery,
  useCreateCrmLeadMutation,
  useUpdateCrmLeadMutation,
  useDeleteCrmLeadMutation,
  useListCrmContactsQuery,
  useGetCrmContactQuery,
  useCreateCrmContactMutation,
  useUpdateCrmContactMutation,
  useDeleteCrmContactMutation,
  useListCrmDealsQuery,
  useGetCrmDealQuery,
  useCreateCrmDealMutation,
  useUpdateCrmDealMutation,
  useDeleteCrmDealMutation,
  useListCrmTasksQuery,
  useGetCrmTaskQuery,
  useCreateCrmTaskMutation,
  useUpdateCrmTaskMutation,
  useDeleteCrmTaskMutation,
  useListCrmActivitiesQuery,
  useGetCrmActivityQuery,
  useCreateCrmActivityMutation,
  useUpdateCrmActivityMutation,
  useDeleteCrmActivityMutation,
  useListCrmNotesQuery,
  useGetCrmNoteQuery,
  useCreateCrmNoteMutation,
  useUpdateCrmNoteMutation,
  useDeleteCrmNoteMutation,
  useListCrmAttachmentsQuery,
  useGetCrmAttachmentQuery,
  useUploadCrmAttachmentMutation,
  useCreateCrmAttachmentMutation,
  useUpdateCrmAttachmentMutation,
  useDeleteCrmAttachmentMutation,
  useListCrmNotificationsQuery,
  useGetCrmNotificationsUnreadCountQuery,
  useGetCrmNotificationUserInfoQuery,
  useGetCrmNotificationAdminsQuery,
  useGetCrmNotificationQuery,
  useCreateCrmNotificationMutation,
  useMarkCrmNotificationReadMutation,
  useMarkAllCrmNotificationsReadMutation,
  useDeleteCrmNotificationMutation,
  useListCrmContractsQuery,
  useGetCrmContractQuery,
  useCreateCrmContractMutation,
  useUpdateCrmContractMutation,
  useDeleteCrmContractMutation,
  useListCrmQuotationsQuery,
  useGetCrmQuotationQuery,
  useCreateCrmQuotationMutation,
  useUpdateCrmQuotationMutation,
  useDeleteCrmQuotationMutation,
  useListCrmClientReportsQuery,
  useGetCrmClientReportQuery,
  useCreateCrmClientReportMutation,
  useUpdateCrmClientReportMutation,
  useApproveCrmClientReportMutation,
  useDeleteCrmClientReportMutation,
  useGenerateCrmClientReportShareLinkMutation,
  useRevokeCrmClientReportShareLinkMutation,
  useListCrmClassificationsQuery,
  useCreateCrmClassificationMutation,
  useUpdateCrmClassificationMutation,
  useDeleteCrmClassificationMutation,
  useConvertCrmLeadMutation,
} = crmApi;

export const LeadsService = {
  async getLeads(_companyId?: string): Promise<ApiResponse<Lead[]>> {
    return store
      .dispatch(
        crmApi.endpoints.listCrmLeads.initiate(_companyId ?? "", {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async getLeadById(_companyId: string, id: string): Promise<ApiResponse<Lead>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmLead.initiate(
          { companyId: _companyId, id },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async createLead(_companyId: string, data: CreateLeadDTO): Promise<ApiResponse<Lead>> {
    return store
      .dispatch(crmApi.endpoints.createCrmLead.initiate({ companyId: _companyId, data }))
      .unwrap();
  },

  async updateLead(
    _companyId: string,
    id: string,
    data: UpdateLeadDTO,
  ): Promise<ApiResponse<Lead>> {
    return store
      .dispatch(crmApi.endpoints.updateCrmLead.initiate({ companyId: _companyId, id, data }))
      .unwrap();
  },

  async deleteLead(_companyId: string, id: string): Promise<void> {
    await store
      .dispatch(crmApi.endpoints.deleteCrmLead.initiate({ companyId: _companyId, id }))
      .unwrap();
  },
};

export const ContactsService = {
  async getContacts(_companyId?: string): Promise<ApiResponse<Contact[]>> {
    return store
      .dispatch(
        crmApi.endpoints.listCrmContacts.initiate(_companyId ?? "", {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async getContactById(_companyId: string, id: string): Promise<ApiResponse<Contact>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmContact.initiate(
          { companyId: _companyId, id },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async createContact(
    _companyId: string,
    data: CreateContactDTO,
  ): Promise<ApiResponse<Contact>> {
    return store
      .dispatch(
        crmApi.endpoints.createCrmContact.initiate({ companyId: _companyId, data }),
      )
      .unwrap();
  },

  async updateContact(
    _companyId: string,
    id: string,
    data: UpdateContactDTO,
  ): Promise<ApiResponse<Contact>> {
    return store
      .dispatch(
        crmApi.endpoints.updateCrmContact.initiate({ companyId: _companyId, id, data }),
      )
      .unwrap();
  },

  async deleteContact(_companyId: string, id: string): Promise<void> {
    await store
      .dispatch(crmApi.endpoints.deleteCrmContact.initiate({ companyId: _companyId, id }))
      .unwrap();
  },
};

export const DealsService = {
  async getDeals(_companyId?: string): Promise<ApiResponse<Deal[]>> {
    return store
      .dispatch(
        crmApi.endpoints.listCrmDeals.initiate(_companyId ?? "", {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async getDealById(_companyId: string, id: string): Promise<ApiResponse<Deal>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmDeal.initiate(
          { companyId: _companyId, id },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async createDeal(_companyId: string, data: CreateDealDTO): Promise<ApiResponse<Deal>> {
    return store
      .dispatch(crmApi.endpoints.createCrmDeal.initiate({ companyId: _companyId, data }))
      .unwrap();
  },

  async updateDeal(
    _companyId: string,
    id: string,
    data: UpdateDealDTO,
  ): Promise<ApiResponse<Deal>> {
    return store
      .dispatch(crmApi.endpoints.updateCrmDeal.initiate({ companyId: _companyId, id, data }))
      .unwrap();
  },

  async deleteDeal(
    _companyId: string,
    id: string,
  ): Promise<ApiResponse<{ removed: boolean }>> {
    return store
      .dispatch(crmApi.endpoints.deleteCrmDeal.initiate({ companyId: _companyId, id }))
      .unwrap();
  },
};

export const CrmTasksService = {
  async getCrmTasks(_companyId?: string): Promise<ApiResponse<CrmTask[]>> {
    return store
      .dispatch(
        crmApi.endpoints.listCrmTasks.initiate(_companyId ?? "", {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async getCrmTaskById(_companyId: string, id: string): Promise<ApiResponse<CrmTask>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmTask.initiate(
          { companyId: _companyId, id },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async createCrmTask(
    _companyId: string,
    data: CreateCrmTaskDTO,
  ): Promise<ApiResponse<CrmTask>> {
    return store
      .dispatch(crmApi.endpoints.createCrmTask.initiate({ companyId: _companyId, data }))
      .unwrap();
  },

  async updateCrmTask(
    _companyId: string,
    id: string,
    data: UpdateCrmTaskDTO,
  ): Promise<ApiResponse<CrmTask>> {
    return store
      .dispatch(crmApi.endpoints.updateCrmTask.initiate({ companyId: _companyId, id, data }))
      .unwrap();
  },

  async deleteCrmTask(_companyId: string, id: string): Promise<void> {
    await store
      .dispatch(crmApi.endpoints.deleteCrmTask.initiate({ companyId: _companyId, id }))
      .unwrap();
  },
};

export const ActivitiesService = {
  async getActivities(
    _companyId?: string,
    filters?: { entityType?: string; entityId?: string },
  ): Promise<ApiResponse<Activity[]>> {
    return store
      .dispatch(
        crmApi.endpoints.listCrmActivities.initiate(
          { entityType: filters?.entityType, entityId: filters?.entityId },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async getActivityById(
    _companyId: string,
    id: string,
  ): Promise<ApiResponse<Activity>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmActivity.initiate(
          { companyId: _companyId, id },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async createActivity(
    _companyId: string,
    data: CreateActivityDTO,
  ): Promise<ApiResponse<Activity>> {
    return store
      .dispatch(crmApi.endpoints.createCrmActivity.initiate({ companyId: _companyId, data }))
      .unwrap();
  },

  async updateActivity(
    _companyId: string,
    id: string,
    data: UpdateActivityDTO,
  ): Promise<ApiResponse<Activity>> {
    return store
      .dispatch(crmApi.endpoints.updateCrmActivity.initiate({ companyId: _companyId, id, data }))
      .unwrap();
  },

  async deleteActivity(
    _companyId: string,
    id: string,
  ): Promise<ApiResponse<{ removed: boolean }>> {
    return store
      .dispatch(crmApi.endpoints.deleteCrmActivity.initiate({ companyId: _companyId, id }))
      .unwrap();
  },
};

export const NotesService = {
  async getNotes(_companyId?: string): Promise<ApiResponse<CrmNote[]>> {
    return store
      .dispatch(
        crmApi.endpoints.listCrmNotes.initiate(_companyId ?? "", {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async getNoteById(_companyId: string, id: string): Promise<ApiResponse<CrmNote>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmNote.initiate(
          { companyId: _companyId, id },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async createNote(_companyId: string, data: CreateNoteDTO): Promise<ApiResponse<CrmNote>> {
    return store
      .dispatch(crmApi.endpoints.createCrmNote.initiate({ companyId: _companyId, data }))
      .unwrap();
  },

  async updateNote(
    _companyId: string,
    id: string,
    data: UpdateNoteDTO,
  ): Promise<ApiResponse<CrmNote>> {
    return store
      .dispatch(crmApi.endpoints.updateCrmNote.initiate({ companyId: _companyId, id, data }))
      .unwrap();
  },

  async deleteNote(_companyId: string, id: string): Promise<void> {
    await store
      .dispatch(crmApi.endpoints.deleteCrmNote.initiate({ companyId: _companyId, id }))
      .unwrap();
  },
};

export const AttachmentsService = {
  async getAttachments(_companyId?: string): Promise<ApiResponse<CrmAttachment[]>> {
    return store
      .dispatch(
        crmApi.endpoints.listCrmAttachments.initiate(_companyId ?? "", {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async getAttachmentById(
    _companyId: string,
    id: string,
  ): Promise<ApiResponse<CrmAttachment>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmAttachment.initiate(
          { companyId: _companyId, id },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async uploadAttachment(
    entityType: string,
    entityId: string,
    file: File,
  ): Promise<ApiResponse<CrmAttachment>> {
    return store
      .dispatch(
        crmApi.endpoints.uploadCrmAttachment.initiate({ entityType, entityId, file }),
      )
      .unwrap();
  },

  async downloadAttachment(id: string, fileName: string): Promise<void> {
    const blob = await store
      .dispatch(
        crmApi.endpoints.downloadCrmAttachment.initiate(id, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.setAttribute("download", fileName || "attachment");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);
  },

  async getAttachmentBlobUrl(id: string): Promise<string> {
    const blob = await store
      .dispatch(
        crmApi.endpoints.downloadCrmAttachment.initiate(id, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return window.URL.createObjectURL(blob);
  },

  async createAttachment(
    _companyId: string,
    data: CreateAttachmentDTO,
  ): Promise<ApiResponse<CrmAttachment>> {
    return store
      .dispatch(crmApi.endpoints.createCrmAttachment.initiate({ companyId: _companyId, data }))
      .unwrap();
  },

  async updateAttachment(
    _companyId: string,
    id: string,
    data: Partial<CreateAttachmentDTO>,
  ): Promise<ApiResponse<CrmAttachment>> {
    return store
      .dispatch(crmApi.endpoints.updateCrmAttachment.initiate({ companyId: _companyId, id, data }))
      .unwrap();
  },

  async deleteAttachment(_companyId: string, id: string): Promise<void> {
    await store
      .dispatch(crmApi.endpoints.deleteCrmAttachment.initiate({ companyId: _companyId, id }))
      .unwrap();
  },
};

export const CrmNotificationsService = {
  async getNotifications(_companyId?: string): Promise<ApiResponse<CrmNotification[]>> {
    return store
      .dispatch(
        crmApi.endpoints.listCrmNotifications.initiate(_companyId ?? "", {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async getUnreadCount(_companyId?: string): Promise<ApiResponse<{ count: number }>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmNotificationsUnreadCount.initiate(_companyId ?? "", {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async getNotificationById(
    _companyId: string,
    id: string,
  ): Promise<ApiResponse<CrmNotification>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmNotification.initiate(
          { companyId: _companyId, id },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async createNotification(
    _companyId: string,
    data: CreateNotificationDTO,
  ): Promise<ApiResponse<CrmNotification>> {
    return store
      .dispatch(
        crmApi.endpoints.createCrmNotification.initiate({ companyId: _companyId, data }),
      )
      .unwrap();
  },

  async updateNotification(
    _companyId: string,
    id: string,
    data: UpdateNotificationDTO,
  ): Promise<ApiResponse<CrmNotification>> {
    if (data.read) {
      return store
        .dispatch(
          crmApi.endpoints.markCrmNotificationRead.initiate({ companyId: _companyId, id }),
        )
        .unwrap();
    }
    return store
      .dispatch(
        crmApi.endpoints.getCrmNotification.initiate(
          { companyId: _companyId, id },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async markAsRead(
    _companyId: string,
    id: string,
  ): Promise<ApiResponse<CrmNotification>> {
    return store
      .dispatch(
        crmApi.endpoints.markCrmNotificationRead.initiate({ companyId: _companyId, id }),
      )
      .unwrap();
  },

  async markAllAsRead(
    _companyId?: string,
  ): Promise<ApiResponse<{ count: number; success: boolean }>> {
    return store
      .dispatch(
        crmApi.endpoints.markAllCrmNotificationsRead.initiate(_companyId ?? ""),
      )
      .unwrap();
  },

  async deleteNotification(
    _companyId: string,
    id: string,
  ): Promise<ApiResponse<{ removed: boolean }>> {
    return store
      .dispatch(
        crmApi.endpoints.deleteCrmNotification.initiate({ companyId: _companyId, id }),
      )
      .unwrap();
  },

  async getUserInfo(_companyId?: string): Promise<ApiResponse<{ id: string; name: string; email: string }>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmNotificationUserInfo.initiate(_companyId ?? "", {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async getAdmins(_companyId?: string): Promise<ApiResponse<Array<{ id: string; name: string; email: string }>>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmNotificationAdmins.initiate(_companyId ?? "", {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },
};

export const ContractsService = {
  async getAll(_companyId?: string): Promise<ApiResponse<SavedContract[]>> {
    return store
      .dispatch(
        crmApi.endpoints.listCrmContracts.initiate(_companyId ?? "", {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async getById(_companyId: string, id: string): Promise<ApiResponse<SavedContract>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmContract.initiate(
          { companyId: _companyId, id },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async create(
    _companyId: string,
    data: CreateContractDTO,
  ): Promise<ApiResponse<SavedContract>> {
    validateContractPayload(data);
    const normalized = normalizeContractPayload(data);
    return store
      .dispatch(
        crmApi.endpoints.createCrmContract.initiate({ companyId: _companyId, data: normalized }),
      )
      .unwrap();
  },

  async update(
    _companyId: string,
    id: string,
    data: UpdateContractDTO,
  ): Promise<ApiResponse<SavedContract>> {
    validateContractPayload(data);
    const normalized = normalizeContractPayload(data);
    return store
      .dispatch(
        crmApi.endpoints.updateCrmContract.initiate({ companyId: _companyId, id, data: normalized }),
      )
      .unwrap();
  },

  async delete(_companyId: string, id: string): Promise<void> {
    await store
      .dispatch(crmApi.endpoints.deleteCrmContract.initiate({ companyId: _companyId, id }))
      .unwrap();
  },
};

export const QuotationsService = {
  async getAll(_companyId?: string): Promise<ApiResponse<SavedQuotation[]>> {
    return store
      .dispatch(
        crmApi.endpoints.listCrmQuotations.initiate(_companyId ?? "", {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
  },

  async getById(_companyId: string, id: string): Promise<ApiResponse<SavedQuotation>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmQuotation.initiate(
          { companyId: _companyId, id },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async create(
    _companyId: string,
    data: CreateQuotationDTO,
  ): Promise<ApiResponse<SavedQuotation>> {
    return store
      .dispatch(crmApi.endpoints.createCrmQuotation.initiate({ companyId: _companyId, data }))
      .unwrap();
  },

  async update(
    _companyId: string,
    id: string,
    data: UpdateQuotationDTO,
  ): Promise<ApiResponse<SavedQuotation>> {
    return store
      .dispatch(crmApi.endpoints.updateCrmQuotation.initiate({ companyId: _companyId, id, data }))
      .unwrap();
  },

  async delete(_companyId: string, id: string): Promise<void> {
    await store
      .dispatch(crmApi.endpoints.deleteCrmQuotation.initiate({ companyId: _companyId, id }))
      .unwrap();
  },
};

export const ClientReportsService = {
  async getClientReports(
    _companyId: string,
    filters?: {
      contactId?: string;
      dealId?: string;
      authorId?: string;
      reportType?: string;
      clientMood?: string;
    },
  ): Promise<ApiResponse<ClientReport[]>> {
    return store
      .dispatch(
        crmApi.endpoints.listCrmClientReports.initiate(
          { companyId: _companyId, filters },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async getClientReportById(
    _companyId: string,
    reportId: string,
  ): Promise<ApiResponse<ClientReport>> {
    return store
      .dispatch(
        crmApi.endpoints.getCrmClientReport.initiate(
          { companyId: _companyId, id: reportId },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
  },

  async createClientReport(
    _companyId: string,
    payload: CreateClientReportDTO,
    _author?: { id: string; name: string; email?: string },
  ): Promise<ApiResponse<ClientReport>> {
    return store
      .dispatch(
        crmApi.endpoints.createCrmClientReport.initiate({ companyId: _companyId, data: payload }),
      )
      .unwrap();
  },

  async updateClientReport(
    _companyId: string,
    reportId: string,
    payload: UpdateClientReportDTO,
  ): Promise<ApiResponse<ClientReport>> {
    return store
      .dispatch(
        crmApi.endpoints.updateCrmClientReport.initiate({
          companyId: _companyId,
          id: reportId,
          data: payload,
        }),
      )
      .unwrap();
  },

  async approveClientReport(
    _companyId: string,
    reportId: string,
    _reviewer?: { id: string; name: string },
  ): Promise<ApiResponse<ClientReport>> {
    return store
      .dispatch(
        crmApi.endpoints.approveCrmClientReport.initiate({ companyId: _companyId, id: reportId }),
      )
      .unwrap();
  },

  async deleteClientReport(
    _companyId: string,
    reportId: string,
  ): Promise<ApiResponse<void>> {
    await store
      .dispatch(
        crmApi.endpoints.deleteCrmClientReport.initiate({ companyId: _companyId, id: reportId }),
      )
      .unwrap();
    return {
      data: undefined,
      message: "تم حذف تقرير العميل بنجاح",
    };
  },

  async generateShareLink(
    _companyId: string,
    reportId: string,
    expiresInDays = 30,
  ): Promise<ApiResponse<{ token: string; expiresAt: string; reportId: string }>> {
    return store
      .dispatch(
        crmApi.endpoints.generateCrmClientReportShareLink.initiate({
          companyId: _companyId,
          id: reportId,
          expiresInDays,
        }),
      )
      .unwrap();
  },

  async revokeShareLink(
    _companyId: string,
    reportId: string,
  ): Promise<ApiResponse<{ success: boolean }>> {
    return store
      .dispatch(
        crmApi.endpoints.revokeCrmClientReportShareLink.initiate({
          companyId: _companyId,
          id: reportId,
        }),
      )
      .unwrap();
  },
};

export const DEFAULT_CLASSIFICATIONS: ContactClassificationItem[] = [
  {
    id: "default-actual-client",
    key: "actual_client",
    nameAr: "عميل فعلي",
    nameEn: "Actual Client",
    color: "success",
    emoji: "🟢",
    isDefault: true,
    isActive: true,
    isArchived: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "default-potential-lead",
    key: "potential_lead",
    nameAr: "عميل محتمل",
    nameEn: "Potential Lead",
    color: "warning",
    emoji: "🟡",
    isDefault: true,
    isActive: true,
    isArchived: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "default-callback",
    key: "callback",
    nameAr: "معاودة الاتصال",
    nameEn: "Callback",
    color: "primary",
    emoji: "🔵",
    isDefault: true,
    isActive: true,
    isArchived: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export const ContactClassificationService = {
  async getClassifications(
    _companyId?: string,
  ): Promise<ApiResponse<ContactClassificationItem[]>> {
    try {
      const res = await store
        .dispatch(
          crmApi.endpoints.listCrmClassifications.initiate(_companyId ?? "", {
            forceRefetch: true,
            subscribe: false,
          }),
        )
        .unwrap();
      const data = Array.isArray(res.data) ? res.data : [];
      return {
        data: data.length > 0 ? data : DEFAULT_CLASSIFICATIONS,
        message: res.message || "Classifications loaded successfully",
      };
    } catch {
      return {
        data: DEFAULT_CLASSIFICATIONS,
        message: "Standard default classifications (fallback)",
      };
    }
  },

  async createClassification(
    _companyId: string,
    data: CreateClassificationDTO,
  ): Promise<ApiResponse<ContactClassificationItem>> {
    return store
      .dispatch(
        crmApi.endpoints.createCrmClassification.initiate({ companyId: _companyId, data }),
      )
      .unwrap();
  },

  async updateClassification(
    _companyId: string,
    id: string,
    data: UpdateClassificationDTO,
  ): Promise<ApiResponse<ContactClassificationItem>> {
    return store
      .dispatch(
        crmApi.endpoints.updateCrmClassification.initiate({ companyId: _companyId, id, data }),
      )
      .unwrap();
  },

  async deleteClassification(
    _companyId: string,
    id: string,
  ): Promise<ApiResponse<void>> {
    await store
      .dispatch(
        crmApi.endpoints.deleteCrmClassification.initiate({ companyId: _companyId, id }),
      )
      .unwrap();
    return { data: undefined, message: "Classification deleted successfully" };
  },
};

export const LeadConversionService = {
  async convertToContact(
    companyId: string,
    leadId: string,
    _userId: string,
  ): Promise<ApiResponse<{ contact: Contact; leadId: string }>> {
    return store
      .dispatch(
        crmApi.endpoints.convertCrmLead.initiate({ companyId, id: leadId }),
      )
      .unwrap();
  },
};

export const MAX_CRM_FILE_SIZE_BYTES = 10 * 1024 * 1024;

const ALLOWED_MIME = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
];

const ALLOWED_EXTS = [
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "pdf",
  "xls",
  "xlsx",
  "doc",
  "docx",
];

export function isAllowedCrmFile(file: File): boolean {
  if (ALLOWED_MIME.includes(file.type)) return true;
  const ext = file.name.split(".").pop()?.toLowerCase();
  return ALLOWED_EXTS.includes(ext ?? "");
}

export function validateCrmFileForUpload(file: File): { valid: boolean; error?: string } {
  if (file.size > MAX_CRM_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: "حجم الملف يتجاوز الحد الأقصى المسموح به (10 ميجابايت)",
    };
  }
  if (!isAllowedCrmFile(file)) {
    return {
      valid: false,
      error: "صيغة الملف غير مدعومة. الصيغ المسموحة: PDF, PNG, JPG, GIF, WEBP, XLSX, XLS, DOCX, DOC",
    };
  }
  return { valid: true };
}

export async function uploadCrmAttachment(
  _companyId: string,
  entityType: string,
  entityId: string,
  file: File,
): Promise<CrmAttachment> {
  const validation = validateCrmFileForUpload(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }
  const res = await AttachmentsService.uploadAttachment(entityType, entityId, file);
  if (!res.data) {
    throw new Error("Failed to upload attachment");
  }
  return res.data;
}
