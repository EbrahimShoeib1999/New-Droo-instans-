import { baseApi } from "@/api/base-api";
import type { ApiResponse } from "@/types/api.types";

export interface UploadResponse {
  url: string;
  key: string;
  size: number;
  mimeType: string;
}

export const storageApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Upload file
    uploadFile: builder.mutation<UploadResponse, { file: File; path?: string }>({
      query: ({ file, path }) => {
        const formData = new FormData();
        formData.append("file", file);
        if (path) formData.append("path", path);
        return {
          url: "/storage/upload",
          method: "POST",
          data: formData,
          headers: { "Content-Type": "multipart/form-data" },
        };
      },
      transformResponse: (response: ApiResponse<UploadResponse>) => response.data,
    }),

    // Download file
    downloadFile: builder.query<Blob, string>({
      query: (key) => ({
        url: "/storage/download",
        params: { key },
        responseType: "blob",
      }),
    }),

    // Remove file
    removeFile: builder.mutation<void, string>({
      query: (key) => ({
        url: "/storage/download",
        method: "DELETE",
        params: { key },
      }),
    }),
  }),
});

export const {
  useUploadFileMutation,
  useDownloadFileQuery,
  useRemoveFileMutation,
} = storageApi;
