import { ErrorResponseSchema, type Endpoint } from "@inlay/shared";
import type { z } from "zod";

/** Defaults to the local api. Set VITE_API_URL="" to call the same origin. */
export const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

/** An api failure with the details from the shared error shape. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;

  constructor(message: string, status: number, code: string, requestId?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export function buildUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, "")}${path}`;
}

/**
 * Calls an endpoint from the shared contract and validates the response with
 * the same Zod schema the api uses, so a contract mismatch fails here, loudly.
 */
export async function call<TSchema extends z.ZodType>(
  endpoint: Endpoint<TSchema>,
  baseUrl: string = API_BASE_URL,
): Promise<z.infer<TSchema>> {
  let res: Response;
  try {
    res = await fetch(buildUrl(baseUrl, endpoint.path), { method: endpoint.method });
  } catch {
    throw new ApiError("Could not reach the api", 0, "NETWORK_ERROR");
  }

  const json: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    const parsed = ErrorResponseSchema.safeParse(json);
    if (parsed.success) {
      const { message, code, requestId } = parsed.data.error;
      throw new ApiError(message, res.status, code, requestId);
    }
    throw new ApiError(`Request failed with status ${res.status}`, res.status, "UNKNOWN_ERROR");
  }

  const parsed = endpoint.response.safeParse(json);
  if (!parsed.success) {
    throw new ApiError("Unexpected response from the api", res.status, "INVALID_RESPONSE");
  }
  return parsed.data;
}
