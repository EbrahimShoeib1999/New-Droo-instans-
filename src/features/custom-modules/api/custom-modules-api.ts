import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";

export interface ModuleDefinition {
  id: string;
  key: string;
  name: string;
  description?: string;
  fields: ModuleField[];
  createdAt: string;
  updatedAt: string;
}

export interface ModuleField {
  id: string;
  name: string;
  type: string;
  required: boolean;
  options?: string[];
}

export interface ModuleRecord {
  id: string;
  moduleKey: string;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export class ModuleValidationError extends Error {
  constructor(
    message: string,
    public readonly fieldErrors: Record<string, string>,
  ) {
    super(message);
    this.name = "ModuleValidationError";
  }
}

export const customModulesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Module Definitions
    listModuleDefinitions: builder.query<ModuleDefinition[], void>({
      query: () => ({ url: "/custom-modules/definitions" }),
      transformResponse: (response: ApiResponse<ModuleDefinition[]>) => response.data ?? [],
      providesTags: ["CustomModule"],
    }),
    upsertModuleDefinition: builder.mutation<ModuleDefinition, ModuleDefinition>({
      query: (data) => ({
        url: "/custom-modules/definitions",
        method: "PUT",
        data,
      }),
      transformResponse: (response: ApiResponse<ModuleDefinition>) => response.data,
      invalidatesTags: ["CustomModule"],
    }),

    // Module Records
    listModuleRecords: builder.query<ModuleRecord[], string>({
      query: (moduleKey) => ({ url: `/custom-modules/${moduleKey}/records` }),
      transformResponse: (response: ApiResponse<ModuleRecord[]>) => response.data ?? [],
      providesTags: ["CustomModule"],
    }),
    createModuleRecord: builder.mutation<ModuleRecord, { moduleKey: string; data: Record<string, unknown> }>({
      query: ({ moduleKey, data }) => ({
        url: `/custom-modules/${moduleKey}/records`,
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<ModuleRecord>) => response.data,
      invalidatesTags: ["CustomModule"],
    }),
    updateModuleRecord: builder.mutation<ModuleRecord, { moduleKey: string; id: string; data: Record<string, unknown> }>({
      query: ({ moduleKey, id, data }) => ({
        url: `/custom-modules/${moduleKey}/records/${id}`,
        method: "PATCH",
        data,
      }),
      transformResponse: (response: ApiResponse<ModuleRecord>) => response.data,
      invalidatesTags: ["CustomModule"],
    }),
  }),
});

export const {
  useListModuleDefinitionsQuery,
  useUpsertModuleDefinitionMutation,
  useListModuleRecordsQuery,
  useCreateModuleRecordMutation,
  useUpdateModuleRecordMutation,
} = customModulesApi;

export const CustomModulesService = {
  async listModuleDefinitions(_companyId: string): Promise<ModuleDefinition[]> {
    const response = await store
      .dispatch(
        customModulesApi.endpoints.listModuleDefinitions.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async upsertModuleDefinition(
    _companyId: string,
    data: ModuleDefinition,
  ): Promise<ModuleDefinition> {
    const response = await store
      .dispatch(customModulesApi.endpoints.upsertModuleDefinition.initiate(data))
      .unwrap();
    return response;
  },

  async listModuleRecords(
    _companyId: string,
    moduleKey: string,
  ): Promise<ModuleRecord[]> {
    const response = await store
      .dispatch(
        customModulesApi.endpoints.listModuleRecords.initiate(moduleKey, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createModuleRecord(
    _companyId: string,
    moduleKey: string,
    data: Record<string, unknown>,
  ): Promise<ModuleRecord> {
    const response = await store
      .dispatch(
        customModulesApi.endpoints.createModuleRecord.initiate({ moduleKey, data }),
      )
      .unwrap();
    return response;
  },

  async updateModuleRecord(
    _companyId: string,
    moduleKey: string,
    id: string,
    data: Record<string, unknown>,
  ): Promise<ModuleRecord> {
    const response = await store
      .dispatch(
        customModulesApi.endpoints.updateModuleRecord.initiate({
          moduleKey,
          id,
          data,
        }),
      )
      .unwrap();
    return response;
  },
};
