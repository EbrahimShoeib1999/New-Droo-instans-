import type { Employee } from "../types/people.types";

export function canonicalCountryKey(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return "";
  if (
    normalized === "eg" ||
    normalized.includes("egypt") ||
    normalized.includes("cairo") ||
    normalized.includes("alexandria") ||
    normalized.includes("giza")
  ) {
    return "eg";
  }
  if (
    normalized === "sa" ||
    normalized.includes("saudi") ||
    normalized.includes("ksa") ||
    normalized.includes("riyadh") ||
    normalized.includes("jeddah") ||
    normalized.includes("dammam")
  ) {
    return "sa";
  }
  return normalized.replace(/\s+/g, " ");
}

function normalizeCountryScope(value: unknown): string[] {
  if (!value) return [];
  const values = Array.isArray(value) ? value : [value];
  return Array.from(
    new Set(
      values
        .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
        .filter(Boolean)
        .map((entry) =>
          entry.toUpperCase() === "EG" || entry.toLowerCase().includes("egypt")
            ? "EG"
            : entry.toUpperCase() === "SA" ||
                entry.toLowerCase().includes("saudi") ||
                entry.toLowerCase().includes("ksa")
              ? "SA"
              : entry,
        ),
    ),
  );
}

export function filterEmployeesByScope(
  employees: Employee[],
  scope?: {
    role?: string;
    userId?: string;
    branchId?: string;
    workLocationId?: string;
    hasCompanyWideAccess?: boolean;
    countryScope?: readonly string[] | string[] | null;
  },
): Employee[] {
  if (!scope) return employees;

  if (
    scope.role === "platform_admin" ||
    scope.role === "super_admin" ||
    scope.role === "admin"
  ) {
    return employees;
  }

  const isGlobalScope = scope.role === "global_hr_manager";
  const rawCountryScope = scope.countryScope;
  const hasExplicitCountryScope = Array.isArray(rawCountryScope)
    ? rawCountryScope.length > 0
    : Boolean(rawCountryScope);
  const allowedCountries = normalizeCountryScope(rawCountryScope).map(
    canonicalCountryKey,
  );

  if (isGlobalScope) {
    if (scope.hasCompanyWideAccess) {
      if (!hasExplicitCountryScope) return employees;
      return employees.filter((employee) => {
        const employeeCountry = canonicalCountryKey(employee.country || "");
        return employeeCountry === "" || allowedCountries.includes(employeeCountry);
      });
    }

    if (!hasExplicitCountryScope || !allowedCountries.length) return [];

    return employees.filter((employee) => {
      const employeeCountry = canonicalCountryKey(employee.country || "");
      return employeeCountry === "" || allowedCountries.includes(employeeCountry);
    });
  }

  if (scope.hasCompanyWideAccess) return employees;

  if (scope.branchId) {
    return employees.filter(
      (employee) => !employee.branchId || employee.branchId === scope.branchId,
    );
  }

  if (scope.workLocationId) {
    return employees.filter(
      (employee) =>
        !employee.workLocationId ||
        employee.workLocationId === scope.workLocationId,
    );
  }

  if (scope.userId) {
    return employees.filter(
      (employee) => !employee.managerId || employee.managerId === scope.userId,
    );
  }

  return employees;
}

