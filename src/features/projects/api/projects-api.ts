import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";
import type { Project, ProjectMilestone } from "../types/projects.types";

export interface CreateProjectInput {
  name: string;
  description?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  budget?: number;
  clientName?: string;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  budget?: number;
  clientName?: string;
}

export interface AddMemberInput {
  userId: string;
  role?: string;
}

export interface AddMilestoneInput {
  name: string;
  description?: string;
  dueDate?: string;
  status?: string;
}

export const projectsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // List projects
    listProjects: builder.query<ApiResponse<Project[]>, void>({
      query: () => ({ url: "/projects" }),
      transformResponse: (response: ApiResponse<Project[]>) => response,
      providesTags: ["Project"],
    }),

    // Get project by ID
    getProject: builder.query<ApiResponse<Project>, string>({
      query: (id) => ({ url: `/projects/${id}` }),
      transformResponse: (response: ApiResponse<Project>) => response,
      providesTags: (_result, _error, id) => [{ type: "Project", id }],
    }),

    // Create project
    createProject: builder.mutation<ApiResponse<Project>, CreateProjectInput>({
      query: (input) => ({
        url: "/projects",
        method: "POST",
        data: input,
      }),
      transformResponse: (response: ApiResponse<Project>) => response,
      invalidatesTags: ["Project"],
    }),

    // Update project
    updateProject: builder.mutation<
      ApiResponse<Project>,
      { id: string; input: UpdateProjectInput }
    >({
      query: ({ id, input }) => ({
        url: `/projects/${id}`,
        method: "PUT",
        data: input,
      }),
      transformResponse: (response: ApiResponse<Project>) => response,
      invalidatesTags: (_result, _error, { id }) => [{ type: "Project", id }],
    }),

    // Delete project
    deleteProject: builder.mutation<ApiResponse<void>, string>({
      query: (id) => ({
        url: `/projects/${id}`,
        method: "DELETE",
      }),
      transformResponse: (response: ApiResponse<void>) => response,
      invalidatesTags: ["Project"],
    }),

    // List project members
    listProjectMembers: builder.query<
      ApiResponse<{ userId: string; role?: string }[]>,
      string
    >({
      query: (id) => ({ url: `/projects/${id}/members` }),
      transformResponse: (response: ApiResponse<{ userId: string; role?: string }[]>) =>
        response,
      providesTags: (_result, _error, id) => [{ type: "Project", id }],
    }),

    // Add member to project
    addProjectMember: builder.mutation<ApiResponse<void>, { id: string; input: AddMemberInput }>({
      query: ({ id, input }) => ({
        url: `/projects/${id}/members`,
        method: "POST",
        data: input,
      }),
      transformResponse: (response: ApiResponse<void>) => response,
      invalidatesTags: ["Project"],
    }),

    // Remove member from project
    removeProjectMember: builder.mutation<ApiResponse<void>, { id: string; userId: string }>({
      query: ({ id, userId }) => ({
        url: `/projects/${id}/members/${userId}`,
        method: "DELETE",
      }),
      transformResponse: (response: ApiResponse<void>) => response,
      invalidatesTags: ["Project"],
    }),

    // List project milestones
    listProjectMilestones: builder.query<ApiResponse<ProjectMilestone[]>, string>({
      query: (id) => ({ url: `/projects/${id}/milestones` }),
      transformResponse: (response: ApiResponse<ProjectMilestone[]>) => response,
      providesTags: (_result, _error, id) => [{ type: "Project", id }],
    }),

    // Add milestone to project
    addProjectMilestone: builder.mutation<
      ApiResponse<ProjectMilestone>,
      { id: string; input: AddMilestoneInput }
    >({
      query: ({ id, input }) => ({
        url: `/projects/${id}/milestones`,
        method: "POST",
        data: input,
      }),
      transformResponse: (response: ApiResponse<ProjectMilestone>) => response,
      invalidatesTags: ["Project"],
    }),

    // Update milestone
    updateProjectMilestone: builder.mutation<
      ApiResponse<ProjectMilestone>,
      { id: string; milestoneId: string; input: Partial<AddMilestoneInput> }
    >({
      query: ({ id, milestoneId, input }) => ({
        url: `/projects/${id}/milestones/${milestoneId}`,
        method: "PUT",
        data: input,
      }),
      transformResponse: (response: ApiResponse<ProjectMilestone>) => response,
      invalidatesTags: ["Project"],
    }),

    // Remove milestone
    removeProjectMilestone: builder.mutation<ApiResponse<void>, { id: string; milestoneId: string }>({
      query: ({ id, milestoneId }) => ({
        url: `/projects/${id}/milestones/${milestoneId}`,
        method: "DELETE",
      }),
      transformResponse: (response: ApiResponse<void>) => response,
      invalidatesTags: ["Project"],
    }),

    // List project tasks
    listProjectTasks: builder.query<ApiResponse<any[]>, string>({
      query: (id) => ({ url: `/projects/${id}/tasks` }),
      transformResponse: (response: ApiResponse<any[]>) => response,
      providesTags: (_result, _error, id) => [{ type: "Project", id }],
    }),

    // Get project stats
    getProjectStats: builder.query<ApiResponse<any>, string>({
      query: (id) => ({ url: `/projects/${id}/stats` }),
      transformResponse: (response: ApiResponse<any>) => response,
      providesTags: (_result, _error, id) => [{ type: "Project", id }],
    }),
  }),
});

export const {
  useListProjectsQuery,
  useGetProjectQuery,
  useCreateProjectMutation,
  useUpdateProjectMutation,
  useDeleteProjectMutation,
  useListProjectMembersQuery,
  useAddProjectMemberMutation,
  useRemoveProjectMemberMutation,
  useListProjectMilestonesQuery,
  useAddProjectMilestoneMutation,
  useUpdateProjectMilestoneMutation,
  useRemoveProjectMilestoneMutation,
  useListProjectTasksQuery,
  useGetProjectStatsQuery,
} = projectsApi;

export const ProjectsService = {
  async listProjects(_companyId: string): Promise<ApiResponse<Project[]>> {
    const response = await store
      .dispatch(
        projectsApi.endpoints.listProjects.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async getProject(_companyId: string, id: string): Promise<ApiResponse<Project>> {
    const response = await store
      .dispatch(
        projectsApi.endpoints.getProject.initiate(id, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createProject(
    _companyId: string,
    input: {
      name: string;
      description?: string;
      status?: string;
      startDate?: string;
      endDate?: string;
      budget?: number;
      clientName?: string;
    },
  ): Promise<ApiResponse<Project>> {
    const response = await store
      .dispatch(projectsApi.endpoints.createProject.initiate(input))
      .unwrap();
    return response;
  },

  async updateProject(
    _companyId: string,
    id: string,
    input: {
      name?: string;
      description?: string;
      status?: string;
      startDate?: string;
      endDate?: string;
      budget?: number;
      clientName?: string;
    },
  ): Promise<ApiResponse<Project>> {
    const response = await store
      .dispatch(
        projectsApi.endpoints.updateProject.initiate({ id, input }),
      )
      .unwrap();
    return response;
  },

  async deleteProject(_companyId: string, id: string): Promise<ApiResponse<void>> {
    await store
      .dispatch(projectsApi.endpoints.deleteProject.initiate(id))
      .unwrap();
    return { data: undefined, message: "Success" };
  },

  async listProjectMembers(
    _companyId: string,
    id: string,
  ): Promise<ApiResponse<{ userId: string; role?: string }[]>> {
    const response = await store
      .dispatch(
        projectsApi.endpoints.listProjectMembers.initiate(id, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async addProjectMember(
    _companyId: string,
    id: string,
    input: { userId: string; role?: string },
  ): Promise<ApiResponse<void>> {
    await store
      .dispatch(
        projectsApi.endpoints.addProjectMember.initiate({ id, input }),
      )
      .unwrap();
    return { data: undefined, message: "Success" };
  },

  async removeProjectMember(
    _companyId: string,
    id: string,
    userId: string,
  ): Promise<ApiResponse<void>> {
    await store
      .dispatch(
        projectsApi.endpoints.removeProjectMember.initiate({ id, userId }),
      )
      .unwrap();
    return { data: undefined, message: "Success" };
  },
};

export const MilestoneService = {
  async listMilestones(
    _companyId: string,
    projectId: string,
  ): Promise<ApiResponse<ProjectMilestone[]>> {
    const response = await store
      .dispatch(
        projectsApi.endpoints.listProjectMilestones.initiate(projectId, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async addMilestone(
    _companyId: string,
    projectId: string,
    input: AddMilestoneInput,
  ): Promise<ApiResponse<ProjectMilestone>> {
    const response = await store
      .dispatch(
        projectsApi.endpoints.addProjectMilestone.initiate({ id: projectId, input }),
      )
      .unwrap();
    return response;
  },

  async updateMilestone(
    _companyId: string,
    projectId: string,
    milestoneId: string,
    input: Partial<AddMilestoneInput>,
  ): Promise<ApiResponse<ProjectMilestone>> {
    const response = await store
      .dispatch(
        projectsApi.endpoints.updateProjectMilestone.initiate({
          id: projectId,
          milestoneId,
          input,
        }),
      )
      .unwrap();
    return response;
  },

  async removeMilestone(
    _companyId: string,
    projectId: string,
    milestoneId: string,
  ): Promise<ApiResponse<void>> {
    await store
      .dispatch(
        projectsApi.endpoints.removeProjectMilestone.initiate({
          id: projectId,
          milestoneId,
        }),
      )
      .unwrap();
    return { data: undefined, message: "Success" };
  },
};

// UnitService - re-export from ProjectsService for now (no unit endpoints in backend yet)
export const UnitService = ProjectsService;
