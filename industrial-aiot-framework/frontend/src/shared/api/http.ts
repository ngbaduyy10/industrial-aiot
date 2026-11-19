export const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(/\/$/, "");
export const AUTH_EXPIRED_EVENT = "aiot:auth-expired";
let generation = 0;
let refreshing: Promise<boolean> | null = null;
let refreshController: AbortController | null = null;

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function resetAuthRequests() {
  generation += 1;
  refreshController?.abort();
  refreshController = null;
  refreshing = null;
}

function csrfToken() {
  const item = document.cookie.split(";").find((part) => part.trim().startsWith("aiot_csrf="));
  return item ? decodeURIComponent(item.trim().slice("aiot_csrf=".length)) : "";
}

interface Options {
  method?: "GET" | "POST";
  body?: unknown;
  signal?: AbortSignal;
  auth?: boolean;
}

async function transport<T>(path: string, read: (response: Response) => Promise<T>, options: Options): Promise<T> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  options.signal?.addEventListener("abort", cancel, { once: true });
  if (options.signal?.aborted) cancel();
  const timer = window.setTimeout(cancel, 8_000);
  try {
    const method = options.method ?? "GET";
    const headers: Record<string, string> = { Accept: "application/json" };
    if (options.body !== undefined) headers["Content-Type"] = "application/json";
    if (method === "POST") headers["X-CSRF-Token"] = csrfToken();
    const response = await fetch(`${apiBaseUrl}${path}`, {
      method, headers, credentials: "include", signal: controller.signal,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    if (!response.ok) {
      let detail: unknown;
      try { detail = (await response.json() as { detail?: unknown }).detail; } catch { /* Non-JSON proxy errors. */ }
      const message = typeof detail === "string" ? detail
        : Array.isArray(detail) ? detail.map((issue) => `${issue.loc?.at(-1) ?? "Dữ liệu"}: ${issue.msg ?? "không hợp lệ"}`).join("; ")
        : `HTTP ${response.status} ${response.statusText}`.trim();
      throw new ApiError(response.status, message);
    }
    return await read(response);
  } catch (error) {
    if (options.signal?.aborted) throw new DOMException("Request cancelled", "AbortError");
    if (controller.signal.aborted) throw new ApiError(0, "Yêu cầu quá thời gian chờ. Vui lòng thử lại.");
    if (error instanceof TypeError) throw new ApiError(0, "Không kết nối được backend. Kiểm tra dịch vụ và thử lại.");
    throw error;
  } finally {
    window.clearTimeout(timer);
    options.signal?.removeEventListener("abort", cancel);
  }
}

async function renewSession() {
  if (!refreshing) {
    refreshController = new AbortController();
    const pending = transport("/auth/refresh", (response) => response.json(), { method: "POST", signal: refreshController.signal })
      .then(() => true).catch((error: unknown) => {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return false;
        throw error;
      });
    refreshing = pending;
    void pending.finally(() => { if (refreshing === pending) refreshing = null; }).catch(() => {});
  }
  return refreshing;
}

export async function apiRequest<T>(path: string, read: (response: Response) => Promise<T>, options: Options = {}): Promise<T> {
  const started = generation;
  try {
    return await transport(path, read, options);
  } catch (error) {
    if (options.auth === false || !(error instanceof ApiError) || error.status !== 401) throw error;
    if (options.signal?.aborted || generation !== started) throw new DOMException("Request cancelled", "AbortError");
    const renewed = await renewSession();
    if (options.signal?.aborted || generation !== started) throw new DOMException("Request cancelled", "AbortError");
    if (renewed) {
      try { return await transport(path, read, options); }
      catch (retried) {
        if (!(retried instanceof ApiError) || retried.status !== 401) throw retried;
      }
    }
    if (generation === started) {
      resetAuthRequests();
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    throw new ApiError(401, "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  }
}

export function apiJson<T>(path: string, options: Options = {}): Promise<T> {
  return apiRequest(path, (response) => response.json() as Promise<T>, options);
}
