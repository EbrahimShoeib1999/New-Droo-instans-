import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";
import type { WorkLocation } from "../types/people.types";

export interface WorkLocationListResult {
  records: WorkLocation[];
  total: number;
  limit: number;
  offset: number;
}

export interface WorkLocationInput {
  name: string;
  address?: string;
  lat: number;
  lng: number;
  radiusMeters?: number;
  isActive?: boolean;
  geofenceEnabled?: boolean;
  requireGps?: boolean;
}

export interface AssignedEmployee {
  employeeId: string;
  employee: {
    id: string;
    userId: string;
    email: string;
    name: string | null;
  };
}

export const workLocationsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // List work locations
    listWorkLocations: builder.query<
      WorkLocationListResult,
      { search?: string; isActive?: boolean; limit?: number; offset?: number } | void
    >({
      query: (params) => ({
        url: "/hr/work-locations",
        params: typeof params === "object" ? params : undefined,
      }),
      transformResponse: (response: ApiResponse<WorkLocationListResult>) => response.data,
      providesTags: ["WorkLocation"],
    }),

    // Get all active work locations
    getAllActiveWorkLocations: builder.query<WorkLocation[], void>({
      query: () => ({
        url: "/hr/work-locations",
        params: { isActive: true, limit: 200 },
      }),
      transformResponse: (response: ApiResponse<WorkLocationListResult>) => response.data.records,
      providesTags: ["WorkLocation"],
    }),

    // Get work location by ID
    getWorkLocation: builder.query<WorkLocation, string>({
      query: (id) => ({ url: `/hr/work-locations/${id}` }),
      transformResponse: (response: ApiResponse<WorkLocation>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "WorkLocation", id }],
    }),

    // Create work location
    createWorkLocation: builder.mutation<WorkLocation, WorkLocationInput>({
      query: (input) => ({
        url: "/hr/work-locations",
        method: "POST",
        data: input,
      }),
      transformResponse: (response: ApiResponse<WorkLocation>) => response.data,
      invalidatesTags: ["WorkLocation"],
    }),

    // Update work location
    updateWorkLocation: builder.mutation<WorkLocation, { id: string; input: Partial<WorkLocationInput> }>({
      query: ({ id, input }) => ({
        url: `/hr/work-locations/${id}`,
        method: "PUT",
        data: input,
      }),
      transformResponse: (response: ApiResponse<WorkLocation>) => response.data,
      invalidatesTags: (_result, _error, { id }) => [{ type: "WorkLocation", id }],
    }),

    // Remove work location
    removeWorkLocation: builder.mutation<void, string>({
      query: (id) => ({
        url: `/hr/work-locations/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["WorkLocation"],
    }),

    // List employees assigned to a work location
    listWorkLocationEmployees: builder.query<AssignedEmployee[], string>({
      query: (id) => ({ url: `/hr/work-locations/${id}/employees` }),
      transformResponse: (response: ApiResponse<AssignedEmployee[]>) => response.data ?? [],
      providesTags: (_result, _error, id) => [{ type: "WorkLocation", id }],
    }),

    // Assign employee to work location
    assignEmployeeToWorkLocation: builder.mutation<void, { id: string; employeeId: string }>({
      query: ({ id, employeeId }) => ({
        url: `/hr/work-locations/${id}/employees/${employeeId}`,
        method: "POST",
      }),
      invalidatesTags: ["WorkLocation"],
    }),

    // Unassign employee from work location
    unassignEmployeeFromWorkLocation: builder.mutation<void, { id: string; employeeId: string }>({
      query: ({ id, employeeId }) => ({
        url: `/hr/work-locations/${id}/employees/${employeeId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["WorkLocation"],
    }),
  }),
});

export const {
  useListWorkLocationsQuery,
  useGetAllActiveWorkLocationsQuery,
  useGetWorkLocationQuery,
  useCreateWorkLocationMutation,
  useUpdateWorkLocationMutation,
  useRemoveWorkLocationMutation,
  useListWorkLocationEmployeesQuery,
  useAssignEmployeeToWorkLocationMutation,
  useUnassignEmployeeFromWorkLocationMutation,
} = workLocationsApi;

