import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";

export interface Property {
  id: string;
  name: string;
  type: string;
  address?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface Building {
  id: string;
  name: string;
  propertyId: string;
  address?: string;
  floors?: number;
  units?: number;
  createdAt: string;
}

export interface Unit {
  id: string;
  name: string;
  buildingId: string;
  floor?: number;
  area?: number;
  status: string;
  createdAt: string;
}

export interface Ownership {
  id: string;
  unitId: string;
  ownerId: string;
  percentage: number;
  startDate: string;
  endDate?: string;
}

export interface Lease {
  id: string;
  unitId: string;
  tenantId: string;
  startDate: string;
  endDate: string;
  rentAmount: number;
  status: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  leaseId: string;
  amount: number;
  paymentDate: string;
  method: string;
  status: string;
}

export interface Deposit {
  id: string;
  leaseId: string;
  amount: number;
  type: string;
  status: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  propertyId: string;
  amount: number;
  category: string;
  description?: string;
  date: string;
  status: string;
}

export interface Inspection {
  id: string;
  unitId: string;
  inspectorId: string;
  date: string;
  status: string;
  notes?: string;
}

export const realEstateApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Properties
    listProperties: builder.query<ApiResponse<Property[]>, void>({
      query: () => ({ url: "/real-estate/properties" }),
      transformResponse: (response: ApiResponse<Property[]>) => response,
      providesTags: ["RealEstate"],
    }),
    getProperty: builder.query<ApiResponse<Property>, string>({
      query: (id) => ({ url: `/real-estate/properties/${id}` }),
      transformResponse: (response: ApiResponse<Property>) => response,
      providesTags: (_result, _error, id) => [{ type: "RealEstate", id }],
    }),
    createProperty: builder.mutation<ApiResponse<Property>, Partial<Property>>({
      query: (data) => ({
        url: "/real-estate/properties",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Property>) => response,
      invalidatesTags: ["RealEstate"],
    }),
    updateProperty: builder.mutation<ApiResponse<Property>, { id: string; data: Partial<Property> }>({
      query: ({ id, data }) => ({
        url: `/real-estate/properties/${id}`,
        method: "PATCH",
        data,
      }),
      transformResponse: (response: ApiResponse<Property>) => response,
      invalidatesTags: ["RealEstate"],
    }),

    // Buildings
    listBuildings: builder.query<ApiResponse<Building[]>, void>({
      query: () => ({ url: "/real-estate/buildings" }),
      transformResponse: (response: ApiResponse<Building[]>) => response,
      providesTags: ["RealEstate"],
    }),
    createBuilding: builder.mutation<ApiResponse<Building>, Partial<Building>>({
      query: (data) => ({
        url: "/real-estate/buildings",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Building>) => response,
      invalidatesTags: ["RealEstate"],
    }),

    // Units
    listUnits: builder.query<ApiResponse<Unit[]>, void>({
      query: () => ({ url: "/real-estate/units" }),
      transformResponse: (response: ApiResponse<Unit[]>) => response,
      providesTags: ["RealEstate"],
    }),
    createUnit: builder.mutation<ApiResponse<Unit>, Partial<Unit>>({
      query: (data) => ({
        url: "/real-estate/units",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Unit>) => response,
      invalidatesTags: ["RealEstate"],
    }),

    // Ownerships
    listOwnerships: builder.query<ApiResponse<Ownership[]>, void>({
      query: () => ({ url: "/real-estate/ownerships" }),
      transformResponse: (response: ApiResponse<Ownership[]>) => response,
      providesTags: ["RealEstate"],
    }),
    createOwnership: builder.mutation<ApiResponse<Ownership>, Partial<Ownership>>({
      query: (data) => ({
        url: "/real-estate/ownerships",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Ownership>) => response,
      invalidatesTags: ["RealEstate"],
    }),

    // Leases
    listLeases: builder.query<ApiResponse<Lease[]>, void>({
      query: () => ({ url: "/real-estate/leases" }),
      transformResponse: (response: ApiResponse<Lease[]>) => response,
      providesTags: ["RealEstate"],
    }),
    createLease: builder.mutation<ApiResponse<Lease>, Partial<Lease>>({
      query: (data) => ({
        url: "/real-estate/leases",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Lease>) => response,
      invalidatesTags: ["RealEstate"],
    }),
    activateLease: builder.mutation<ApiResponse<Lease>, string>({
      query: (id) => ({
        url: `/real-estate/leases/${id}/activate`,
        method: "POST",
      }),
      transformResponse: (response: ApiResponse<Lease>) => response,
      invalidatesTags: ["RealEstate"],
    }),

    // Payments
    recordPayment: builder.mutation<ApiResponse<Payment>, Partial<Payment>>({
      query: (data) => ({
        url: "/real-estate/payments",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Payment>) => response,
      invalidatesTags: ["RealEstate"],
    }),

    // Deposits
    listDeposits: builder.query<ApiResponse<Deposit[]>, void>({
      query: () => ({ url: "/real-estate/deposits" }),
      transformResponse: (response: ApiResponse<Deposit[]>) => response,
      providesTags: ["RealEstate"],
    }),

    // Expenses
    listExpenses: builder.query<ApiResponse<Expense[]>, void>({
      query: () => ({ url: "/real-estate/expenses" }),
      transformResponse: (response: ApiResponse<Expense[]>) => response,
      providesTags: ["RealEstate"],
    }),
    createExpense: builder.mutation<ApiResponse<Expense>, Partial<Expense>>({
      query: (data) => ({
        url: "/real-estate/expenses",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Expense>) => response,
      invalidatesTags: ["RealEstate"],
    }),
    approveExpense: builder.mutation<ApiResponse<Expense>, string>({
      query: (id) => ({
        url: `/real-estate/expenses/${id}/approve`,
        method: "POST",
      }),
      transformResponse: (response: ApiResponse<Expense>) => response,
      invalidatesTags: ["RealEstate"],
    }),

    // Inspections
    listInspections: builder.query<ApiResponse<Inspection[]>, void>({
      query: () => ({ url: "/real-estate/inspections" }),
      transformResponse: (response: ApiResponse<Inspection[]>) => response,
      providesTags: ["RealEstate"],
    }),
    createInspection: builder.mutation<ApiResponse<Inspection>, Partial<Inspection>>({
      query: (data) => ({
        url: "/real-estate/inspections",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Inspection>) => response,
      invalidatesTags: ["RealEstate"],
    }),
  }),
});

export const {
  useListPropertiesQuery,
  useGetPropertyQuery,
  useCreatePropertyMutation,
  useUpdatePropertyMutation,
  useListBuildingsQuery,
  useCreateBuildingMutation,
  useListUnitsQuery,
  useCreateUnitMutation,
  useListOwnershipsQuery,
  useCreateOwnershipMutation,
  useListLeasesQuery,
  useCreateLeaseMutation,
  useActivateLeaseMutation,
  useRecordPaymentMutation,
  useListDepositsQuery,
  useListExpensesQuery,
  useCreateExpenseMutation,
  useApproveExpenseMutation,
  useListInspectionsQuery,
  useCreateInspectionMutation,
} = realEstateApi;

export const RealEstateService = {
  async listProperties(_companyId: string): Promise<ApiResponse<Property[]>> {
    const response = await store
      .dispatch(
        realEstateApi.endpoints.listProperties.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async getProperty(_companyId: string, id: string): Promise<ApiResponse<Property>> {
    const response = await store
      .dispatch(
        realEstateApi.endpoints.getProperty.initiate(id, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createProperty(
    _companyId: string,
    data: Partial<Property>,
  ): Promise<ApiResponse<Property>> {
    const response = await store
      .dispatch(realEstateApi.endpoints.createProperty.initiate(data))
      .unwrap();
    return response;
  },

  async updateProperty(
    _companyId: string,
    id: string,
    data: Partial<Property>,
  ): Promise<ApiResponse<Property>> {
    const response = await store
      .dispatch(
        realEstateApi.endpoints.updateProperty.initiate({ id, data }),
      )
      .unwrap();
    return response;
  },

  async listBuildings(_companyId: string): Promise<ApiResponse<Building[]>> {
    const response = await store
      .dispatch(
        realEstateApi.endpoints.listBuildings.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createBuilding(
    _companyId: string,
    data: Partial<Building>,
  ): Promise<ApiResponse<Building>> {
    const response = await store
      .dispatch(realEstateApi.endpoints.createBuilding.initiate(data))
      .unwrap();
    return response;
  },

  async listUnits(_companyId: string): Promise<ApiResponse<Unit[]>> {
    const response = await store
      .dispatch(
        realEstateApi.endpoints.listUnits.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createUnit(
    _companyId: string,
    data: Partial<Unit>,
  ): Promise<ApiResponse<Unit>> {
    const response = await store
      .dispatch(realEstateApi.endpoints.createUnit.initiate(data))
      .unwrap();
    return response;
  },

  async listLeases(_companyId: string): Promise<ApiResponse<Lease[]>> {
    const response = await store
      .dispatch(
        realEstateApi.endpoints.listLeases.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createLease(
    _companyId: string,
    data: Partial<Lease>,
  ): Promise<ApiResponse<Lease>> {
    const response = await store
      .dispatch(realEstateApi.endpoints.createLease.initiate(data))
      .unwrap();
    return response;
  },

  async activateLease(_companyId: string, id: string): Promise<ApiResponse<Lease>> {
    const response = await store
      .dispatch(realEstateApi.endpoints.activateLease.initiate(id))
      .unwrap();
    return response;
  },

  async recordPayment(
    _companyId: string,
    data: Partial<Payment>,
  ): Promise<ApiResponse<Payment>> {
    const response = await store
      .dispatch(realEstateApi.endpoints.recordPayment.initiate(data))
      .unwrap();
    return response;
  },

  async listDeposits(_companyId: string): Promise<ApiResponse<Deposit[]>> {
    const response = await store
      .dispatch(
        realEstateApi.endpoints.listDeposits.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async listExpenses(_companyId: string): Promise<ApiResponse<Expense[]>> {
    const response = await store
      .dispatch(
        realEstateApi.endpoints.listExpenses.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createExpense(
    _companyId: string,
    data: Partial<Expense>,
  ): Promise<ApiResponse<Expense>> {
    const response = await store
      .dispatch(realEstateApi.endpoints.createExpense.initiate(data))
      .unwrap();
    return response;
  },

  async approveExpense(_companyId: string, id: string): Promise<ApiResponse<Expense>> {
    const response = await store
      .dispatch(realEstateApi.endpoints.approveExpense.initiate(id))
      .unwrap();
    return response;
  },

  async listInspections(_companyId: string): Promise<ApiResponse<Inspection[]>> {
    const response = await store
      .dispatch(
        realEstateApi.endpoints.listInspections.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return response;
  },

  async createInspection(
    _companyId: string,
    data: Partial<Inspection>,
  ): Promise<ApiResponse<Inspection>> {
    const response = await store
      .dispatch(realEstateApi.endpoints.createInspection.initiate(data))
      .unwrap();
    return response;
  },
};

// Re-export as rem-core, rem-leasing, rem-ops for backward compatibility
export const RemCoreService = RealEstateService;
export const RemLeasingService = RealEstateService;
export const RemOpsService = RealEstateService;
