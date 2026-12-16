import { apiClient } from "@/lib/api-client";
import type { ApiResponse } from "@/types/api.types";

interface StorageUpload {
  key: string;
  url: string;
  sizeBytes: number;
  mimeType: string;
  name: string;
}

export async function uploadStorageFile(
  path: string,
  file: File | Blob,
  mimeType?: string,
): Promise<string> {
  const segments = path.split("/").filter(Boolean);
  const form = new FormData();
  form.append(
    "file",
    file,
    file instanceof File ? file.name : segments[segments.length - 1] || "upload.bin",
  );
  form.append("entityType", segments[0] || "general");
  form.append("entityId", segments[1] || "unscoped");
  if (mimeType) form.set("mimeType", mimeType);

  const response = await apiClient.post<ApiResponse<StorageUpload>>(
    "/storage/upload",
    form,
  );
  return response.data.data.url;
}

export async function deleteStorageFileByUrl(url?: string | null): Promise<void> {
  if (!url || url.startsWith("data:")) return;

  const parsed = new URL(
    url,
    typeof window === "undefined" ? "http://localhost" : window.location.origin,
  );
  if (!parsed.pathname.endsWith("/storage/download")) {
    console.warn("[Storage] Skipping deletion for a file not managed by the backend");
    return;
  }
  const path = parsed.searchParams.get("path");
  if (!path) throw new Error("Storage URL is missing its file path");

  await apiClient.delete("/storage/download", { params: { path } });
}
