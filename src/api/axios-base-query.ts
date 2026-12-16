import type { BaseQueryFn } from "@reduxjs/toolkit/query";
import axios, { type AxiosRequestConfig } from "axios";
import { apiClient } from "@/lib/api-client";

export interface AxiosBaseQueryArgs {
  url: string;
  method?: AxiosRequestConfig["method"];
  data?: AxiosRequestConfig["data"];
  params?: AxiosRequestConfig["params"];
  headers?: AxiosRequestConfig["headers"];
  responseType?: AxiosRequestConfig["responseType"];
}

export interface AxiosBaseQueryError {
  status: number | string;
  data: unknown;
}

function toBaseQueryError(error: unknown): AxiosBaseQueryError {
  if (axios.isAxiosError(error)) {
    if (error.code === "ERR_CANCELED" || error.name === "CanceledError") {
      return { status: "CANCELLED", data: "Request was cancelled" };
    }

    return {
      status: error.response?.status ?? "FETCH_ERROR",
      data: error.response?.data ?? error.message,
    };
  }

  return {
    status: "CUSTOM_ERROR",
    data: error instanceof Error ? error.message : error,
  };
}

export const axiosBaseQuery =
  (): BaseQueryFn<AxiosBaseQueryArgs, unknown, AxiosBaseQueryError> =>
  async ({ url, method = "GET", data, params, headers, responseType }, { signal }) => {
    try {
      const response = await apiClient({
        url,
        method,
        data,
        params,
        headers,
        responseType,
        signal,
      });

      return { data: response.data };
    } catch (error) {
      return { error: toBaseQueryError(error) };
    }
  };
