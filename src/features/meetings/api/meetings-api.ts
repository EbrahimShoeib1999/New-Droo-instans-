import { baseApi } from "@/api/base-api";
import { store } from "@/app/store";
import type { ApiResponse } from "@/types/api.types";
import type {
  Meeting as MeetingRecord,
  CreateMeetingDTO,
  UpdateMeetingDTO,
} from "../types/meeting.types";

export interface Meeting {
  id: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  location?: string;
  attendeeIds: string[];
  status: string;
  reminded?: boolean;
  createdAt: string;
  updatedAt: string;
}

export const meetingsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // List meetings
    listMeetings: builder.query<Meeting[], void>({
      query: () => ({ url: "/meetings" }),
      transformResponse: (response: ApiResponse<Meeting[]>) => response.data ?? [],
      providesTags: ["Meeting"],
    }),
    getMeeting: builder.query<Meeting, string>({
      query: (id) => ({ url: `/meetings/${id}` }),
      transformResponse: (response: ApiResponse<Meeting>) => response.data,
      providesTags: (_result, _error, id) => [{ type: "Meeting", id }],
    }),
    createMeeting: builder.mutation<Meeting, Partial<Meeting>>({
      query: (data) => ({
        url: "/meetings",
        method: "POST",
        data,
      }),
      transformResponse: (response: ApiResponse<Meeting>) => response.data,
      invalidatesTags: ["Meeting"],
    }),
    updateMeeting: builder.mutation<Meeting, { id: string; data: Partial<Meeting> }>({
      query: ({ id, data }) => ({
        url: `/meetings/${id}`,
        method: "PATCH",
        data,
      }),
      transformResponse: (response: ApiResponse<Meeting>) => response.data,
      invalidatesTags: ["Meeting"],
    }),
    markReminded: builder.mutation<Meeting, string>({
      query: (id) => ({
        url: `/meetings/${id}/reminded`,
        method: "POST",
      }),
      transformResponse: (response: ApiResponse<Meeting>) => response.data,
      invalidatesTags: ["Meeting"],
    }),
    deleteMeeting: builder.mutation<void, string>({
      query: (id) => ({
        url: `/meetings/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Meeting"],
    }),
  }),
});

export const {
  useListMeetingsQuery,
  useGetMeetingQuery,
  useCreateMeetingMutation,
  useUpdateMeetingMutation,
  useMarkRemindedMutation,
  useDeleteMeetingMutation,
} = meetingsApi;

export function meetingsWindowStart(now = new Date()): string {
  const start = new Date(now);
  start.setDate(start.getDate() - 30);
  return start.toISOString();
}

export const MeetingsService = {
  async getMeetings(_companyId: string): Promise<ApiResponse<MeetingRecord[]>> {
    const data = await store
      .dispatch(
        meetingsApi.endpoints.listMeetings.initiate(undefined, {
          forceRefetch: true,
          subscribe: false,
        }),
      )
      .unwrap();
    return {
      data: data as unknown as MeetingRecord[],
      message: "Success",
    };
  },

  async createMeeting(
    _companyId: string,
    data: CreateMeetingDTO,
  ): Promise<ApiResponse<MeetingRecord>> {
    const created = await store
      .dispatch(
        meetingsApi.endpoints.createMeeting.initiate(
          data as unknown as Partial<Meeting>,
        ),
      )
      .unwrap();
    return {
      data: created as unknown as MeetingRecord,
      message: "Created successfully",
    };
  },

  async updateMeeting(
    _companyId: string,
    id: string,
    data: UpdateMeetingDTO,
  ): Promise<ApiResponse<MeetingRecord>> {
    const updated = await store
      .dispatch(
        meetingsApi.endpoints.updateMeeting.initiate({
          id,
          data: data as unknown as Partial<Meeting>,
        }),
      )
      .unwrap();
    return {
      data: updated as unknown as MeetingRecord,
      message: "Updated successfully",
    };
  },

  async deleteMeeting(_companyId: string, id: string): Promise<void> {
    await store
      .dispatch(meetingsApi.endpoints.deleteMeeting.initiate(id))
      .unwrap();
  },

  async markReminded(
    _companyId: string,
    id: string,
    _userId: string,
  ): Promise<void> {
    await store
      .dispatch(meetingsApi.endpoints.markReminded.initiate(id))
      .unwrap();
  },
};
