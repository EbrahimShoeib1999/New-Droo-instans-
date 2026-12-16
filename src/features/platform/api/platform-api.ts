import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";

/** Local correction: the backend returns paginated objects ({items}|{jobs}|{roles}) for several
 * list endpoints while these queries are typed as arrays. Unwrap tolerantly so the pages render. */
const asArray = (response: any): any[] => {
  const d = response?.data;
  if (Array.isArray(d)) return d;
  if (d && typeof d === "object") return d.items ?? d.jobs ?? d.roles ?? [];
  return [];
};

export interface PlatformAnalytics {
  totalCompanies: number;
  activeCompanies: number;
  totalUsers: number;
  revenue: number;
  growth: number;
  
  // Optional extended analytics (may not be available from backend yet)
  kpis?: {
    companies?: { total: number; active: number; suspended: number; newRegistrations: number; previousPeriodRegistrations: number; unknownStatus: number };
    users?: { total: number; active: number; suspended: number; newThisPeriod: number; previousPeriodNew: number };
    subscriptions?: { total: number; active: number; trial: number; expired: number };
    modules?: { available: number; activeCompanyModules: number; mostAdopted: Array<{ name: string; activations: number }>; companiesWithOverrides: number };
  };
  series?: {
    companyRegistrations: Array<{ period: string; count: number }>;
    userRegistrations: Array<{ period: string; count: number }>;
    subscriptionsByStatus: Array<{ status: string; count: number }>;
    moduleAdoption: Array<{ module: string; count: number }>;
    companiesByCountry: Array<{ country: string; count: number }>;
  };
  alerts?: Array<{ kind: string; message: string; severity: string }>;
  generatedAt?: string;
}

export interface PlatformAuditEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  userId: string;
  userName: string;
  timestamp: string;
  details: Record<string, unknown>;
  category?: string;
  actorEmail?: string;
  actorId?: string;
  targetEntity?: string;
  targetId?: string;
  targetTenant?: string;
}

export interface CompanyDetail {
  id: string;
  name: string;
  commercialRegister: string;
  status: string;
  createdAt: string;
  ownerId: string;
  ownerName: string;
  plan: string;
  modules: string[];
  code?: string;
  country?: string;
  city?: string;
  primaryActivity?: string;
  subscription?: { 
    plan?: { name?: string; code?: string; currency?: string; priceMonthly?: number }; 
    planId?: string;
    status?: string;
    billingInterval?: string;
    currentPeriodStart?: string;
    currentPeriodEnd?: string;
  };
  companyModules?: Array<{ moduleKey: string; enabled: boolean }>;
  platformOverrides?: Array<{ moduleKey: string; overrideType: string }>;
  memberships?: Array<{ userId: string; userName: string; role: string }>;
  branches?: Array<{ id: string; name: string; code: string }>;
  users?: Array<{ id: string; name: string; email: string; role: string }>;
}

export interface CompanyUsage {
  companyId: string;
  apiCalls: number;
  storageUsed: number;
  activeUsers: number;
  period: string;
  maxUsers?: number;
  users?: number;
  maxBranches?: number;
  branches?: number;
  storageQuotaBytes?: number;
  storageBytes?: number;
  modulesEnabled?: number;
  overQuota?: boolean;
  planName?: string;
  companyName?: string;
}

export interface CompanyUsageDetail {
  companyId: string;
  companyName: string;
  planCode: string | null;
  planName: string | null;
  subscriptionStatus: string | null;
  used: { users: number; branches: number; storageBytes: number; modulesEnabled: number };
  limits: { users: number | null; branches: number | null; storageBytes: number | null };
  overQuota: { users: boolean; branches: boolean; storage: boolean };
  notes?: Record<string, string>;
}

export interface PlanChangeResult {
  previousPlanCode: string;
  planCode: string;
  provisionedModules: string[];
  disabledModules: string[];
}

export interface CreatePlatformNotificationInput {
  title: string;
  message: string;
  severity?: string;
  category?: string;
  link?: string;
  audience?: "PLATFORM" | "COMPANY";
  companyId?: string;
}

export interface CompanyOnboarding {
  id: string;
  companyName: string;
  status: string;
  progress: number;
  startedAt: string;
  completedAt?: string;
  companyId?: string;
  state?: string;
  percent?: number;
  checks?: Array<{ key: string; ok: boolean }>;
}

export interface PlatformHealth {
  status: string;
  uptime: number;
  services: Array<{ name: string; status: string; latency: number }>;
  db?: string;
  authConfigured?: boolean;
  counts?: Record<string, number>;
}

export interface ImpersonationRecord {
  id: string;
  adminId: string;
  adminName: string;
  targetUserId: string;
  targetUserName: string;
  companyId: string;
  companyName: string;
  startedAt: string;
  endedAt?: string;
  reason: string;
  status?: string;
}

export interface PlatformInvoice {
  id: string;
  companyId: string;
  companyName: string;
  amount: number;
  status: string;
  /** Local correction: the platform endpoint returns issueDate/dueDate, not
   *  issuedAt/dueAt, so the date column rendered empty. */
  issueDate?: string;
  dueDate?: string;
  amountPaid?: number;
  issuedAt?: string;
  dueAt?: string;
  invoiceNumber?: string;
  currency?: string;
  grandTotal?: number;
  items?: Array<{ description: string; quantity: number; unitPrice: number; total: number }>;
}

export interface PlatformJob {
  id: string;
  name: string;
  status: string;
  lastRun: string;
  nextRun: string;
  key?: string;
  enabled?: boolean;
  totalRuns?: number;
  lastStatus?: string;
  lastRunAt?: string;
  nextRunAt?: string;
}

export interface PlatformJobRun {
  id: string;
  jobId: string;
  status: string;
  startedAt: string;
  finishedAt?: string;
  output?: string;
  jobName?: string;
  durationMs?: number;
}

export interface ModuleCatalogEntry {
  id: string;
  name: string;
  description: string;
  category: string;
  version: string;
  enabled: boolean;
  key?: string;
  nameAr?: string;
  isActive?: boolean;
  planEntitlements?: Array<{ id: string; moduleKey: string }>;
}

export interface PlatformNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  recipients: string[];
  sentAt: string;
  readCount: number;
  items?: PlatformNotification[];
  unread?: number;
  read?: boolean;
  severity?: string;
  category?: string;
  createdAt?: string;
}

export interface RoleInfo {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
  role?: string;
}

export interface PlatformSession {
  id: string;
  userId: string;
  userName: string;
  companyId: string;
  companyName: string;
  ip: string;
  userAgent: string;
  startedAt: string;
  lastActivity: string;
  userEmail?: string;
  createdAt?: string;
  expiresAt?: string;
  status?: string;
}

export interface PlatformStaff {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  lastLogin: string;
  platformRole?: string;
  isPlatformAdmin?: boolean;
  createdAt?: string;
}

export interface PlatformCompany {
  id: string;
  name: string;
  status: string;
  plan: string;
  createdAt: string;
  code?: string;
  subscription?: { plan?: { name?: string; code?: string }; planId?: string };
  _count?: { memberships?: number; branches?: number };
}

export interface CreateCompanyInput {
  name: string;
  code?: string;
  ownerEmail?: string;
  planCode?: string;
  trialDays?: number;
  primaryActivity?: string;
  defaultCurrency?: string;
}

export interface CompanyModuleActivation {
  companyId: string;
  moduleKey: string;
  enabled: boolean;
  overriddenAt?: string;
  overriddenBy?: string;
}

export interface PlatformUser {
  id: string;
  email: string;
  name: string;
  nameAr?: string;
  avatar?: string;
  role: string;
  status: string;
  lastLogin?: string;
  companyId?: string;
  companyName?: string;
  isPlatformAdmin: boolean;
  createdAt: string;
}

export interface TrialRecord {
  id: string;
  companyId: string;
  companyName: string;
  plan: string;
  startedAt: string;
  endsAt: string;
  status: string;
  claimedAt?: string;
  expiresAt?: string;
  daysRemaining?: number;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  currency: string;
  priceMonthly: number;
  priceYearly: number;
  maxUsers: number;
  maxBranches: number;
  storageQuotaMb: number;
  trialDays: number;
  isPublic: boolean;
  isActive: boolean;
  entitlements?: Array<{ id: string; moduleKey: string }>;
  _count?: { subscriptions?: number };
}

export interface Subscription {
  id: string;
  companyId: string;
  company?: { name: string };
  planId: string;
  plan?: { name: string; code: string };
  status: string;
  billingInterval: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
}

export type CompanyStatus = "ACTIVE" | "SUSPENDED" | "ARCHIVED" | "PROVISIONING" | "PENDING_SETUP";
export type SubscriptionStatus = "TRIALING" | "ACTIVE" | "PAST_DUE" | "GRACE_PERIOD" | "SUSPENDED" | "CANCELLED" | "EXPIRED";
export type BillingInterval = "MONTHLY" | "YEARLY";
export type OverrideType = "GRANT" | "DENY";

export interface PlatformOverride {
  id: string;
  companyId: string;
  company?: { name: string };
  moduleKey: string;
  overrideType: OverrideType;
  reason?: string;
  createdAt?: string;
}

export interface CompanyModule {
  companyId: string;
  moduleKey: string;
  enabled: boolean;
}

export const platformApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPlatformAnalytics: builder.query<PlatformAnalytics, void>({
      query: () => ({ url: "/platform/analytics" }),
      transformResponse: (response: ApiResponse<PlatformAnalytics>) => response.data,
      providesTags: ["Platform"],
    }),
    listAuditLogs: builder.query<PlatformAuditEntry[], { page?: number; limit?: number; action?: string; entity?: string; userId?: string }>({
      query: (params) => ({ url: "/platform/audit", params }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    getCompanyDetail: builder.query<CompanyDetail, string>({
      query: (id) => ({ url: `/platform/companies/${id}` }),
      transformResponse: (response: ApiResponse<CompanyDetail>) => response.data,
      providesTags: ["Platform"],
    }),
    listCompanyUsage: builder.query<CompanyUsage[], { companyId?: string; period?: string }>({
      query: (params) => ({ url: "/platform/usage", params }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    listOnboardings: builder.query<CompanyOnboarding[], { status?: string }>({
      query: (params) => ({ url: "/platform/onboarding", params }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    getPlatformHealth: builder.query<PlatformHealth, void>({
      query: () => ({ url: "/platform/health" }),
      transformResponse: (response: ApiResponse<PlatformHealth>) => response.data,
      providesTags: ["Platform"],
    }),
    listImpersonations: builder.query<ImpersonationRecord[], { page?: number; limit?: number }>({
      query: (params) => ({ url: "/platform/impersonation", params }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    platformListInvoices: builder.query<PlatformInvoice[], { page?: number; limit?: number; status?: string }>({
      query: (params) => ({ url: "/platform/invoices", params }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    /** Keeps the server's total: the invoice table footer needs it, and the
     *  array-shaped query above throws it away. */
    platformInvoicesPaged: builder.query<{ items: PlatformInvoice[]; total: number }, { page?: number; limit?: number; status?: string }>({
      query: (params) => ({ url: "/platform/invoices", params }),
      transformResponse: (response: any) => {
        const d = response?.data ?? response;
        if (Array.isArray(d)) return { items: d, total: d.length };
        return { items: d?.items ?? [], total: d?.total ?? 0 };
      },
      providesTags: ["Platform"],
    }),
    listJobs: builder.query<PlatformJob[], void>({
      query: () => ({ url: "/platform/jobs" }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    listJobRuns: builder.query<PlatformJobRun[], { jobId?: string; limit?: number }>({
      query: (params) => ({ url: "/platform/jobs/runs", params }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    listModules: builder.query<ModuleCatalogEntry[], { category?: string; enabled?: boolean }>({
      query: (params) => ({ url: "/platform/modules", params }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    platformListUsers: builder.query<PlatformUser[], { page?: number; limit?: number; search?: string; role?: string; status?: string }>({
      query: (params) => ({ url: "/platform/users", params }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    /** Keeps the server's total so the users footer counts the whole set. */
    platformUsersPaged: builder.query<{ items: PlatformUser[]; total: number }, { page?: number; limit?: number; search?: string; role?: string; status?: string }>({
      query: (params) => ({ url: "/platform/users", params }),
      transformResponse: (response: any) => {
        const d = response?.data ?? response;
        if (Array.isArray(d)) return { items: d, total: d.length };
        return { items: d?.items ?? [], total: d?.total ?? 0 };
      },
      providesTags: ["Platform"],
    }),
    platformUpdateUserRole: builder.mutation<void, { userId: string; role: string }>({
      query: ({ userId, role }) => ({ url: `/platform/users/${userId}/role`, method: "PATCH", data: { role } }),
      invalidatesTags: ["Platform"],
    }),
    platformUpdateUserStatus: builder.mutation<void, { userId: string; status: string }>({
      query: ({ userId, status }) => ({ url: `/platform/users/${userId}/status`, method: "PATCH", data: { status } }),
      invalidatesTags: ["Platform"],
    }),
    listCompanyModules: builder.query<CompanyModuleActivation[], string>({
      query: (companyId) => ({ url: `/platform/company-modules/${companyId}` }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    updateCompanyModules: builder.mutation<void, { companyId: string; modules: Record<string, boolean> }>({
      query: ({ companyId, modules }) => ({ url: `/platform/companies/${companyId}/modules`, method: "POST", data: { modules } }),
      invalidatesTags: ["Platform"],
    }),
    platformListNotifications: builder.query<{ items: PlatformNotification[]; unread: number }, { page?: number; limit?: number; unreadOnly?: boolean }>({
      query: (params) => ({ url: "/platform/notifications", params }),
      transformResponse: (response: ApiResponse<{ items: PlatformNotification[]; unread: number }>) => response.data ?? { items: [], unread: 0 },
      providesTags: ["Platform"],
    }),
    sendNotification: builder.mutation<void, { title: string; message: string; type: string; recipients: string[] }>({
      query: (data) => ({ url: "/platform/notifications", method: "POST", data }),
      invalidatesTags: ["Platform"],
    }),
    listRoles: builder.query<RoleInfo[], void>({
      query: () => ({ url: "/platform/roles" }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    listSessions: builder.query<{ items: PlatformSession[]; total: number }, { page?: number; limit?: number; userId?: string; companyId?: string }>({
      query: (params) => ({ url: "/platform/sessions", params }),
      transformResponse: (response: ApiResponse<{ items: PlatformSession[]; total: number }>) => response.data ?? { items: [], total: 0 },
      providesTags: ["Platform"],
    }),
    revokeSession: builder.mutation<void, string>({
      query: (id) => ({ url: `/platform/sessions/${id}`, method: "DELETE" }),
      invalidatesTags: ["Platform"],
    }),
    listStaff: builder.query<{ items: PlatformStaff[]; total: number }, { page?: number; limit?: number; role?: string; search?: string }>({
      query: (params) => ({ url: "/platform/staff", params }),
      transformResponse: (response: ApiResponse<{ items: PlatformStaff[]; total: number }>) => response.data ?? { items: [], total: 0 },
      providesTags: ["Platform"],
    }),
    changeStaffRole: builder.mutation<void, { id: string; role: string }>({
      query: ({ id, role }) => ({ url: `/platform/staff/${id}/role`, method: "PATCH", data: { role } }),
      invalidatesTags: ["Platform"],
    }),
    changeStaffStatus: builder.mutation<void, { id: string; isPlatformAdmin: boolean }>({
      query: ({ id, isPlatformAdmin }) => ({ url: `/platform/staff/${id}/status`, method: "PATCH", data: { isPlatformAdmin } }),
      invalidatesTags: ["Platform"],
    }),
    listSubscriptions: builder.query<{ items: Subscription[]; total: number }, { page?: number; limit?: number }>({
      query: (params) => ({ url: "/platform/subscriptions", params }),
      transformResponse: (response: ApiResponse<{ items: Subscription[]; total: number }>) => response.data ?? { items: [], total: 0 },
      providesTags: ["Platform"],
    }),
    changeSubscription: builder.mutation<void, { companyId: string; status?: string; planId?: string; billingInterval?: string; reason?: string }>({
      query: ({ companyId, ...data }) => ({ url: `/platform/subscriptions/${companyId}`, method: "PUT", data }),
      invalidatesTags: ["Platform"],
    }),
    listTrials: builder.query<{ items: TrialRecord[]; total: number }, { page?: number; limit?: number; status?: string }>({
      query: (params) => ({ url: "/platform/trials", params }),
      transformResponse: (response: ApiResponse<{ items: TrialRecord[]; total: number }>) => response.data ?? { items: [], total: 0 },
      providesTags: ["Platform"],
    }),
    listUsage: builder.query<CompanyUsage[], { companyId?: string; period?: string }>({
      query: (params) => ({ url: "/platform/usage", params }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    updateCompanyOverrides: builder.mutation<void, { companyId: string; overrides: Record<string, unknown> }>({
      query: ({ companyId, overrides }) => ({ url: `/platform/companies/${companyId}/overrides`, method: "PATCH", data: { overrides } }),
      invalidatesTags: ["Platform"],
    }),
    updateCompanyPlan: builder.mutation<
      PlanChangeResult,
      { companyId: string; planCode: string; reason?: string; disableUnincluded?: boolean }
    >({
      query: ({ companyId, ...data }) => ({ url: `/platform/companies/${companyId}/plan`, method: "PATCH", data }),
      transformResponse: (response: ApiResponse<PlanChangeResult>) => response.data,
      invalidatesTags: ["Platform"],
    }),
    platformGetCompanyUsage: builder.query<CompanyUsageDetail, string>({
      query: (companyId) => ({ url: `/platform/companies/${companyId}/usage` }),
      transformResponse: (response: ApiResponse<CompanyUsageDetail>) => response.data,
      providesTags: ["Platform"],
    }),
    createPlatformNotification: builder.mutation<{ id: string; audience: string; deliveredTo: number }, CreatePlatformNotificationInput>({
      query: (data) => ({ url: "/platform/notifications", method: "POST", data }),
      transformResponse: (response: ApiResponse<{ id: string; audience: string; deliveredTo: number }>) => response.data,
      invalidatesTags: ["Platform"],
    }),
    platformListCompanies: builder.query<{ items: PlatformCompany[]; total: number }, { page?: number; limit?: number; search?: string }>({
      query: (params) => ({ url: "/platform/companies", params }),
      transformResponse: (response: ApiResponse<{ items: PlatformCompany[]; total: number }>) => response.data ?? { items: [], total: 0 },
      providesTags: ["Platform"],
    }),
    changeCompanyStatus: builder.mutation<void, { companyId: string; status: CompanyStatus }>({
      query: ({ companyId, status }) => ({ url: `/platform/companies/${companyId}/status`, method: "PATCH", data: { status } }),
      invalidatesTags: ["Platform"],
    }),
    platformCreateCompany: builder.mutation<PlatformCompany, CreateCompanyInput>({
      query: (data) => ({ url: "/platform/companies", method: "POST", data }),
      transformResponse: (response: ApiResponse<PlatformCompany>) => response.data,
      invalidatesTags: ["Platform"],
    }),
    listPlans: builder.query<SubscriptionPlan[], void>({
      query: () => ({ url: "/platform/plans" }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    createPlan: builder.mutation<SubscriptionPlan, Partial<SubscriptionPlan>>({
      query: (data) => ({ url: "/platform/plans", method: "POST", data }),
      invalidatesTags: ["Platform"],
    }),
    updatePlan: builder.mutation<SubscriptionPlan, { id: string; data: Partial<SubscriptionPlan> }>({
      query: ({ id, data }) => ({ url: `/platform/plans/${id}`, method: "PUT", data }),
      invalidatesTags: ["Platform"],
    }),
    deletePlan: builder.mutation<void, string>({
      query: (id) => ({ url: `/platform/plans/${id}`, method: "DELETE" }),
      invalidatesTags: ["Platform"],
    }),
    addPlanEntitlement: builder.mutation<void, { planId: string; moduleKey: string }>({
      query: ({ planId, moduleKey }) => ({ url: `/platform/plans/${planId}/entitlements/${moduleKey}`, method: "POST", data: {} }),
      invalidatesTags: ["Platform"],
    }),
    removePlanEntitlement: builder.mutation<void, { planId: string; moduleKey: string }>({
      query: ({ planId, moduleKey }) => ({ url: `/platform/plans/${planId}/entitlements/${moduleKey}`, method: "DELETE" }),
      invalidatesTags: ["Platform"],
    }),
    listOverrides: builder.query<{ items: PlatformOverride[]; total: number }, { page?: number; limit?: number }>({
      query: (params) => ({ url: "/platform/overrides", params }),
      transformResponse: (response: ApiResponse<{ items: PlatformOverride[]; total: number }>) => response.data ?? { items: [], total: 0 },
      providesTags: ["Platform"],
    }),
    createOverride: builder.mutation<PlatformOverride, { companyId: string; moduleKey: string; overrideType: OverrideType; reason?: string }>({
      query: (data) => ({ url: "/platform/overrides", method: "POST", data }),
      invalidatesTags: ["Platform"],
    }),
    enableCompanyModule: builder.mutation<void, { companyId: string; moduleKey: string }>({
      query: ({ companyId, moduleKey }) => ({ url: `/platform/company-modules/${companyId}/${moduleKey}/enable`, method: "POST" }),
      invalidatesTags: ["Platform"],
    }),
    disableCompanyModule: builder.mutation<void, { companyId: string; moduleKey: string }>({
      query: ({ companyId, moduleKey }) => ({ url: `/platform/company-modules/${companyId}/${moduleKey}/disable`, method: "POST" }),
      invalidatesTags: ["Platform"],
    }),
    getOnboarding: builder.query<CompanyOnboarding[], { limit?: number }>({
      query: (params) => ({ url: "/platform/onboarding", params }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    markNotificationRead: builder.mutation<void, string>({
      query: (id) => ({ url: `/platform/notifications/${id}/read`, method: "POST" }),
      invalidatesTags: ["Platform"],
    }),
    markAllNotificationsRead: builder.mutation<void, void>({
      query: () => ({ url: "/platform/notifications/read-all", method: "POST" }),
      invalidatesTags: ["Platform"],
    }),
    createModule: builder.mutation<ModuleCatalogEntry, Partial<ModuleCatalogEntry>>({
      query: (data) => ({ url: "/platform/modules", method: "POST", data }),
      invalidatesTags: ["Platform"],
    }),
    updateModule: builder.mutation<ModuleCatalogEntry, { id: string; data: Partial<ModuleCatalogEntry> }>({
      query: ({ id, data }) => ({ url: `/platform/modules/${id}`, method: "PUT", data }),
      invalidatesTags: ["Platform"],
    }),
    deleteModule: builder.mutation<void, string>({
      query: (id) => ({ url: `/platform/modules/${id}`, method: "DELETE" }),
      invalidatesTags: ["Platform"],
    }),
    platformGetCompany: builder.query<CompanyDetail, string>({
      query: (id) => ({ url: `/platform/companies/${id}` }),
      transformResponse: (response: ApiResponse<CompanyDetail>) => response.data,
      providesTags: ["Platform"],
    }),
    getUsage: builder.query<CompanyUsage, { companyId: string; period?: string }>({
      query: (params) => ({ url: "/platform/usage", params }),
      transformResponse: (response: ApiResponse<CompanyUsage>) => response.data,
      providesTags: ["Platform"],
    }),
    listAudit: builder.query<PlatformAuditEntry[], { page?: number; limit?: number; action?: string; entity?: string; userId?: string }>({
      query: (params) => ({ url: "/platform/audit", params }),
      transformResponse: (response: any) => asArray(response),
      providesTags: ["Platform"],
    }),
    startImpersonation: builder.mutation<ImpersonationRecord, { targetUserId: string; companyId: string; reason: string }>({
      query: (data) => ({ url: "/platform/impersonation", method: "POST", data }),
      invalidatesTags: ["Platform"],
    }),
    stopImpersonation: builder.mutation<void, string>({
      query: (id) => ({ url: `/platform/impersonation/${id}/stop`, method: "POST" }),
      invalidatesTags: ["Platform"],
    }),
    runJob: builder.mutation<PlatformJobRun, string>({
      query: (jobId) => ({ url: `/platform/jobs/${jobId}/run`, method: "POST" }),
      invalidatesTags: ["Platform"],
    }),
    setJobEnabled: builder.mutation<void, { jobId: string; enabled: boolean }>({
      query: ({ jobId, enabled }) => ({ url: `/platform/jobs/${jobId}/enable`, method: "POST", data: { enabled } }),
      invalidatesTags: ["Platform"],
    }),
  }),
});

export const {
  useGetPlatformAnalyticsQuery,
  useListAuditLogsQuery,
  useGetCompanyDetailQuery,
  useListCompanyUsageQuery,
  useListOnboardingsQuery,
  useGetPlatformHealthQuery,
  useListImpersonationsQuery,
  useListInvoicesQuery,
  useListJobsQuery,
  useListJobRunsQuery,
  useListModulesQuery,
  useListUsersQuery,
  useUpdateUserRoleMutation,
  useUpdateUserStatusMutation,
  useListCompanyModulesQuery,
  useUpdateCompanyModulesMutation,
  useListNotificationsQuery,
  useSendNotificationMutation,
  useListRolesQuery,
  useListSessionsQuery,
  useRevokeSessionMutation,
  useListStaffQuery,
  useChangeStaffRoleMutation,
  useChangeStaffStatusMutation,
  useListSubscriptionsQuery,
  useChangeSubscriptionMutation,
  useListTrialsQuery,
  useListUsageQuery,
  useUpdateCompanyOverridesMutation,
  useUpdateCompanyPlanMutation,
  useListCompaniesQuery,
  useChangeCompanyStatusMutation,
  useListPlansQuery,
  useCreatePlanMutation,
  useUpdatePlanMutation,
  useDeletePlanMutation,
  useAddPlanEntitlementMutation,
  useRemovePlanEntitlementMutation,
  useListOverridesQuery,
  useCreateOverrideMutation,
  useEnableCompanyModuleMutation,
  useDisableCompanyModuleMutation,
  useGetOnboardingQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useCreateModuleMutation,
  useUpdateModuleMutation,
  useDeleteModuleMutation,
  useGetCompanyQuery,
  useGetUsageQuery,
  useListAuditQuery,
  useStartImpersonationMutation,
  useStopImpersonationMutation,
  useRunJobMutation,
  useSetJobEnabledMutation,
} = platformApi;

export const PlatformService = {
  async getAnalytics(): Promise<PlatformAnalytics> {
    const response = await store
      .dispatch(
        platformApi.endpoints.getPlatformAnalytics.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    // Provide defaults for extended analytics fields that may not be available from backend yet
    return {
      ...response,
      kpis: response.kpis ?? {
        companies: { total: response.totalCompanies, active: response.activeCompanies, suspended: 0, newRegistrations: 0, previousPeriodRegistrations: 0, unknownStatus: 0 },
        users: { total: response.totalUsers, active: response.totalUsers, suspended: 0, newThisPeriod: 0, previousPeriodNew: 0 },
        subscriptions: { total: 0, active: 0, trial: 0, expired: 0 },
        modules: { available: 0, activeCompanyModules: 0, mostAdopted: [], companiesWithOverrides: 0 },
      },
      series: response.series ?? {
        companyRegistrations: [],
        userRegistrations: [],
        subscriptionsByStatus: [],
        moduleAdoption: [],
        companiesByCountry: [],
      },
      alerts: response.alerts ?? [],
      generatedAt: response.generatedAt ?? new Date().toISOString(),
    };
  },

  async listAuditLogs(params?: { page?: number; limit?: number; action?: string; entity?: string; userId?: string }): Promise<PlatformAuditEntry[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listAuditLogs.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async getCompanyDetail(companyId: string): Promise<CompanyDetail> {
    const response = await store
      .dispatch(
        platformApi.endpoints.getCompanyDetail.initiate(companyId, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async listCompanyUsage(params?: { companyId?: string; period?: string }): Promise<CompanyUsage[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listCompanyUsage.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async listOnboardings(params?: { status?: string }): Promise<CompanyOnboarding[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listOnboardings.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async getHealth(): Promise<PlatformHealth> {
    const response = await store
      .dispatch(
        platformApi.endpoints.getPlatformHealth.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async listImpersonations(params?: { page?: number; limit?: number }): Promise<ImpersonationRecord[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listImpersonations.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async listInvoices(params?: { page?: number; limit?: number; status?: string }): Promise<PlatformInvoice[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.platformListInvoices.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  /** Paginated invoice list: the screen needs the server's total for its footer,
   *  and the typed query unwraps to a bare array. */
  async listInvoicesPage(params?: { page?: number; limit?: number; status?: string }): Promise<{ items: PlatformInvoice[]; total: number }> {
    const raw: any = await store
      .dispatch(
        platformApi.endpoints.platformInvoicesPaged.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return raw ?? { items: [], total: 0 };
  },

  async listJobs(): Promise<PlatformJob[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listJobs.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async listJobRuns(params?: { jobId?: string; limit?: number }): Promise<PlatformJobRun[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listJobRuns.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async listModules(params?: { category?: string; enabled?: boolean }): Promise<ModuleCatalogEntry[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listModules.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async sendNotification(data: { title: string; message: string; type: string; recipients: string[] }): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.sendNotification.initiate(data))
      .unwrap();
  },

  async listRoles(): Promise<RoleInfo[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listRoles.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async listUsage(params?: { companyId?: string; period?: string }): Promise<CompanyUsage[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listUsage.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async updateCompanyOverrides(companyId: string, overrides: Record<string, unknown>): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.updateCompanyOverrides.initiate({ companyId, overrides }))
      .unwrap();
  },

  async updateCompanyPlan(
    companyId: string,
    planCode: string,
    options?: { reason?: string; disableUnincluded?: boolean },
  ): Promise<PlanChangeResult> {
    const response = await store
      .dispatch(
        platformApi.endpoints.updateCompanyPlan.initiate({
          companyId,
          planCode,
          reason: options?.reason,
          disableUnincluded: options?.disableUnincluded,
        }),
      )
      .unwrap();
    return response;
  },

  async getCompanyUsage(companyId: string): Promise<CompanyUsageDetail> {
    const response = await store
      .dispatch(
        platformApi.endpoints.platformGetCompanyUsage.initiate(companyId, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createNotification(data: CreatePlatformNotificationInput): Promise<{ id: string; audience: string; deliveredTo: number }> {
    const response = await store
      .dispatch(platformApi.endpoints.createPlatformNotification.initiate(data))
      .unwrap();
    return response;
  },

  async listUsers(params?: { page?: number; limit?: number; search?: string; role?: string; status?: string }): Promise<PlatformUser[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.platformListUsers.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async listUsersPage(params?: { page?: number; limit?: number; search?: string; role?: string; status?: string }): Promise<{ items: PlatformUser[]; total: number }> {
    const raw: any = await store
      .dispatch(
        platformApi.endpoints.platformUsersPaged.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return raw ?? { items: [], total: 0 };
  },

  async updateUserRole(userId: string, role: string): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.platformUpdateUserRole.initiate({ userId, role }))
      .unwrap();
  },

  async updateUserStatus(userId: string, status: string): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.platformUpdateUserStatus.initiate({ userId, status }))
      .unwrap();
  },

  async listCompanyModules(companyId: string): Promise<CompanyModuleActivation[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listCompanyModules.initiate(companyId, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async updateCompanyModules(companyId: string, modules: Record<string, boolean>): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.updateCompanyModules.initiate({ companyId, modules }))
      .unwrap();
  },

  async listNotifications(params?: { page?: number; limit?: number; unreadOnly?: boolean }): Promise<{ items: PlatformNotification[]; unread: number }> {
    const response = await store
      .dispatch(
        platformApi.endpoints.platformListNotifications.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async listCompanies(params?: { page?: number; limit?: number; search?: string }): Promise<{ items: PlatformCompany[]; total: number }> {
    const response = await store
      .dispatch(
        platformApi.endpoints.platformListCompanies.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async changeCompanyStatus(companyId: string, status: CompanyStatus): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.changeCompanyStatus.initiate({ companyId, status }))
      .unwrap();
  },

  async createCompany(data: CreateCompanyInput): Promise<PlatformCompany> {
    const response = await store
      .dispatch(platformApi.endpoints.platformCreateCompany.initiate(data))
      .unwrap();
    return response;
  },

  async listPlans(): Promise<SubscriptionPlan[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listPlans.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createPlan(data: Partial<SubscriptionPlan>): Promise<SubscriptionPlan> {
    const response = await store
      .dispatch(platformApi.endpoints.createPlan.initiate(data))
      .unwrap();
    return response;
  },

  async updatePlan(id: string, data: Partial<SubscriptionPlan>): Promise<SubscriptionPlan> {
    const response = await store
      .dispatch(platformApi.endpoints.updatePlan.initiate({ id, data }))
      .unwrap();
    return response;
  },

  async deletePlan(id: string): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.deletePlan.initiate(id))
      .unwrap();
  },

  async addPlanEntitlement(planId: string, moduleKey: string): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.addPlanEntitlement.initiate({ planId, moduleKey }))
      .unwrap();
  },

  async removePlanEntitlement(planId: string, moduleKey: string): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.removePlanEntitlement.initiate({ planId, moduleKey }))
      .unwrap();
  },

  async listOverrides(params?: { page?: number; limit?: number }): Promise<{ items: PlatformOverride[]; total: number }> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listOverrides.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createOverride(data: { companyId: string; moduleKey: string; overrideType: OverrideType; reason?: string }): Promise<PlatformOverride> {
    const response = await store
      .dispatch(platformApi.endpoints.createOverride.initiate(data))
      .unwrap();
    return response;
  },

  async enableCompanyModule(companyId: string, moduleKey: string): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.enableCompanyModule.initiate({ companyId, moduleKey }))
      .unwrap();
  },

  async disableCompanyModule(companyId: string, moduleKey: string): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.disableCompanyModule.initiate({ companyId, moduleKey }))
      .unwrap();
  },

  async getOnboarding(limit?: number): Promise<CompanyOnboarding[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.getOnboarding.initiate({ limit }, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async markNotificationRead(id: string): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.markNotificationRead.initiate(id))
      .unwrap();
  },

  async markAllNotificationsRead(): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.markAllNotificationsRead.initiate(undefined))
      .unwrap();
  },

  async createModule(data: Partial<ModuleCatalogEntry>): Promise<ModuleCatalogEntry> {
    const response = await store
      .dispatch(platformApi.endpoints.createModule.initiate(data))
      .unwrap();
    return response;
  },

  async updateModule(id: string, data: Partial<ModuleCatalogEntry>): Promise<ModuleCatalogEntry> {
    const response = await store
      .dispatch(platformApi.endpoints.updateModule.initiate({ id, data }))
      .unwrap();
    return response;
  },

  async deleteModule(id: string): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.deleteModule.initiate(id))
      .unwrap();
  },

  async getCompany(companyId: string): Promise<CompanyDetail> {
    const response = await store
      .dispatch(
        platformApi.endpoints.platformGetCompany.initiate(companyId, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async getUsage(params: { companyId: string; period?: string }): Promise<CompanyUsage> {
    const response = await store
      .dispatch(
        platformApi.endpoints.getUsage.initiate(params, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async listAudit(params?: { page?: number; limit?: number; action?: string; entity?: string; userId?: string }): Promise<PlatformAuditEntry[]> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listAudit.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async startImpersonation(data: { targetUserId: string; companyId: string; reason: string }): Promise<ImpersonationRecord> {
    const response = await store
      .dispatch(platformApi.endpoints.startImpersonation.initiate(data))
      .unwrap();
    return response;
  },

  async stopImpersonation(id: string): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.stopImpersonation.initiate(id))
      .unwrap();
  },

  async runJob(jobId: string): Promise<PlatformJobRun> {
    const response = await store
      .dispatch(platformApi.endpoints.runJob.initiate(jobId))
      .unwrap();
    return response;
  },

  async setJobEnabled(jobId: string, enabled: boolean): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.setJobEnabled.initiate({ jobId, enabled }))
      .unwrap();
  },

  async listSessions(params?: { page?: number; limit?: number; userId?: string; companyId?: string }): Promise<{ items: PlatformSession[]; total: number }> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listSessions.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async revokeSession(id: string): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.revokeSession.initiate(id))
      .unwrap();
  },

  async listStaff(params?: { page?: number; limit?: number; role?: string; search?: string }): Promise<{ items: PlatformStaff[]; total: number }> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listStaff.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async changeStaffRole(id: string, role: string): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.changeStaffRole.initiate({ id, role }))
      .unwrap();
  },

  async changeStaffStatus(id: string, isPlatformAdmin: boolean): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.changeStaffStatus.initiate({ id, isPlatformAdmin }))
      .unwrap();
  },

  async listSubscriptions(params?: { page?: number; limit?: number }): Promise<{ items: Subscription[]; total: number }> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listSubscriptions.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async changeSubscription(companyId: string, data: { status?: string; planId?: string; billingInterval?: string; reason?: string }): Promise<void> {
    await store
      .dispatch(platformApi.endpoints.changeSubscription.initiate({ companyId, ...data }))
      .unwrap();
  },

  async listTrials(params?: { page?: number; limit?: number; status?: string }): Promise<{ items: TrialRecord[]; total: number }> {
    const response = await store
      .dispatch(
        platformApi.endpoints.listTrials.initiate(params ?? {}, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },
};
