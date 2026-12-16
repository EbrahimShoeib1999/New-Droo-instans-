import { useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  buildEmployeeQueryArgs,
  useDeleteEmployeeMutation as useDeleteEmployeeApiMutation,
  useGetEmployeesQuery as useGetEmployeesApiQuery,
  useUpdateEmployeeMutation as useUpdateEmployeeApiMutation,
} from "../api/employees-api";
import { useListAttendanceQuery } from "../api/attendance-api";
import {
  useGetAllActiveWorkLocationsQuery,
  useCreateWorkLocationMutation as useCreateWorkLocationApiMutation,
  useUpdateWorkLocationMutation as useUpdateWorkLocationApiMutation,
  useRemoveWorkLocationMutation,
} from "../api/work-locations-api";
import { useUpdateEmployeeWorkConfigMutation } from "../api/employee-work-config-api";
import { useListLeaveRequestsQuery, useCreateLeaveRequestMutation, useUpdateLeaveRequestMutation } from "../api/leave-requests-api";
import { useListLatePoliciesQuery, useUpsertLatePolicyMutation } from "../api/attendance-late-policies-api";
import { useCompany } from "@/features/companies/context/company-context";
import { useAuth } from "@/features/auth/context/auth-context";
import type { Employee, CreateWorkLocationDTO, AttendanceLatePolicy } from "../types/people.types";
import { toast } from "sonner";
import i18n from "@/lib/i18n";

const t = (key: string) => i18n.t(key, { ns: "people" });

function mutationErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error !== "object" || error === null) return fallback;

  if ("data" in error && typeof error.data === "object" && error.data !== null) {
    const data = error.data;
    if ("message" in data && typeof data.message === "string") {
      return data.message;
    }
    if (
      "message" in data &&
      Array.isArray(data.message) &&
      data.message.every((entry) => typeof entry === "string")
    ) {
      return data.message.join(", ");
    }
  }

  if ("message" in error && typeof error.message === "string") {
    return error.message;
  }
  return fallback;
}

export function useEmployeesQuery() {
  const { companyId } = useCompany();
  const { user } = useAuth();
  const args =
    companyId && user?.id
      ? buildEmployeeQueryArgs(companyId, user)
      : { companyId: "", scope: { role: "employee" as const, userId: "" } };
  return useGetEmployeesApiQuery(args, {
    skip: !companyId || !user?.id,
  });
}

export function useLeaveRequestsQuery() {
  return useListLeaveRequestsQuery();
}

export function useSubmitLeaveRequestMutation() {
  const { companyId } = useCompany();
  const queryClient = useQueryClient();
  const [createLeaveRequest] = useCreateLeaveRequestMutation();

  return useMutation({
    mutationFn: (data: any) => createLeaveRequest(data).unwrap(),
    onSuccess: () => {
      toast.success(t("toast.leave_submitted"));
    },
    onError: (error: any) => {
      toast.error(error.message || t("toast.leave_failed"));
    }
  });
}

export function useOffboardEmployeeMutation() {
  const { companyId } = useCompany();
  const [updateEmployee, { isLoading }] = useUpdateEmployeeApiMutation();

  const mutateAsync = async ({
    employeeId,
    status,
  }: {
    employeeId: string;
    status: "terminated" | "resigned";
    reason: string;
  }) => {
    if (!companyId) {
      throw new Error("Company context is required to offboard an employee");
    }
    try {
      const result = await updateEmployee({
        companyId,
        employeeId,
        data: { status: status === "resigned" ? "terminated" : status },
      }).unwrap();
      toast.success(t("toast.offboarded"));
      return result;
    } catch (error) {
      toast.error(mutationErrorMessage(error, t("toast.offboard_failed")));
      throw error;
    }
  };

  return { mutateAsync, isPending: isLoading };
}

export function useUpdateEmployeeMutation() {
  const { companyId } = useCompany();
  const [updateEmployee, { isLoading }] = useUpdateEmployeeApiMutation();

  const update = useCallback(
    (args: { employeeId: string; data: Partial<Employee> }) => {
      if (!companyId) {
        return Promise.reject(
          new Error("Company context is required to update an employee"),
        );
      }
      return updateEmployee({
        companyId,
        employeeId: args.employeeId,
        data: args.data,
      }).unwrap();
    },
    [companyId, updateEmployee],
  );

  const mutateAsync = async (args: {
    employeeId: string;
    data: Partial<Employee>;
  }) => {
    try {
      const result = await update(args);
      toast.success(t("toast.employee_updated"));
      return result;
    } catch (error) {
      toast.error(
        mutationErrorMessage(error, t("toast.employee_update_failed")),
      );
      throw error;
    }
  };

  return {
    isPending: isLoading,
    mutateAsync,
    mutate: (
      args: { employeeId: string; data: Partial<Employee> },
      options?: { onSuccess?: () => void },
    ) => {
      void mutateAsync(args)
        .then(() => options?.onSuccess?.())
        .catch(() => undefined);
    },
  };
}

export function useDeleteEmployeeMutation() {
  const { companyId } = useCompany();
  const queryClient = useQueryClient();
  const [deleteEmployee, { isLoading }] = useDeleteEmployeeApiMutation();

  const mutateAsync = async (employeeId: string) => {
    if (!companyId) {
      const error = new Error(
        "Company context is required to delete an employee",
      );
      toast.error(error.message);
      throw error;
    }
    try {
      const result = await deleteEmployee({ companyId, employeeId }).unwrap();
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["invites"] });
      toast.success(
        i18n.language === "ar"
          ? "تم حذف الموظف بنجاح"
          : "Employee deleted successfully",
      );
      return result;
    } catch (error) {
      toast.error(
        mutationErrorMessage(
          error,
          i18n.language === "ar"
            ? "فشل حذف الموظف"
            : "Failed to delete employee",
        ),
      );
      throw error;
    }
  };

  return { mutateAsync, isPending: isLoading };
}

export function useAttendanceQuery(employeeId: string) {
  return useListAttendanceQuery({ employeeId });
}

export function useAllAttendanceQuery() {
  return useListAttendanceQuery();
}

export function useWorkLocationsQuery() {
  return useGetAllActiveWorkLocationsQuery();
}

export function useCreateWorkLocationMutation() {
  const queryClient = useQueryClient();
  const [createWorkLocation] = useCreateWorkLocationApiMutation();

  return useMutation({
    mutationFn: (data: CreateWorkLocationDTO) =>
      createWorkLocation({
        name: data.name,
        address: data.address,
        lat: data.lat,
        lng: data.lng,
        radiusMeters: data.radiusMeters,
        isActive: data.isActive,
        geofenceEnabled: data.geofenceEnabled,
        requireGps: data.requireGps,
      }).unwrap(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['people', 'work-locations'] });
      toast.success(t("attendance_settings.location_saved"));
    },
    onError: (error: { message?: string }) => {
      toast.error(error.message || t("attendance_settings.location_save_failed"));
    },
  });
}

export function useUpdateWorkLocationMutation() {
  const queryClient = useQueryClient();
  const [updateWorkLocation] = useUpdateWorkLocationApiMutation();

  return useMutation({
    mutationFn: ({
      locationId,
      data,
    }: {
      locationId: string;
      data: Partial<CreateWorkLocationDTO>;
    }) =>
      updateWorkLocation({
        id: locationId,
        input: {
          name: data.name,
          address: data.address,
          lat: data.lat,
          lng: data.lng,
          radiusMeters: data.radiusMeters,
          isActive: data.isActive,
          geofenceEnabled: data.geofenceEnabled,
          requireGps: data.requireGps,
        },
      }).unwrap(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['people', 'work-locations'] });
      toast.success(t("attendance_settings.location_saved"));
    },
    onError: (error: { message?: string }) => {
      toast.error(error.message || t("attendance_settings.location_save_failed"));
    },
  });
}

export function useDeleteWorkLocationMutation() {
  const queryClient = useQueryClient();
  const [removeWorkLocation] = useRemoveWorkLocationMutation();

  return useMutation({
    mutationFn: (locationId: string) => removeWorkLocation(locationId).unwrap(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['people', 'work-locations'] });
      toast.success(t("attendance_settings.location_deleted"));
    },
    onError: (error: { message?: string }) => {
      toast.error(error.message || t("attendance_settings.location_delete_failed"));
    },
  });
}

export function useAssignAttendanceLocationMutation() {
  const queryClient = useQueryClient();
  const [updateEmployeeWorkConfig] = useUpdateEmployeeWorkConfigMutation();

  return useMutation({
    mutationFn: ({
      employeeId,
      attendanceLocationIds,
      attendanceCheckMode,
    }: {
      employeeId: string;
      attendanceLocationIds: string[];
      attendanceCheckMode: Employee["attendanceCheckMode"];
    }) =>
      updateEmployeeWorkConfig({
        employeeId,
        input: {
          workLocationIds: attendanceLocationIds,
          attendanceCheckMode: attendanceCheckMode,
        },
      }).unwrap(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['people', 'work-locations'] });
      toast.success(t("attendance_settings.assignment_saved"));
    },
    onError: (error: { message?: string }) => {
      toast.error(error.message || t("attendance_settings.assignment_failed"));
    },
  });
}

export function useAttendanceLatePolicyQuery() {
  return useListLatePoliciesQuery();
}

export function useUpdateAttendanceLatePolicyMutation() {
  const queryClient = useQueryClient();
  const [upsertLatePolicy] = useUpsertLatePolicyMutation();

  return useMutation({
    mutationFn: (patch: Partial<AttendanceLatePolicy>) =>
      upsertLatePolicy(patch).unwrap(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['people', 'attendance-settings'] });
      toast.success(t("attendance_settings.late_policy_saved"));
    },
    onError: (error: { message?: string }) => {
      toast.error(error.message || t("attendance_settings.late_policy_save_failed"));
    },
  });
}

export function useAssetsQuery() {
  return { data: [], isLoading: false, error: null };
}

export function useAnnouncementsQuery() {
  return { data: [], isLoading: false, error: null };
}

