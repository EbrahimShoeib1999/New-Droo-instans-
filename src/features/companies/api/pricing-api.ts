import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";
import type {
  ProductPrice,
  CreateProductPriceDTO,
  UpdateProductPriceDTO,
} from "../types/pricing.types";

export interface Pricing {
  id: string;
  name: string;
  amount: number;
  currency: string;
  interval: string;
  features: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const pricingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // List pricing plans
    listPricing: builder.query<Pricing[], void>({
      query: () => ({ url: "/pricing" }),
      transformResponse: (response: ApiResponse<Pricing[]>) => response.data ?? [],
      providesTags: ["Pricing"],
    }),
    createPricing: builder.mutation<Pricing, Partial<Pricing>>({
      query: (data) => ({
        url: "/pricing",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Pricing>) => response.data,
      invalidatesTags: ["Pricing"],
    }),
    updatePricing: builder.mutation<Pricing, { id: string; data: Partial<Pricing> }>({
      query: ({ id, data }) => ({
        url: `/pricing/${id}`,
        method: "PUT",
        data,
      }),
      transformResponse: (response: ApiResponse<Pricing>) => response.data,
      invalidatesTags: ["Pricing"],
    }),
    deletePricing: builder.mutation<void, string>({
      query: (id) => ({
        url: `/pricing/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Pricing"],
    }),
  }),
});

export const {
  useListPricingQuery,
  useCreatePricingMutation,
  useUpdatePricingMutation,
  useDeletePricingMutation,
} = pricingApi;

export const PricingService = {
  async getAll(_companyId: string): Promise<ApiResponse<ProductPrice[]>> {
    const data = await store
      .dispatch(
        pricingApi.endpoints.listPricing.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return { data: data as unknown as ProductPrice[], message: "Success" };
  },

  async create(
    _companyId: string,
    data: CreateProductPriceDTO,
  ): Promise<ApiResponse<ProductPrice>> {
    const created = await store
      .dispatch(
        pricingApi.endpoints.createPricing.initiate(
          data as unknown as Partial<Pricing>,
        ),
      )
      .unwrap();
    return {
      data: created as unknown as ProductPrice,
      message: "Created successfully",
    };
  },

  async update(
    _companyId: string,
    id: string,
    data: UpdateProductPriceDTO,
  ): Promise<ApiResponse<ProductPrice>> {
    const updated = await store
      .dispatch(
        pricingApi.endpoints.updatePricing.initiate({
          id,
          data: data as unknown as Partial<Pricing>,
        }),
      )
      .unwrap();
    return {
      data: updated as unknown as ProductPrice,
      message: "Updated successfully",
    };
  },

  async delete(_companyId: string, id: string): Promise<ApiResponse<null>> {
    await store
      .dispatch(pricingApi.endpoints.deletePricing.initiate(id))
      .unwrap();
    return { data: null, message: "Deleted successfully" };
  },
};
