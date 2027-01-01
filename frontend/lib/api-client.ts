export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function getApiBaseUrl() {
  const configuredUrl = process.env.NEXT_PUBLIC_API_URL;
  const apiUrl =
    configuredUrl ??
    (process.env.NODE_ENV === "development" ? "http://localhost:4000" : undefined);

  if (!apiUrl) {
    throw new Error("Set NEXT_PUBLIC_API_URL to the NestJS API address.");
  }

  return apiUrl.replace(/\/+$/, "");
}

export function getApiUrl(path: string) {
  return `${getApiBaseUrl()}/${path.replace(/^\/+/, "")}`;
}

function getErrorMessage(payload: unknown, status: number) {
  if (typeof payload === "object" && payload !== null && "message" in payload) {
    const message = payload.message;
    if (typeof message === "string") {
      return message;
    }
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
      return message.join(", ");
    }
  }

  return `Request failed with status ${status}.`;
}

export async function apiFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const isFormData =
    typeof FormData !== "undefined" && init.body instanceof FormData;
  if (init.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(getApiUrl(path), {
      ...init,
      headers,
      credentials: "include",
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Could not reach the API. Check that the NestJS server is running.");
    }
    throw error;
  }

  return response;
}

export async function apiRequest(path: string, init: RequestInit = {}) {
  const response = await apiFetch(path, init);
  const responseText = await response.text();
  let payload: unknown;
  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      throw new Error("The API returned an invalid response.");
    }
  }

  if (!response.ok) {
    throw new ApiError(getErrorMessage(payload, response.status), response.status);
  }

  return payload;
}
