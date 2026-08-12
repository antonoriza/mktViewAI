import type { ApiResponse } from "@mktviewai/shared";

const getApiBase = (): string => {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")) {
    return "http://localhost:3001/api";
  }
  return "/api";
};

export async function fetchApi<T>(path: string, options?: RequestInit): Promise<ApiResponse<T>> {
  const apiBase = getApiBase();
  try {
    const res = await fetch(`${apiBase}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });

    if (!res.ok) {
      const text = await res.text();
      return { success: false, error: `HTTP ${res.status}: ${text.slice(0, 100)}` };
    }

    return await res.json();
  } catch (err: any) {
    return { success: false, error: err.message || "Network request failed" };
  }
}
