import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";
import type { User } from "@/features/auth/types/auth.types";
import type { Employee, EmployeeStatus } from "../types/people.types";
import { filterEmployeesByScope } from "../utils/employee-scope";
import { hasEffectivePermission } from "@/lib/permissions/effective-permissions";

export const EMPLOYEE_EMAIL_EXISTS = "EMPLOYEE_EMAIL_EXISTS";

export interface EmployeeEmailCheck {
  isTaken: boolean;
  hasAccount: boolean;
}

export interface CreateEmployeeInput {
  email: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
  department: string;
  permissions?: string[];
  status: EmployeeStatus;
  joiningDate: string;
  workType?: string;
  attendanceCheckMode?: Employee["attendanceCheckMode"];
  allowRemoteTimer?: boolean;
  country?: string;
  branchId?: string;
  workLocationId?: string;
  phoneNumber?: string;
  salary?: number;
  currency?: string;
}

export interface EmployeeQueryArgs {
  companyId: string;
  scope: Pick<
    User,
    | "role"
    | "branchId"
    | "workLocationId"
    | "countryScope"
    | "portalSubRoles"
    | "customPermissions"
  > & { userId: string };
}

export function buildEmployeeQueryArgs(
  companyId: string,
  user: User,
): EmployeeQueryArgs {
  return {
    companyId,
    scope: {
      role: user.role,
      userId: user.id,
      branchId: user.branchId,
      workLocationId: user.workLocationId,
      countryScope: user.countryScope,
      portalSubRoles: user.portalSubRoles,
      customPermissions: user.customPermissions,
    },
  };
}

export interface EmployeeArgs {
  companyId: string;
  employeeId: string;
}

interface EmployeeEmailCheckArgs {
  companyId: string;
  email: string;
  excludeEmployeeId?: string;
}

interface CreateEmployeeArgs {
  companyId: string;
  input: CreateEmployeeInput;
}

interface UpdateEmployeeArgs extends EmployeeArgs {
  data: Partial<Employee>;
}

interface EmployeeApiRecord extends Record<string, unknown> {
  id: string;
  userId?: string | null;
  companyId?: string | null;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
  nameAr?: string | null;
  avatarUrl?: string | null;
  jobTitle?: string | null;
  department?: string | { name?: string | null } | null;
  departmentName?: string | null;
  role?: string | null;
  status?: string | null;
  employmentStatus?: string | null;
  joiningDate?: string | Date | null;
  workMode?: string | null;
  workType?: string | null;
  phone?: string | null;
  phoneNumber?: string | null;
  address?: string | null;
  officeLocation?: string | null;
  user?: {
    id?: string;
    email?: string | null;
    name?: string | null;
    nameAr?: string | null;
    avatar?: string | null;
    avatarUrl?: string | null;
    photoURL?: string | null;
    role?: string | null;
  } | null;
  workLocation?: { id?: string; name?: string | null } | null;
}

const employeeStatuses = new Set<EmployeeStatus>([
  "active",
  "onboarding",
  "suspended",
  "terminated",
]);

function mapEmployeeStatus(status: string | null | undefined): EmployeeStatus {
  const normalized = status?.toLowerCase();
  if (!normalized || !employeeStatuses.has(normalized as EmployeeStatus)) {
    throw new Error(`Unsupported employee status from API: ${String(status)}`);
  }
  return normalized as EmployeeStatus;
}

function mapEmployee(record: EmployeeApiRecord): Employee {
  const user = record.user;
  const fullName = record.name || user?.name || "";
  const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = record.firstName?.trim() || nameParts[0] || "";
  const lastName = record.lastName?.trim() || nameParts.slice(1).join(" ");
  const joiningDate = record.joiningDate;
  if (!(typeof joiningDate === "string" || joiningDate instanceof Date)) {
    throw new Error(`Employee ${record.id} is missing a valid joining date`);
  }

  const department =
    typeof record.department === "string"
      ? record.department
      : record.department?.name || record.departmentName || "";
  const role = record.role || user?.role;
  const avatarUrl =
    record.avatarUrl ||
    user?.avatarUrl ||
    user?.avatar ||
    user?.photoURL ||
    undefined;

  return {
    ...record,
    id: record.id,
    userId: record.userId || user?.id || "",
    companyId: record.companyId || undefined,
    email: record.email || user?.email || "",
    firstName,
    lastName,
    name: fullName || undefined,
    nameAr: record.nameAr || user?.nameAr || undefined,
    avatarUrl,
    jobTitle: record.jobTitle || "",
    department,
    role: role?.toLowerCase() as Employee["role"],
    status: mapEmployeeStatus(record.employmentStatus || record.status),
    joiningDate,
    workMode: record.workMode?.toLowerCase() || undefined,
    workType: record.workType || undefined,
    phoneNumber: record.phoneNumber || record.phone || undefined,
    officeLocation:
      record.officeLocation || record.workLocation?.name || undefined,
  } as Employee;
}

function getEmployeeScope(scope: EmployeeQueryArgs["scope"]) {
  const canViewAll =
    scope.role === "platform_admin" ||
    scope.role === "admin" ||
    scope.role === "super_admin" ||
    scope.role === "global_hr_manager" ||
    hasEffectivePermission(
      {
        role: scope.role,
        portalSubRoles: scope.portalSubRoles,
        customPermissions: scope.customPermissions,
      },
      "people.view_all_reports",
    );

  return {
    role: scope.role,
    userId: scope.userId,
    branchId: scope.branchId,
    workLocationId: scope.workLocationId,
    countryScope: scope.countryScope,
    hasCompanyWideAccess: Boolean(canViewAll),
  };
}

function toApiEmployeeStatus(status: EmployeeStatus): string {
  return status.toUpperCase();
}

function toCreateEmployeeBody(companyId: string, input: CreateEmployeeInput) {
  const { status, workType, phoneNumber, ...employee } = input;
  return {
    ...employee,
    companyId,
    employmentStatus: toApiEmployeeStatus(status),
    workType,
    workMode: workType?.toUpperCase(),
    phone: phoneNumber,
  };
}

function toUpdateEmployeeBody(data: Partial<Employee>) {
  const { status, phoneNumber, workMode, ...employee } = data;
  const normalizedWorkMode = workMode?.toLowerCase();
  const apiWorkMode =
    normalizedWorkMode === "field" ? "REMOTE" : normalizedWorkMode?.toUpperCase();
  return {
    ...employee,
    ...(status !== undefined && {
      employmentStatus: toApiEmployeeStatus(status),
    }),
    ...(phoneNumber !== undefined && { phone: phoneNumber }),
    ...(apiWorkMode !== undefined && { workMode: apiWorkMode }),
    ...(normalizedWorkMode === "field" && { workType: "field" }),
  };
}

export const employeesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getEmployees: builder.query<ApiResponse<Employee[]>, EmployeeQueryArgs>({
      query: () => ({ url: "/hr/employees" }),
      transformResponse: (
        response: ApiResponse<EmployeeApiRecord[]>,
        _meta,
        { scope },
      ) => {
        const employees = response.data.map(mapEmployee);
        return {
          ...response,
          data: filterEmployeesByScope(employees, getEmployeeScope(scope)),
        };
      },
      providesTags: (result, _error, { companyId }) => [
        { type: "Employee", id: `${companyId}:LIST` },
        ...(result?.data.map(({ id }) => ({
          type: "Employee" as const,
          id: `${companyId}:${id}`,
        })) ?? []),
      ],
    }),
    getEmployee: builder.query<ApiResponse<Employee>, EmployeeArgs>({
      query: ({ employeeId }) => ({
        url: `/hr/employees/${encodeURIComponent(employeeId)}`,
      }),
      transformResponse: (response: ApiResponse<EmployeeApiRecord>) => ({
        ...response,
        data: mapEmployee(response.data),
      }),
      providesTags: (_result, _error, { companyId, employeeId }) => [
        { type: "Employee", id: `${companyId}:${employeeId}` },
      ],
    }),
    checkEmployeeEmail: builder.query<
      ApiResponse<EmployeeEmailCheck>,
      EmployeeEmailCheckArgs
    >({
      query: ({ companyId, email, excludeEmployeeId }) => ({
        url: "/hr/employees/check-email",
        params: { companyId, email, excludeEmployeeId },
      }),
    }),
    createEmployee: builder.mutation<
      ApiResponse<Employee>,
      CreateEmployeeArgs
    >({
      query: ({ companyId, input }) => ({
        url: "/hr/employees",
        method: "POST",
        data: toCreateEmployeeBody(companyId, input),
      }),
      transformResponse: (response: ApiResponse<EmployeeApiRecord>) => ({
        ...response,
        data: mapEmployee(response.data),
      }),
      invalidatesTags: (_result, _error, { companyId }) => [
        { type: "Employee", id: `${companyId}:LIST` },
      ],
    }),
    updateEmployee: builder.mutation<
      ApiResponse<Employee>,
      UpdateEmployeeArgs
    >({
      query: ({ employeeId, data }) => ({
        url: `/hr/employees/${encodeURIComponent(employeeId)}`,
        method: "PUT",
        data: toUpdateEmployeeBody(data),
      }),
      transformResponse: (response: ApiResponse<EmployeeApiRecord>) => ({
        ...response,
        data: mapEmployee(response.data),
      }),
      invalidatesTags: (_result, _error, { companyId, employeeId }) => [
        { type: "Employee", id: `${companyId}:LIST` },
        { type: "Employee", id: `${companyId}:${employeeId}` },
      ],
    }),
    deleteEmployee: builder.mutation<
      ApiResponse<{ removed: boolean }>,
      EmployeeArgs
    >({
      query: ({ employeeId }) => ({
        url: `/hr/employees/${encodeURIComponent(employeeId)}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, { companyId, employeeId }) => [
        { type: "Employee", id: `${companyId}:LIST` },
        { type: "Employee", id: `${companyId}:${employeeId}` },
      ],
    }),
  }),
});

export const {
  useGetEmployeesQuery,
  useGetEmployeeQuery,
  useLazyCheckEmployeeEmailQuery,
  useCreateEmployeeMutation,
  useUpdateEmployeeMutation,
  useDeleteEmployeeMutation,
} = employeesApi;

function apiErrorStatus(error: unknown): number | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number"
  ) {
    return error.status;
  }
  return undefined;
}

export async function fetchEmployee(
  companyId: string,
  employeeId: string,
): Promise<Employee> {
  const response = await store
    .dispatch(
      employeesApi.endpoints.getEmployee.initiate(
        { companyId, employeeId },
        { forceRefetch: true, subscribe: false },
      ),
    )
    .unwrap();
  return response.data;
}

export async function findEmployee(
  companyId: string,
  employeeId: string,
): Promise<Employee | undefined> {
  try {
    return await fetchEmployee(companyId, employeeId);
  } catch (error) {
    if (apiErrorStatus(error) === 404) return undefined;
    throw error;
  }
}

export const PeopleService = {
  async getEmployees(
    _companyId: string,
    scope: { role: string; userId: string; branchId?: string | null; workLocationId?: string | null; countryScope?: string | null; portalSubRoles?: string[]; customPermissions?: string[] },
  ): Promise<Employee[]> {
    const response = await store
      .dispatch(
        employeesApi.endpoints.getEmployees.initiate(
          { companyId: _companyId, scope },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
    return response.data;
  },

  async getEmployee(
    _companyId: string,
    employeeId: string,
  ): Promise<Employee | undefined> {
    return findEmployee(_companyId, employeeId);
  },

  async createEmployee(
    _companyId: string,
    input: {
      email: string;
      firstName: string;
      lastName: string;
      jobTitle: string;
      department: string;
      permissions?: string[];
      status: EmployeeStatus;
      joiningDate: string;
      workType?: string;
      attendanceCheckMode?: Employee["attendanceCheckMode"];
      allowRemoteTimer?: boolean;
      country?: string;
      branchId?: string;
      workLocationId?: string;
      phoneNumber?: string;
      salary?: number;
      currency?: string;
    },
  ): Promise<Employee> {
    const response = await store
      .dispatch(
        employeesApi.endpoints.createEmployee.initiate(
          { companyId: _companyId, input },
        ),
      )
      .unwrap();
    return response.data;
  },

  async updateEmployee(
    _companyId: string,
    employeeId: string,
    data: Partial<Employee>,
  ): Promise<Employee> {
    const response = await store
      .dispatch(
        employeesApi.endpoints.updateEmployee.initiate(
          { companyId: _companyId, employeeId, data },
        ),
      )
      .unwrap();
    return response.data;
  },

  async deleteEmployee(
    _companyId: string,
    employeeId: string,
  ): Promise<void> {
    await store
      .dispatch(
        employeesApi.endpoints.deleteEmployee.initiate(
          { companyId: _companyId, employeeId },
        ),
      )
      .unwrap();
  },

  async offboardEmployee(
    _companyId: string,
    employeeId: string,
  ): Promise<void> {
    await PeopleService.updateEmployee(_companyId, employeeId, {
      status: "terminated",
    });
  },

  async checkEmployeeEmail(
    _companyId: string,
    email: string,
    excludeEmployeeId?: string,
  ): Promise<{ isTaken: boolean; hasAccount: boolean }> {
    const response = await store
      .dispatch(
        employeesApi.endpoints.checkEmployeeEmail.initiate(
          { companyId: _companyId, email, excludeEmployeeId },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap();
    return response.data;
  },
};

