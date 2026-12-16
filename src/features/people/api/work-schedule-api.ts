import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";
import type {
  ScheduleTemplate,
  CreateScheduleTemplateDTO,
  ScheduleAssignment,
  CreateScheduleAssignmentDTO,
  LatenessPolicy,
  CreateLatenessPolicyDTO,
  DeductionCase,
  DeductionCaseStatus,
} from "../types/work-schedule.types";

export const workScheduleApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listScheduleTemplates: builder.query<ScheduleTemplate[], void>({
      query: () => ({ url: "/hr/schedule-templates" }),
      transformResponse: (response: ApiResponse<ScheduleTemplate[]>) =>
        response.data ?? [],
      providesTags: ["ScheduleTemplate"],
    }),
    getScheduleTemplate: builder.query<ScheduleTemplate, string>({
      query: (id) => ({ url: `/hr/schedule-templates/${id}` }),
      transformResponse: (response: ApiResponse<ScheduleTemplate>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "ScheduleTemplate", id }],
    }),
    createScheduleTemplate: builder.mutation<
      ScheduleTemplate,
      CreateScheduleTemplateDTO
    >({
      query: (data) => ({
        url: "/hr/schedule-templates",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<ScheduleTemplate>) => response.data,
      invalidatesTags: ["ScheduleTemplate"],
    }),
    updateScheduleTemplate: builder.mutation<
      ScheduleTemplate,
      { id: string; data: Partial<ScheduleTemplate> }
    >({
      query: ({ id, data }) => ({
        url: `/hr/schedule-templates/${id}`,
        method: "PUT",
        data,
      }),
      transformResponse: (response: ApiResponse<ScheduleTemplate>) => response.data,
      invalidatesTags: ["ScheduleTemplate"],
    }),
    listScheduleAssignments: builder.query<ScheduleAssignment[], void>({
      query: () => ({ url: "/hr/schedule-assignments" }),
      transformResponse: (response: ApiResponse<ScheduleAssignment[]>) =>
        response.data ?? [],
      providesTags: ["ScheduleAssignment"],
    }),
    getScheduleAssignment: builder.query<ScheduleAssignment, string>({
      query: (id) => ({ url: `/hr/schedule-assignments/${id}` }),
      transformResponse: (response: ApiResponse<ScheduleAssignment>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "ScheduleAssignment", id }],
    }),
    createScheduleAssignment: builder.mutation<
      ScheduleAssignment,
      CreateScheduleAssignmentDTO
    >({
      query: (data) => ({
        url: "/hr/schedule-assignments",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<ScheduleAssignment>) => response.data,
      invalidatesTags: ["ScheduleAssignment"],
    }),
    updateScheduleAssignment: builder.mutation<
      ScheduleAssignment,
      { id: string; data: Partial<ScheduleAssignment> }
    >({
      query: ({ id, data }) => ({
        url: `/hr/schedule-assignments/${id}`,
        method: "PUT",
        data,
      }),
      transformResponse: (response: ApiResponse<ScheduleAssignment>) => response.data,
      invalidatesTags: ["ScheduleAssignment"],
    }),
    listLatenessPolicies: builder.query<LatenessPolicy[], void>({
      query: () => ({ url: "/hr/lateness-policies" }),
      transformResponse: (response: ApiResponse<LatenessPolicy[]>) =>
        response.data ?? [],
      providesTags: ["LatenessPolicy"],
    }),
    getLatenessPolicy: builder.query<LatenessPolicy, string>({
      query: (id) => ({ url: `/hr/lateness-policies/${id}` }),
      transformResponse: (response: ApiResponse<LatenessPolicy>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "LatenessPolicy", id }],
    }),
    createLatenessPolicy: builder.mutation<
      LatenessPolicy,
      CreateLatenessPolicyDTO
    >({
      query: (data) => ({
        url: "/hr/lateness-policies",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<LatenessPolicy>) => response.data,
      invalidatesTags: ["LatenessPolicy"],
    }),
    updateLatenessPolicy: builder.mutation<
      LatenessPolicy,
      { id: string; data: Partial<LatenessPolicy> }
    >({
      query: ({ id, data }) => ({
        url: `/hr/lateness-policies/${id}`,
        method: "PUT",
        data,
      }),
      transformResponse: (response: ApiResponse<LatenessPolicy>) => response.data,
      invalidatesTags: ["LatenessPolicy"],
    }),
    listDeductionCases: builder.query<DeductionCase[], void>({
      query: () => ({ url: "/hr/deduction-cases" }),
      transformResponse: (response: ApiResponse<DeductionCase[]>) =>
        response.data ?? [],
      providesTags: ["DeductionCase"],
    }),
    getDeductionCase: builder.query<DeductionCase, string>({
      query: (id) => ({ url: `/hr/deduction-cases/${id}` }),
      transformResponse: (response: ApiResponse<DeductionCase>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "DeductionCase", id }],
    }),
    updateDeductionCaseStatus: builder.mutation<
      DeductionCase,
      { id: string; status: DeductionCaseStatus; note?: string }
    >({
      query: ({ id, status, note }) => ({
        url: `/hr/deduction-cases/${id}/status`,
        method: "PATCH",
        data: { status, note },
      }),
      transformResponse: (response: ApiResponse<DeductionCase>) => response.data,
      invalidatesTags: ["DeductionCase"],
    }),
  }),
});

export const {
  useListScheduleTemplatesQuery,
  useGetScheduleTemplateQuery,
  useCreateScheduleTemplateMutation,
  useUpdateScheduleTemplateMutation,
  useListScheduleAssignmentsQuery,
  useGetScheduleAssignmentQuery,
  useCreateScheduleAssignmentMutation,
  useUpdateScheduleAssignmentMutation,
  useListLatenessPoliciesQuery,
  useGetLatenessPolicyQuery,
  useCreateLatenessPolicyMutation,
  useUpdateLatenessPolicyMutation,
  useListDeductionCasesQuery,
  useGetDeductionCaseQuery,
  useUpdateDeductionCaseStatusMutation,
} = workScheduleApi;

export const WorkScheduleService = {
  async listTemplates(_companyId: string): Promise<ScheduleTemplate[]> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.listScheduleTemplates.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response.data;
  },

  async getTemplate(
    _companyId: string,
    id: string,
  ): Promise<ScheduleTemplate> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.getScheduleTemplate.initiate(id, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response.data;
  },

  async createTemplate(
    _companyId: string,
    data: CreateScheduleTemplateDTO,
  ): Promise<ScheduleTemplate> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.createScheduleTemplate.initiate(data),
      )
      .unwrap();
    return response.data;
  },

  async updateTemplate(
    _companyId: string,
    id: string,
    data: Partial<ScheduleTemplate>,
  ): Promise<ScheduleTemplate> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.updateScheduleTemplate.initiate({ id, data }),
      )
      .unwrap();
    return response.data;
  },

  async listAssignments(_companyId: string): Promise<ScheduleAssignment[]> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.listScheduleAssignments.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response.data;
  },

  async getAssignment(
    _companyId: string,
    id: string,
  ): Promise<ScheduleAssignment> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.getScheduleAssignment.initiate(id, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response.data;
  },

  async createAssignment(
    _companyId: string,
    data: CreateScheduleAssignmentDTO,
  ): Promise<ScheduleAssignment> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.createScheduleAssignment.initiate(data),
      )
      .unwrap();
    return response.data;
  },

  async updateAssignment(
    _companyId: string,
    id: string,
    data: Partial<ScheduleAssignment>,
  ): Promise<ScheduleAssignment> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.updateScheduleAssignment.initiate({ id, data }),
      )
      .unwrap();
    return response.data;
  },

  async listLatenessPolicies(_companyId: string): Promise<LatenessPolicy[]> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.listLatenessPolicies.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response.data;
  },

  async createLatenessPolicy(
    _companyId: string,
    data: CreateLatenessPolicyDTO,
  ): Promise<LatenessPolicy> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.createLatenessPolicy.initiate(data),
      )
      .unwrap();
    return response.data;
  },

  async updateLatenessPolicy(
    _companyId: string,
    id: string,
    data: Partial<LatenessPolicy>,
  ): Promise<LatenessPolicy> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.updateLatenessPolicy.initiate({ id, data }),
      )
      .unwrap();
    return response.data;
  },

  async listDeductionCases(_companyId: string): Promise<DeductionCase[]> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.listDeductionCases.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response.data;
  },

  async getDeductionCase(
    _companyId: string,
    id: string,
  ): Promise<DeductionCase> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.getDeductionCase.initiate(id, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response.data;
  },

  async updateDeductionCaseStatus(
    _companyId: string,
    id: string,
    status: DeductionCaseStatus,
    note?: string,
  ): Promise<DeductionCase> {
    const response = await store
      .dispatch(
        workScheduleApi.endpoints.updateDeductionCaseStatus.initiate({
          id,
          status,
          note,
        }),
      )
      .unwrap();
    return response.data;
  },
};

export { PeopleService } from "./employees-api";
export { DailyReportsService } from "./daily-reports-api";

