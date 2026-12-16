import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";

export interface Facility {
  id: string;
  name: string;
  type: string;
  location?: string;
  capacity?: number;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface Asset {
  id: string;
  name: string;
  facilityId: string;
  type: string;
  serialNumber?: string;
  purchaseDate?: string;
  value?: number;
  status: string;
  createdAt: string;
}

export interface Vendor {
  id: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
  status: string;
  createdAt: string;
}

export interface PmSchedule {
  id: string;
  assetId: string;
  name: string;
  frequency: string;
  lastPerformed?: string;
  nextDue: string;
  status: string;
}

export interface WorkOrder {
  id: string;
  facilityId: string;
  assetId?: string;
  title: string;
  description?: string;
  priority: string;
  status: string;
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
}

export const facilitiesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Facilities
    listFacilities: builder.query<Facility[], void>({
      query: () => ({ url: "/facilities" }),
      transformResponse: (response: ApiResponse<Facility[]>) => response.data ?? [],
      providesTags: ["Facilities"],
    }),
    createFacility: builder.mutation<Facility, Partial<Facility>>({
      query: (data) => ({
        url: "/facilities",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Facility>) => response.data,
      invalidatesTags: ["Facilities"],
    }),
    updateFacility: builder.mutation<Facility, { id: string; data: Partial<Facility> }>({
      query: ({ id, data }) => ({
        url: `/facilities/${id}`,
        method: "PATCH",
        data,
      }),
      transformResponse: (response: ApiResponse<Facility>) => response.data,
      invalidatesTags: ["Facilities"],
    }),

    // Assets
    listAssets: builder.query<Asset[], void>({
      query: () => ({ url: "/facilities/assets" }),
      transformResponse: (response: ApiResponse<Asset[]>) => response.data ?? [],
      providesTags: ["Facilities"],
    }),
    createAsset: builder.mutation<Asset, Partial<Asset>>({
      query: (data) => ({
        url: "/facilities/assets",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Asset>) => response.data,
      invalidatesTags: ["Facilities"],
    }),

    // Vendors
    listVendors: builder.query<Vendor[], void>({
      query: () => ({ url: "/facilities/vendors" }),
      transformResponse: (response: ApiResponse<Vendor[]>) => response.data ?? [],
      providesTags: ["Facilities"],
    }),
    createVendor: builder.mutation<Vendor, Partial<Vendor>>({
      query: (data) => ({
        url: "/facilities/vendors",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Vendor>) => response.data,
      invalidatesTags: ["Facilities"],
    }),

    // PM Schedules
    listPmSchedules: builder.query<PmSchedule[], void>({
      query: () => ({ url: "/facilities/pm-schedules" }),
      transformResponse: (response: ApiResponse<PmSchedule[]>) => response.data ?? [],
      providesTags: ["Facilities"],
    }),
    createPmSchedule: builder.mutation<PmSchedule, Partial<PmSchedule>>({
      query: (data) => ({
        url: "/facilities/pm-schedules",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<PmSchedule>) => response.data,
      invalidatesTags: ["Facilities"],
    }),

    // Work Orders
    listWorkOrders: builder.query<WorkOrder[], void>({
      query: () => ({ url: "/facilities/work-orders" }),
      transformResponse: (response: ApiResponse<WorkOrder[]>) => response.data ?? [],
      providesTags: ["Facilities"],
    }),
    createWorkOrder: builder.mutation<WorkOrder, Partial<WorkOrder>>({
      query: (data) => ({
        url: "/facilities/work-orders",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<WorkOrder>) => response.data,
      invalidatesTags: ["Facilities"],
    }),
    transitionWorkOrder: builder.mutation<WorkOrder, { id: string; status: string }>({
      query: ({ id, status }) => ({
        url: `/facilities/work-orders/${id}/transition`,
        method: "POST",
        data: { status },
      }),
      transformResponse: (response: ApiResponse<WorkOrder>) => response.data,
      invalidatesTags: ["Facilities"],
    }),
  }),
});

export const {
  useListFacilitiesQuery,
  useCreateFacilityMutation,
  useUpdateFacilityMutation,
  useListAssetsQuery,
  useCreateAssetMutation,
  useListVendorsQuery,
  useCreateVendorMutation,
  useListPmSchedulesQuery,
  useCreatePmScheduleMutation,
  useListWorkOrdersQuery,
  useCreateWorkOrderMutation,
  useTransitionWorkOrderMutation,
} = facilitiesApi;

export const FacilitiesService = {
  async listFacilities(_companyId: string): Promise<Facility[]> {
    const response = await store
      .dispatch(
        facilitiesApi.endpoints.listFacilities.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createFacility(
    _companyId: string,
    data: Partial<Facility>,
  ): Promise<Facility> {
    const response = await store
      .dispatch(facilitiesApi.endpoints.createFacility.initiate(data))
      .unwrap();
    return response;
  },

  async updateFacility(
    _companyId: string,
    id: string,
    data: Partial<Facility>,
  ): Promise<Facility> {
    const response = await store
      .dispatch(
        facilitiesApi.endpoints.updateFacility.initiate({ id, data }),
      )
      .unwrap();
    return response;
  },

  async listAssets(_companyId: string): Promise<Asset[]> {
    const response = await store
      .dispatch(
        facilitiesApi.endpoints.listAssets.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createAsset(
    _companyId: string,
    data: Partial<Asset>,
  ): Promise<Asset> {
    const response = await store
      .dispatch(facilitiesApi.endpoints.createAsset.initiate(data))
      .unwrap();
    return response;
  },

  async listVendors(_companyId: string): Promise<Vendor[]> {
    const response = await store
      .dispatch(
        facilitiesApi.endpoints.listVendors.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createVendor(
    _companyId: string,
    data: Partial<Vendor>,
  ): Promise<Vendor> {
    const response = await store
      .dispatch(facilitiesApi.endpoints.createVendor.initiate(data))
      .unwrap();
    return response;
  },

  async listPmSchedules(_companyId: string): Promise<PmSchedule[]> {
    const response = await store
      .dispatch(
        facilitiesApi.endpoints.listPmSchedules.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createPmSchedule(
    _companyId: string,
    data: Partial<PmSchedule>,
  ): Promise<PmSchedule> {
    const response = await store
      .dispatch(facilitiesApi.endpoints.createPmSchedule.initiate(data))
      .unwrap();
    return response;
  },

  async listWorkOrders(_companyId: string): Promise<WorkOrder[]> {
    const response = await store
      .dispatch(
        facilitiesApi.endpoints.listWorkOrders.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createWorkOrder(
    _companyId: string,
    data: Partial<WorkOrder>,
  ): Promise<WorkOrder> {
    const response = await store
      .dispatch(facilitiesApi.endpoints.createWorkOrder.initiate(data))
      .unwrap();
    return response;
  },

  async transitionWorkOrder(
    _companyId: string,
    id: string,
    status: string,
  ): Promise<WorkOrder> {
    const response = await store
      .dispatch(
        facilitiesApi.endpoints.transitionWorkOrder.initiate({ id, status }),
      )
      .unwrap();
    return response;
  },
};
