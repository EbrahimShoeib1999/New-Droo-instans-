import type { PortalId } from "@/lib/portal-permissions";
import type { Permission } from "./index";

export type TasksSubRole = "admin" | "manager" | "member" | "viewer";
export type CrmSubRole = "admin" | "manager" | "sales" | "viewer";
export type PeopleSubRole = "admin" | "manager" | "hr" | "employee";
export type BillingSubRole = "admin" | "manager" | "accountant";

export type PortalSubRole = TasksSubRole | CrmSubRole | PeopleSubRole | BillingSubRole;

export interface PortalSubRoles {
  tasks?: TasksSubRole;
  crm?: CrmSubRole;
  people?: PeopleSubRole;
  billing?: BillingSubRole;
}

const TASKS_SUB_ROLE_PERMISSIONS: Record<TasksSubRole, readonly Permission[]> = {
  admin: [
    "tasks.view",
    "tasks.create",
    "tasks.edit",
    "tasks.delete",
    "tasks.approve",
  ],
  manager: ["tasks.view", "tasks.create", "tasks.edit", "tasks.approve"],
  member: ["tasks.view", "tasks.create", "tasks.edit"],
  viewer: ["tasks.view"],
};

const CRM_SUB_ROLE_PERMISSIONS: Record<CrmSubRole, readonly Permission[]> = {
  admin: [
    "crm.view",
    "crm.manage_leads",
    "crm.manage_contacts",
    "crm.manage_deals",
    "crm.manage_tasks",
    "crm.manage_contracts",
    "crm.delete",
  ],
  manager: [
    "crm.view",
    "crm.manage_leads",
    "crm.manage_contacts",
    "crm.manage_deals",
    "crm.manage_tasks",
    "crm.manage_contracts",
  ],
  sales: ["crm.view", "crm.manage_leads", "crm.manage_tasks"],
  viewer: ["crm.view"],
};

const PEOPLE_SUB_ROLE_PERMISSIONS: Record<PeopleSubRole, readonly Permission[]> = {
  admin: [
    "people.view",
    "people.manage_employees",
    "people.approve_leave",
    "people.view_performance",
    "people.view_all_reports",
    "people.view_schedules",
    "people.manage_schedules",
    "people.view_all_attendance",
    "people.correct_attendance",
    "people.view_lateness",
    "people.evaluate_lateness",
    "people.manage_lateness_policies",
    "people.decide_deductions",
    "people.post_deductions",
    "people.reverse_deductions",
  ],
  manager: [
    "people.view",
    "people.manage_employees",
    "people.approve_leave",
    "people.view_performance",
    "people.view_all_reports",
    "people.view_schedules",
    "people.manage_schedules",
    "people.view_all_attendance",
    "people.correct_attendance",
    "people.view_lateness",
    "people.evaluate_lateness",
    "people.decide_deductions",
  ],
  hr: [
    "people.view",
    "people.manage_employees",
    "people.approve_leave",
    "people.view_all_reports",
    "people.view_schedules",
    "people.manage_schedules",
    "people.view_all_attendance",
    "people.correct_attendance",
    "people.view_lateness",
    "people.evaluate_lateness",
    "people.manage_lateness_policies",
  ],
  employee: ["people.view"],
};

const BILLING_SUB_ROLE_PERMISSIONS: Record<BillingSubRole, readonly Permission[]> = {
  admin: [
    "portals.billing",
    "finance.invoices.view",
    "finance.invoices.manage",
    "finance.bills.view",
    "finance.bills.manage",
    "finance.payments.view",
    "finance.payments.manage",
    "finance.journals.view",
    "finance.journals.manage",
    "finance.journals.post",
    "finance.journals.reverse",
    "finance.accounts.view",
    "finance.accounts.manage",
    "finance.reports.view",
    "finance.reports.export",
    "finance.settings.view",
    "finance.settings.manage",
    "finance.tax.view",
    "finance.tax.manage",
    "finance.cost_centers.view",
    "finance.cost_centers.manage",
    "finance.bank.view",
    "finance.bank.manage",
    "finance.bank.reconcile",
    "finance.assets.view",
    "finance.assets.manage",
    "finance.depreciation.run",
    "finance.zakat.view",
    "finance.zakat.manage",
    "finance.fiscal_periods.view",
    "finance.fiscal_periods.manage",
    "finance.sequences.view",
    "finance.sequences.manage",
    "finance.credit-notes.view",
    "finance.credit-notes.manage",
    "finance.vouchers.view",
    "finance.vouchers.manage",
    "finance.products.view",
    "finance.products.manage",
  ],
  manager: [
    "portals.billing",
    "finance.invoices.view",
    "finance.invoices.manage",
    "finance.bills.view",
    "finance.bills.manage",
    "finance.payments.view",
    "finance.payments.manage",
    "finance.journals.view",
    "finance.journals.manage",
    "finance.accounts.view",
    "finance.reports.view",
    "finance.tax.view",
    "finance.cost_centers.view",
    "finance.bank.view",
    "finance.assets.view",
    "finance.zakat.view",
    "finance.credit-notes.view",
    "finance.credit-notes.manage",
    "finance.vouchers.view",
    "finance.vouchers.manage",
    "finance.products.view",
    "finance.settings.view",
  ],
  accountant: [
    "portals.billing",
    "finance.invoices.view",
    "finance.invoices.manage",
    "finance.bills.view",
    "finance.bills.manage",
    "finance.payments.view",
    "finance.payments.manage",
    "finance.journals.view",
    "finance.journals.manage",
    "finance.journals.post",
    "finance.accounts.view",
    "finance.accounts.manage",
    "finance.reports.view",
    "finance.reports.export",
    "finance.settings.view",
    "finance.tax.view",
    "finance.cost_centers.view",
    "finance.cost_centers.manage",
    "finance.bank.view",
    "finance.bank.reconcile",
    "finance.assets.view",
    "finance.depreciation.run",
    "finance.zakat.view",
    "finance.zakat.manage",
    "finance.fiscal_periods.view",
    "finance.sequences.view",
    "finance.credit-notes.view",
    "finance.credit-notes.manage",
    "finance.vouchers.view",
    "finance.vouchers.manage",
    "finance.products.view",
  ],
};

export const PORTAL_SUB_ROLE_OPTIONS: Record<PortalId, readonly PortalSubRole[]> = {
  tasks: ["admin", "manager", "member", "viewer"],
  crm: ["admin", "manager", "sales", "viewer"],
  people: ["admin", "manager", "hr", "employee"],
  billing: ["admin", "manager", "accountant"],
  chat: [],
  projects: [],
  facilities: [],
  agency: [],
  real_estate: [],
  // School has no sub-roles: access is a flat admin/manager grant because the
  // `sch_*` domain is least-privilege in the security rules.
  school: [],
  custom_modules: [],
};

const DEFAULT_SUB_ROLES_BY_GLOBAL: Partial<
  Record<import("@/features/auth/types/auth.types").UserRole, PortalSubRoles>
> = {
  platform_admin: { tasks: "admin", crm: "admin", people: "admin", billing: "admin" },
  super_admin: { tasks: "admin", crm: "admin", people: "admin", billing: "admin" },
  admin: { tasks: "admin", crm: "admin", people: "admin", billing: "admin" },
  manager: { tasks: "manager", crm: "manager", people: "manager", billing: "manager" },
  global_hr_manager: { tasks: "member", crm: "viewer", people: "admin" },
  employee: { tasks: "member", crm: "sales", people: "employee" },
  viewer: { crm: "viewer" },
};

export function getSubRolePermissions(
  portal: PortalId,
  subRole: PortalSubRole
): readonly Permission[] {
  switch (portal) {
    case "tasks":
      return TASKS_SUB_ROLE_PERMISSIONS[subRole as TasksSubRole] ?? [];
    case "crm":
      return CRM_SUB_ROLE_PERMISSIONS[subRole as CrmSubRole] ?? [];
    case "people":
      return PEOPLE_SUB_ROLE_PERMISSIONS[subRole as PeopleSubRole] ?? [];
    case "billing":
      return BILLING_SUB_ROLE_PERMISSIONS[subRole as BillingSubRole] ?? [];
    case "chat":
      return [];
    default:
      return [];
  }
}

export function getDefaultSubRole(
  portal: PortalId,
  globalRole: import("@/features/auth/types/auth.types").UserRole
): PortalSubRole | undefined {
  if (portal === "chat" || portal === "projects" || portal === "facilities" || portal === "agency" || portal === "real_estate" || portal === "school" || portal === "custom_modules") return undefined;
  return DEFAULT_SUB_ROLES_BY_GLOBAL[globalRole]?.[portal];
}

export function resolvePortalSubRole(
  portal: PortalId,
  globalRole: import("@/features/auth/types/auth.types").UserRole,
  portalSubRoles?: PortalSubRoles | null
): PortalSubRole | undefined {
  if (portal === "chat" || portal === "projects" || portal === "facilities" || portal === "agency" || portal === "real_estate" || portal === "school" || portal === "custom_modules") return undefined;
  return portalSubRoles?.[portal] ?? getDefaultSubRole(portal, globalRole);
}

export function permissionPortal(permission: Permission): PortalId | null {
  if (permission.startsWith("tasks.")) return "tasks";
  if (permission.startsWith("crm.")) return "crm";
  if (permission.startsWith("people.")) return "people";
  if (permission.startsWith("portals.billing")) return "billing";
  if (permission.startsWith("portals.chat")) return "chat";
  if (permission.startsWith("projects.") || permission.startsWith("portals.projects")) return "projects";
  if (permission.startsWith("custom_modules.")) return "custom_modules";
  if (permission.startsWith("portals.custom_modules")) return "custom_modules";
  return null;
}

export function parsePortalSubRoles(raw: unknown): PortalSubRoles | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const data = raw as Record<string, unknown>;
  const result: PortalSubRoles = {};

  if (
    typeof data.tasks === "string" &&
    PORTAL_SUB_ROLE_OPTIONS.tasks.includes(data.tasks as TasksSubRole)
  ) {
    result.tasks = data.tasks as TasksSubRole;
  }
  if (
    typeof data.crm === "string" &&
    PORTAL_SUB_ROLE_OPTIONS.crm.includes(data.crm as CrmSubRole)
  ) {
    result.crm = data.crm as CrmSubRole;
  }
  if (
    typeof data.people === "string" &&
    PORTAL_SUB_ROLE_OPTIONS.people.includes(data.people as PeopleSubRole)
  ) {
    result.people = data.people as PeopleSubRole;
  }
  if (
    typeof data.billing === "string" &&
    PORTAL_SUB_ROLE_OPTIONS.billing.includes(data.billing as BillingSubRole)
  ) {
    result.billing = data.billing as BillingSubRole;
  }

  return Object.keys(result).length ? result : undefined;
}
