import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";

export interface Campaign {
  id: string;
  name: string;
  status: string;
  budget: number;
  spent: number;
  startDate: string;
  endDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetRevision {
  id: string;
  campaignId: string;
  amount: number;
  reason?: string;
  createdAt: string;
}

export interface CampaignExpense {
  id: string;
  campaignId: string;
  amount: number;
  description?: string;
  date: string;
  createdAt: string;
}

export interface Deliverable {
  id: string;
  campaignId: string;
  name: string;
  status: string;
  dueDate?: string;
  createdAt: string;
}

export const agencyApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Campaigns
    listCampaigns: builder.query<Campaign[], void>({
      query: () => ({ url: "/agency/campaigns" }),
      transformResponse: (response: ApiResponse<Campaign[]>) => response.data ?? [],
      providesTags: ["Agency"],
    }),
    createCampaign: builder.mutation<Campaign, Partial<Campaign>>({
      query: (data) => ({
        url: "/agency/campaigns",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Campaign>) => response.data,
      invalidatesTags: ["Agency"],
    }),
    transitionCampaign: builder.mutation<Campaign, { id: string; status: string }>({
      query: ({ id, status }) => ({
        url: `/agency/campaigns/${id}/transition`,
        method: "POST",
        data: { status },
      }),
      transformResponse: (response: ApiResponse<Campaign>) => response.data,
      invalidatesTags: ["Agency"],
    }),
    reviseBudget: builder.mutation<BudgetRevision, { id: string; amount: number; reason?: string }>({
      query: ({ id, amount, reason }) => ({
        url: `/agency/campaigns/${id}/budget-revisions`,
        method: "POST",
        data: { amount, reason },
      }),
      transformResponse: (response: ApiResponse<BudgetRevision>) => response.data,
      invalidatesTags: ["Agency"],
    }),
    addExpense: builder.mutation<CampaignExpense, { id: string; amount: number; description?: string; date?: string }>({
      query: ({ id, amount, description, date }) => ({
        url: `/agency/campaigns/${id}/expenses`,
        method: "POST",
        data: { amount, description, date },
      }),
      transformResponse: (response: ApiResponse<CampaignExpense>) => response.data,
      invalidatesTags: ["Agency"],
    }),
    addDeliverable: builder.mutation<Deliverable, { id: string; name: string; dueDate?: string }>({
      query: ({ id, name, dueDate }) => ({
        url: `/agency/campaigns/${id}/deliverables`,
        method: "POST",
        data: { name, dueDate },
      }),
      transformResponse: (response: ApiResponse<Deliverable>) => response.data,
      invalidatesTags: ["Agency"],
    }),
  }),
});

export const {
  useListCampaignsQuery,
  useCreateCampaignMutation,
  useTransitionCampaignMutation,
  useReviseBudgetMutation,
  useAddExpenseMutation,
  useAddDeliverableMutation,
} = agencyApi;

export const MarketingService = {
  async listCampaigns(_companyId: string): Promise<Campaign[]> {
    const response = await store
      .dispatch(
        agencyApi.endpoints.listCampaigns.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createCampaign(
    _companyId: string,
    data: Partial<Campaign>,
  ): Promise<Campaign> {
    const response = await store
      .dispatch(agencyApi.endpoints.createCampaign.initiate(data))
      .unwrap();
    return response;
  },

  async transitionCampaign(
    _companyId: string,
    id: string,
    status: string,
  ): Promise<Campaign> {
    const response = await store
      .dispatch(
        agencyApi.endpoints.transitionCampaign.initiate({ id, status }),
      )
      .unwrap();
    return response;
  },

  async reviseBudget(
    _companyId: string,
    id: string,
    amount: number,
    reason?: string,
  ): Promise<BudgetRevision> {
    const response = await store
      .dispatch(
        agencyApi.endpoints.reviseBudget.initiate({ id, amount, reason }),
      )
      .unwrap();
    return response;
  },

  async addExpense(
    _companyId: string,
    id: string,
    amount: number,
    description?: string,
    date?: string,
  ): Promise<CampaignExpense> {
    const response = await store
      .dispatch(
        agencyApi.endpoints.addExpense.initiate({ id, amount, description, date }),
      )
      .unwrap();
    return response;
  },

  async addDeliverable(
    _companyId: string,
    id: string,
    name: string,
    dueDate?: string,
  ): Promise<Deliverable> {
    const response = await store
      .dispatch(
        agencyApi.endpoints.addDeliverable.initiate({ id, name, dueDate }),
      )
      .unwrap();
    return response;
  },
};

export const CampaignService = {
  async list(_companyId: string): Promise<Campaign[]> {
    const response = await store
      .dispatch(
        agencyApi.endpoints.listCampaigns.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async get(_companyId: string, id: string): Promise<Campaign> {
    const response = await store
      .dispatch(
        agencyApi.endpoints.listCampaigns.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response.find((c) => c.id === id) as Campaign;
  },

  async create(_companyId: string, data: Partial<Campaign>): Promise<Campaign> {
    const response = await store
      .dispatch(agencyApi.endpoints.createCampaign.initiate(data))
      .unwrap();
    return response;
  },

  async update(_companyId: string, id: string, data: Partial<Campaign>): Promise<Campaign> {
    // No update endpoint in API yet, use create for now
    const response = await store
      .dispatch(agencyApi.endpoints.createCampaign.initiate({ ...data, id }))
      .unwrap();
    return response;
  },

  async transition(_companyId: string, id: string, status: string): Promise<Campaign> {
    const response = await store
      .dispatch(agencyApi.endpoints.transitionCampaign.initiate({ id, status }))
      .unwrap();
    return response;
  },

  async reviseBudget(_companyId: string, id: string, amount: number, reason?: string): Promise<BudgetRevision> {
    const response = await store
      .dispatch(agencyApi.endpoints.reviseBudget.initiate({ id, amount, reason }))
      .unwrap();
    return response;
  },
};

export const ExpenseService = {
  async list(_companyId: string, campaignId: string): Promise<CampaignExpense[]> {
    // No list expenses endpoint in API yet
    return [];
  },

  async create(_companyId: string, campaignId: string, data: { amount: number; description?: string; date?: string }): Promise<CampaignExpense> {
    const response = await store
      .dispatch(agencyApi.endpoints.addExpense.initiate({ id: campaignId, ...data }))
      .unwrap();
    return response;
  },
};

export const DeliverableService = {
  async list(_companyId: string, campaignId: string): Promise<Deliverable[]> {
    // No list deliverables endpoint in API yet
    return [];
  },

  async create(_companyId: string, campaignId: string, data: { name: string; dueDate?: string }): Promise<Deliverable> {
    const response = await store
      .dispatch(agencyApi.endpoints.addDeliverable.initiate({ id: campaignId, ...data }))
      .unwrap();
    return response;
  },
};

export const BriefService = {
  async list(_companyId: string, campaignId: string): Promise<any[]> {
    // No briefs endpoint in API yet
    return [];
  },

  async create(_companyId: string, campaignId: string, data: any): Promise<any> {
    // No create brief endpoint in API yet
    return { ...data, id: crypto.randomUUID() };
  },
};

export const ContentService = {
  async list(_companyId: string, campaignId: string): Promise<any[]> {
    // No content items endpoint in API yet
    return [];
  },

  async create(_companyId: string, campaignId: string, data: any): Promise<any> {
    // No create content endpoint in API yet
    return { ...data, id: crypto.randomUUID() };
  },
};
